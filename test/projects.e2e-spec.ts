/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call -- pruebas: respuestas HTTP y mocks sin tipo */
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { testEnv } from './setup/test-env';

/**
 * HU-01 Crear proyecto — pruebas de integración del endpoint POST /projects
 * contra PostgreSQL con el esquema real de 00-SIREC-infraestructure.
 * Cada prueba corresponde a un renglón del plan de pruebas (PR-01 … PR-08).
 */
describe('POST /projects (HU-01 Crear proyecto)', () => {
  let app: INestApplication;
  let db: DataSource;
  const jwt = new JwtService({ secret: testEnv.jwtSecret });

  const users = { author: 0, otherAuthor: 0, reviewer: 0 };
  const tokenFor = (uid: number, roles: string[]) =>
    `Bearer ${jwt.sign({ sub: uid, mail: `u${uid}@sirec.test`, roles })}`;

  const pdf = (content = 'contenido del manuscrito') =>
    Buffer.from(`%PDF-1.7\n${content}\n%%EOF`);

  const createProject = (
    token: string | null,
    fields: Record<string, string>,
    file?: { buffer: Buffer; filename: string; contentType: string },
  ) => {
    const req = request(app.getHttpServer()).post('/projects');
    if (token) req.set('Authorization', token);
    for (const [name, value] of Object.entries(fields)) req.field(name, value);
    if (file) {
      req.attach('file', file.buffer, {
        filename: file.filename,
        contentType: file.contentType,
      });
    }
    return req;
  };

  const validPdf = (buffer = pdf()) => ({
    buffer,
    filename: 'manuscrito.pdf',
    contentType: 'application/pdf',
  });

  const count = async (table: 'project' | 'document') =>
    Number((await db.query(`SELECT COUNT(*) AS n FROM ${table}`))[0].n);

  const storedFiles = (): string[] =>
    existsSync(testEnv.storageDir)
      ? readdirSync(testEnv.storageDir, {
          recursive: true,
          withFileTypes: true,
        })
          .filter((entry) => entry.isFile())
          .map((entry) => entry.name)
      : [];

  const expectNothingSaved = async () => {
    expect(await count('project')).toBe(0);
    expect(await count('document')).toBe(0);
    expect(storedFiles()).toEqual([]);
  };

  const insertUser = async (mail: string): Promise<number> => {
    const [row] = await db.query(
      `INSERT INTO users (mail, name, last_name, password_hash)
       VALUES ($1, 'Prueba', 'SIREC', 'hash') RETURNING uid`,
      [mail],
    );
    return row.uid;
  };

  beforeAll(async () => {
    Logger.overrideLogger(['warn']);
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    // Igual que en main.ts
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
    db = app.get(DataSource);

    users.author = await insertUser('autor@sirec.test');
    users.otherAuthor = await insertUser('otro.autor@sirec.test');
    users.reviewer = await insertUser('revisor@sirec.test');
    await db.query(
      `INSERT INTO author (uid, institution) VALUES ($1, 'TEC'), ($2, 'UNAM')`,
      [users.author, users.otherAuthor],
    );
    await db.query(`INSERT INTO reviewer (uid) VALUES ($1)`, [users.reviewer]);
  });

  beforeEach(async () => {
    await db.query('TRUNCATE project RESTART IDENTITY CASCADE');
    rmSync(testEnv.storageDir, { recursive: true, force: true });
  });

  afterAll(async () => {
    await app?.close();
    rmSync(testEnv.storageDir, { recursive: true, force: true });
  });

  it('PR-01 / CA-01: un autor con título, descripción y PDF válido crea el proyecto abierto con su documento v1', async () => {
    const manuscript = pdf('versión 1');

    const res = await createProject(
      tokenFor(users.author, ['author']),
      {
        projectName: 'Redes neuronales en SIREC',
        projectDescription: 'Un estudio de prueba',
      },
      validPdf(manuscript),
    ).expect(201);

    expect(res.body).toEqual({
      projectId: expect.any(Number),
      projectName: 'Redes neuronales en SIREC',
      projectStatus: 'open',
      document: {
        documentId: expect.any(Number),
        versionNumber: 1,
        fileName: 'manuscrito.pdf',
        uploadedAt: expect.any(String),
      },
    });

    const [project] = await db.query('SELECT * FROM project');
    expect(project).toMatchObject({
      id: res.body.projectId,
      project_name: 'Redes neuronales en SIREC',
      project_description: 'Un estudio de prueba',
      author_id: users.author,
      project_status: 'open',
    });

    const [document] = await db.query('SELECT * FROM document');
    const expectedKey = `projects/${res.body.projectId}/v1.pdf`;
    expect(document).toMatchObject({
      project_id: res.body.projectId,
      version_number: 1,
      file_name: 'manuscrito.pdf',
      file_url: expectedKey,
      result: 'pending',
    });

    expect(readFileSync(join(testEnv.storageDir, expectedKey))).toEqual(
      manuscript,
    );
  });

  it('PR-01 / CA-01: la descripción es opcional', async () => {
    await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'Proyecto sin descripción' },
      validPdf(),
    ).expect(201);

    const [project] = await db.query('SELECT project_description FROM project');
    expect(project.project_description).toBeNull();
  });

  it('PR-02 / CA-02: un título de 2 caracteres responde 400 y no guarda nada', async () => {
    const res = await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'ab' },
      validPdf(),
    ).expect(400);

    expect(res.body.message).toContain(
      'El título debe tener entre 5 y 200 caracteres.',
    );
    await expectNothingSaved();
  });

  it('PR-02 / CA-02: sin título responde 400 y no guarda nada', async () => {
    await createProject(
      tokenFor(users.author, ['author']),
      {},
      validPdf(),
    ).expect(400);
    await expectNothingSaved();
  });

  it('PR-03 / CA-03: rechaza un .txt (415) y no guarda nada', async () => {
    await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'Proyecto con txt' },
      {
        buffer: Buffer.from('hola'),
        filename: 'notas.txt',
        contentType: 'text/plain',
      },
    ).expect(415);
    await expectNothingSaved();
  });

  it('PR-03 / CA-03: rechaza un ejecutable renombrado a .pdf (415) y no guarda nada', async () => {
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(512)]);
    await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'Proyecto con exe' },
      {
        buffer: exe,
        filename: 'manuscrito.pdf',
        contentType: 'application/pdf',
      },
    ).expect(415);
    await expectNothingSaved();
  });

  it('PR-04 / CA-04: un PDF de más de 10 MB responde 413 indicando el máximo', async () => {
    const tooBig = Buffer.concat([pdf(), Buffer.alloc(10 * 1024 * 1024)]);

    const res = await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'Proyecto demasiado grande' },
      validPdf(tooBig),
    ).expect(413);

    expect(res.body.message).toBe(
      'El archivo excede el tamaño máximo de 10 MB.',
    );
    await expectNothingSaved();
  });

  it('PR-05 / CA-05: sin archivo responde 400 y pide adjuntar el PDF', async () => {
    const res = await createProject(tokenFor(users.author, ['author']), {
      projectName: 'Proyecto sin archivo',
    }).expect(400);

    expect(res.body.message).toBe('Debes adjuntar el manuscrito en PDF.');
    await expectNothingSaved();
  });

  describe('PR-06 / CA-06: solo autores', () => {
    it('sin sesión responde 401', async () => {
      await createProject(
        null,
        { projectName: 'Proyecto anónimo' },
        validPdf(),
      ).expect(401);
      await expectNothingSaved();
    });

    it('con un token inválido responde 401', async () => {
      await createProject(
        'Bearer token.que.no.sirve',
        { projectName: 'Proyecto anónimo' },
        validPdf(),
      ).expect(401);
      await expectNothingSaved();
    });

    it('un revisor (no está en la tabla author) responde 403', async () => {
      const res = await createProject(
        tokenFor(users.reviewer, ['reviewer']),
        { projectName: 'Proyecto de un revisor' },
        validPdf(),
      ).expect(403);

      expect(res.body.message).toBe('Solo los autores pueden crear proyectos.');
      await expectNothingSaved();
    });
  });

  it('PR-07 / CA-07: el mismo autor no puede repetir título (409); otro autor sí puede usarlo (201)', async () => {
    await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'Mi Manuscrito' },
      validPdf(),
    ).expect(201);

    const repeated = await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'mi manuscrito' },
      validPdf(),
    ).expect(409);
    expect(repeated.body.message).toBe(
      'Ya tienes un proyecto abierto con ese título.',
    );

    await createProject(
      tokenFor(users.otherAuthor, ['author']),
      { projectName: 'Mi Manuscrito' },
      validPdf(),
    ).expect(201);

    expect(await count('project')).toBe(2);
    expect(await count('document')).toBe(2);
    expect(storedFiles()).toHaveLength(2);
  });

  it('PR-07 / CA-07: si el proyecto anterior ya se cerró, el autor puede reusar el título', async () => {
    await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'Proyecto cerrado' },
      validPdf(),
    ).expect(201);
    await db.query(`UPDATE project SET project_status = 'closed_rejected'`);

    await createProject(
      tokenFor(users.author, ['author']),
      { projectName: 'Proyecto cerrado' },
      validPdf(),
    ).expect(201);
  });

  it('PR-08 / CA-08: si falla el INSERT de document después de guardar el archivo, no queda proyecto, documento ni archivo', async () => {
    await db.query(`
      CREATE FUNCTION fn_test_fail_document() RETURNS TRIGGER AS $$
      BEGIN
        RAISE EXCEPTION 'falla simulada al insertar document';
      END;
      $$ LANGUAGE plpgsql;
      CREATE TRIGGER trg_test_fail_document BEFORE INSERT ON document
        FOR EACH ROW EXECUTE FUNCTION fn_test_fail_document();
    `);

    try {
      await createProject(
        tokenFor(users.author, ['author']),
        { projectName: 'Proyecto que falla' },
        validPdf(),
      ).expect(500);

      await expectNothingSaved();
    } finally {
      await db.query(`
        DROP TRIGGER trg_test_fail_document ON document;
        DROP FUNCTION fn_test_fail_document();
      `);
    }
  });

  describe('apoyo a HU-01: el autor ve lo que creó', () => {
    const binary = (
      res: any,
      callback: (err: Error | null, body: Buffer) => void,
    ) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => callback(null, Buffer.concat(chunks)));
    };

    const createAs = async (
      uid: number,
      projectName: string,
      content: ReturnType<typeof pdf>,
    ) =>
      (
        await createProject(
          tokenFor(uid, ['author']),
          { projectName },
          validPdf(content),
        ).expect(201)
      ).body.projectId as number;

    it('GET /projects/mine regresa solo los proyectos del autor, el más reciente primero', async () => {
      await createAs(users.author, 'Primer proyecto', pdf('uno'));
      await createAs(users.otherAuthor, 'Proyecto de otro autor', pdf('otro'));
      await createAs(users.author, 'Segundo proyecto', pdf('dos'));

      const res = await request(app.getHttpServer())
        .get('/projects/mine')
        .set('Authorization', tokenFor(users.author, ['author']))
        .expect(200);

      expect(res.body.map((p: any) => p.projectName)).toEqual([
        'Segundo proyecto',
        'Primer proyecto',
      ]);
      expect(res.body[0]).toEqual({
        projectId: expect.any(Number),
        projectName: 'Segundo proyecto',
        projectDescription: null,
        projectStatus: 'open',
        createdAt: expect.any(String),
        documents: [
          {
            documentId: expect.any(Number),
            versionNumber: 1,
            fileName: 'manuscrito.pdf',
            uploadedAt: expect.any(String),
          },
        ],
      });
    });

    it('GET /projects/mine sin sesión responde 401', async () => {
      await request(app.getHttpServer()).get('/projects/mine').expect(401);
    });

    it('GET /projects/:id/documents/1 entrega el PDF a su autor', async () => {
      const manuscript = pdf('contenido para descargar');
      const projectId = await createAs(
        users.author,
        'Proyecto descargable',
        manuscript,
      );

      const res = await request(app.getHttpServer())
        .get(`/projects/${projectId}/documents/1`)
        .set('Authorization', tokenFor(users.author, ['author']))
        .buffer(true)
        .parse(binary)
        .expect(200);

      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.headers['content-disposition']).toContain('manuscrito.pdf');
      expect(res.body).toEqual(manuscript);
    });

    it('GET /projects/:id/documents/1 de otro autor responde 404', async () => {
      const projectId = await createAs(users.author, 'Proyecto privado', pdf());

      await request(app.getHttpServer())
        .get(`/projects/${projectId}/documents/1`)
        .set('Authorization', tokenFor(users.otherAuthor, ['author']))
        .expect(404);
    });

    it('GET /projects/:id/documents/2 que todavía no existe responde 404', async () => {
      const projectId = await createAs(users.author, 'Proyecto solo v1', pdf());

      await request(app.getHttpServer())
        .get(`/projects/${projectId}/documents/2`)
        .set('Authorization', tokenFor(users.author, ['author']))
        .expect(404);
    });

    it('GET /projects/abc/documents/1 responde 400', async () => {
      await request(app.getHttpServer())
        .get('/projects/abc/documents/1')
        .set('Authorization', tokenFor(users.author, ['author']))
        .expect(400);
    });
  });
});
