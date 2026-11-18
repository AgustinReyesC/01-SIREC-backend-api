/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument -- pruebas: respuestas HTTP sin tipo */
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';

/** Login real: POST /auth/login contra PostgreSQL con el esquema de infraestructura. */
describe('POST /auth/login', () => {
  let app: INestApplication;
  let db: DataSource;
  const password = 'Prueba123!';

  const login = (body: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/auth/login').send(body);

  const createUser = async (
    mail: string,
    roles: string[],
    isActive = true,
  ): Promise<number> => {
    const hash = await bcrypt.hash(password, 4);
    const [row] = await db.query(
      `INSERT INTO users (mail, name, last_name, password_hash, is_active)
       VALUES ($1, 'Login', 'Prueba', $2, $3) RETURNING uid`,
      [mail, hash, isActive],
    );
    for (const role of roles) {
      await db.query(
        `INSERT INTO user_roles (uid, role_id) SELECT $1, id FROM roles WHERE name = $2`,
        [row.uid, role],
      );
    }
    return row.uid as number;
  };

  let authorUid: number;

  beforeAll(async () => {
    Logger.overrideLogger(['warn']);
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
    db = app.get(DataSource);

    authorUid = await createUser('login.autor@sirec.test', [
      'author',
      'reviewer',
    ]);
    await db.query(`INSERT INTO author (uid, institution) VALUES ($1, 'TEC')`, [
      authorUid,
    ]);
    await createUser('login.inactivo@sirec.test', ['author'], false);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('con datos correctos regresa 200, el token y el usuario', async () => {
    const res = await login({
      mail: 'login.autor@sirec.test',
      password,
      role: 'author',
    }).expect(200);

    expect(res.body).toEqual({
      accessToken: expect.any(String),
      user: {
        uid: authorUid,
        mail: 'login.autor@sirec.test',
        name: 'Login',
        role: 'author',
      },
    });
  });

  it('el token sirve para las rutas protegidas', async () => {
    const res = await login({
      mail: 'LOGIN.AUTOR@sirec.test',
      password,
      role: 'author',
    }).expect(200);

    await request(app.getHttpServer())
      .get('/projects/mine')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
  });

  it('puede entrar con otro rol que sí tiene', async () => {
    const res = await login({
      mail: 'login.autor@sirec.test',
      password,
      role: 'reviewer',
    }).expect(200);
    expect(res.body.user.role).toBe('reviewer');
  });

  it('con contraseña incorrecta responde 401', async () => {
    const res = await login({
      mail: 'login.autor@sirec.test',
      password: 'incorrecta',
      role: 'author',
    }).expect(401);
    expect(res.body.message).toBe('Correo o contraseña incorrectos.');
  });

  it('con un correo que no existe responde el mismo 401', async () => {
    const res = await login({
      mail: 'nadie@sirec.test',
      password,
      role: 'author',
    }).expect(401);
    expect(res.body.message).toBe('Correo o contraseña incorrectos.');
  });

  it('si no tiene el rol elegido responde 403', async () => {
    const res = await login({
      mail: 'login.autor@sirec.test',
      password,
      role: 'administrator',
    }).expect(403);
    expect(res.body.message).toBe('No tienes el rol de administrador.');
  });

  it('si la cuenta está desactivada responde 403', async () => {
    await login({
      mail: 'login.inactivo@sirec.test',
      password,
      role: 'author',
    }).expect(403);
  });

  it('con datos inválidos responde 400', async () => {
    await login({ mail: 'no-es-correo', password: '', role: 'manager' }).expect(
      400,
    );
  });
});
