/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/require-await, @typescript-eslint/unbound-method, @typescript-eslint/no-unused-vars -- pruebas: respuestas HTTP y mocks sin tipo */
import {
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { Author } from '../authors/author.entity';
import { ProjectDocument } from './entities/project-document.entity';
import { ProjectStatus } from './entities/project-status.enum';
import { Project } from './entities/project.entity';
import { ProjectsService } from './projects.service';
import { FileStorage } from './storage/file-storage.interface';

/**
 * Pruebas unitarias de ProjectsService con la BD simulada.
 * Las de integración contra PostgreSQL están en test/projects.e2e-spec.ts.
 */
describe('ProjectsService', () => {
  const file = {
    originalname: 'manuscrito.pdf',
    buffer: Buffer.from('%PDF-1.7'),
  } as Express.Multer.File;
  const dto = { projectName: 'Mi manuscrito', projectDescription: 'Resumen' };
  const createdAt = new Date('2026-11-18T10:00:00Z');

  let isAuthor: boolean;
  let titleTaken: boolean;
  let failOn: 'none' | 'document' | 'commit';
  let queryRunner: any;
  let storage: jest.Mocked<FileStorage>;
  let projectRepository: { find: jest.Mock };
  let documentRepository: { findOne: jest.Mock };
  let service: ProjectsService;

  // Los errores 500 se registran con Logger; aquí no ensucian la salida.
  beforeAll(() => Logger.overrideLogger(false));
  afterAll(() =>
    Logger.overrideLogger(['log', 'error', 'warn', 'debug', 'verbose']),
  );

  beforeEach(() => {
    isAuthor = true;
    titleTaken = false;
    failOn = 'none';

    const manager = {
      exists: jest.fn(async (entity) => entity === Author && isAuthor),
      createQueryBuilder: jest.fn(() => {
        const qb: any = {
          where: () => qb,
          andWhere: () => qb,
          getExists: async () => titleTaken,
        };
        return qb;
      }),
      create: jest.fn((_entity, data) => ({ ...data })),
      save: jest.fn(async (entity: any) => {
        if (entity.versionNumber !== undefined) {
          if (failOn === 'document')
            throw new Error('falla al insertar document');
          return { ...entity, id: 7, createdAt } as ProjectDocument;
        }
        return {
          ...entity,
          id: 42,
          projectStatus: ProjectStatus.OPEN,
          createdAt,
        } as Project;
      }),
    };

    queryRunner = {
      manager,
      isTransactionActive: false,
      connect: jest.fn(),
      startTransaction: jest.fn(async () => {
        queryRunner.isTransactionActive = true;
      }),
      commitTransaction: jest.fn(async () => {
        if (failOn === 'commit') throw new Error('falla en COMMIT');
        queryRunner.isTransactionActive = false;
      }),
      rollbackTransaction: jest.fn(async () => {
        queryRunner.isTransactionActive = false;
      }),
      release: jest.fn(),
    };

    storage = {
      save: jest.fn(async (key: string, _content: Buffer) => key),
      read: jest.fn(async (_key: string) => Buffer.from('%PDF-1.7')),
      delete: jest.fn(async (_key: string) => undefined),
    };

    projectRepository = { find: jest.fn(async () => []) };
    documentRepository = { findOne: jest.fn(async () => null) };

    const dataSource = {
      createQueryRunner: () => queryRunner,
      getRepository: (entity: unknown) =>
        entity === Project ? projectRepository : documentRepository,
    } as unknown as DataSource;
    service = new ProjectsService(dataSource, storage);
  });

  it('CA-01: crea el proyecto abierto y el documento v1 en una transacción', async () => {
    const result = await service.createProject(5, dto, file);

    expect(result).toEqual({
      projectId: 42,
      projectName: 'Mi manuscrito',
      projectStatus: ProjectStatus.OPEN,
      document: {
        documentId: 7,
        versionNumber: 1,
        fileName: 'manuscrito.pdf',
        uploadedAt: createdAt,
      },
    });
    expect(storage.save).toHaveBeenCalledWith(
      'projects/42/v1.pdf',
      file.buffer,
    );
    expect(queryRunner.manager.create).toHaveBeenCalledWith(ProjectDocument, {
      projectId: 42,
      versionNumber: 1,
      fileName: 'manuscrito.pdf',
      fileUrl: 'projects/42/v1.pdf',
    });
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('guarda la descripción como null cuando no se envía', async () => {
    await service.createProject(5, { projectName: 'Mi manuscrito' }, file);
    expect(queryRunner.manager.create).toHaveBeenCalledWith(Project, {
      projectName: 'Mi manuscrito',
      projectDescription: null,
      authorId: 5,
    });
  });

  it('CA-06: un usuario que no es autor recibe 403 y no se guarda nada', async () => {
    isAuthor = false;

    await expect(service.createProject(5, dto, file)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(queryRunner.manager.save).not.toHaveBeenCalled();
    expect(storage.save).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('CA-07: título repetido del mismo autor recibe 409 y no se guarda nada', async () => {
    titleTaken = true;

    await expect(service.createProject(5, dto, file)).rejects.toThrow(
      new ConflictException('Ya tienes un proyecto abierto con ese título.'),
    );
    expect(queryRunner.manager.save).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('CA-07: si el índice único detecta el título repetido también responde 409', async () => {
    queryRunner.manager.save.mockRejectedValueOnce(
      new QueryFailedError('INSERT', [], {
        code: '23505',
        constraint: 'ux_project_open_title_by_author',
      } as any),
    );

    await expect(service.createProject(5, dto, file)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('CA-08: si falla el INSERT de document hace ROLLBACK y borra el archivo (500)', async () => {
    failOn = 'document';

    await expect(service.createProject(5, dto, file)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
    expect(storage.save).toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(storage.delete).toHaveBeenCalledWith('projects/42/v1.pdf');
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('CA-08: si falla el COMMIT hace ROLLBACK y borra el archivo (500)', async () => {
    failOn = 'commit';

    await expect(service.createProject(5, dto, file)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(storage.delete).toHaveBeenCalledWith('projects/42/v1.pdf');
  });

  it('CA-08: si falla al guardar el archivo hace ROLLBACK y no intenta borrarlo', async () => {
    storage.save.mockRejectedValueOnce(new Error('disco lleno'));

    await expect(service.createProject(5, dto, file)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('CA-08: aunque falle el borrado del archivo, responde el error original', async () => {
    failOn = 'document';
    storage.delete.mockRejectedValueOnce(new Error('sin permisos'));

    await expect(service.createProject(5, dto, file)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });

  describe('apoyo a HU-01: consultar mis proyectos', () => {
    it('regresa solo los proyectos del autor, con sus versiones', async () => {
      projectRepository.find.mockResolvedValueOnce([
        {
          id: 42,
          projectName: 'Mi manuscrito',
          projectDescription: null,
          projectStatus: ProjectStatus.OPEN,
          createdAt,
          documents: [
            { id: 7, versionNumber: 1, fileName: 'manuscrito.pdf', createdAt },
          ],
        },
      ]);

      const result = await service.findMyProjects(5);

      expect(projectRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { authorId: 5 } }),
      );
      expect(result).toEqual([
        {
          projectId: 42,
          projectName: 'Mi manuscrito',
          projectDescription: null,
          projectStatus: ProjectStatus.OPEN,
          createdAt,
          documents: [
            {
              documentId: 7,
              versionNumber: 1,
              fileName: 'manuscrito.pdf',
              uploadedAt: createdAt,
            },
          ],
        },
      ]);
    });

    it('regresa una lista vacía si el autor no tiene proyectos', async () => {
      await expect(service.findMyProjects(5)).resolves.toEqual([]);
    });
  });

  describe('apoyo a HU-01: abrir mi manuscrito', () => {
    it('busca el documento solo entre los proyectos del autor y lee su archivo', async () => {
      documentRepository.findOne.mockResolvedValueOnce({
        id: 7,
        fileName: 'manuscrito.pdf',
        fileUrl: 'projects/42/v1.pdf',
      });

      const result = await service.getDocumentFile(5, 42, 1);

      expect(documentRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { projectId: 42, versionNumber: 1, project: { authorId: 5 } },
        }),
      );
      expect(storage.read).toHaveBeenCalledWith('projects/42/v1.pdf');
      expect(result).toEqual({
        fileName: 'manuscrito.pdf',
        content: Buffer.from('%PDF-1.7'),
      });
    });

    it('responde 404 si el proyecto no existe o es de otro autor', async () => {
      await expect(service.getDocumentFile(5, 42, 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(storage.read).not.toHaveBeenCalled();
    });

    it('responde 404 si el archivo ya no está en el almacenamiento', async () => {
      documentRepository.findOne.mockResolvedValueOnce({
        id: 7,
        fileName: 'manuscrito.pdf',
        fileUrl: 'projects/42/v1.pdf',
      });
      storage.read.mockRejectedValueOnce(new Error('ENOENT'));

      await expect(service.getDocumentFile(5, 42, 1)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
