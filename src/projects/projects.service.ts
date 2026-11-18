import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { Author } from '../authors/author.entity';
import { CreateProjectDto } from './dto/create-project.dto';
import { DocumentSummary, ProjectCreatedDto } from './dto/project-created.dto';
import type { DocumentFile } from './dto/project-summary.dto';
import { ProjectSummaryDto } from './dto/project-summary.dto';
import { ProjectDocument } from './entities/project-document.entity';
import { ProjectStatus } from './entities/project-status.enum';
import { Project } from './entities/project.entity';
import { FILE_STORAGE } from './storage/file-storage.interface';
import type { FileStorage } from './storage/file-storage.interface';

/** Índice único de infraestructura (011) que respalda CA-07. */
const OPEN_TITLE_UNIQUE_INDEX = 'ux_project_open_title_by_author';
const PG_UNIQUE_VIOLATION = '23505';

const TITLE_TAKEN_MESSAGE = 'Ya tienes un proyecto abierto con ese título.';
const DOCUMENT_NOT_FOUND_MESSAGE = 'No se encontró el documento.';

/** Registra un proyecto nuevo con su manuscrito (HU-01) y lo consulta. */
@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    private readonly dataSource: DataSource,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  /**
   * CA-01 y CA-08: guarda proyecto, archivo y documento v1 en una
   * transacción. Si algo falla (incluido el COMMIT) hace ROLLBACK y borra
   * el archivo si ya se había guardado.
   */
  async createProject(
    authorId: number,
    dto: CreateProjectDto,
    file: Express.Multer.File,
  ): Promise<ProjectCreatedDto> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    let savedFileKey: string | null = null;

    try {
      const manager = queryRunner.manager;

      await this.assertIsAuthor(manager, authorId);
      await this.assertTitleIsAvailable(manager, authorId, dto.projectName);

      const project = await manager.save(
        manager.create(Project, {
          projectName: dto.projectName,
          projectDescription: dto.projectDescription ?? null,
          authorId,
        }),
      );

      const fileKey = `projects/${project.id}/v1.pdf`;
      const fileUrl = await this.storage.save(fileKey, file.buffer);
      savedFileKey = fileKey;

      const document = await manager.save(
        manager.create(ProjectDocument, {
          projectId: project.id,
          versionNumber: 1,
          fileName: file.originalname,
          fileUrl,
        }),
      );

      await queryRunner.commitTransaction();
      return this.toResponse(project, document);
    } catch (error) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      if (savedFileKey) {
        await this.deleteFileQuietly(savedFileKey);
      }
      throw this.toHttpError(error);
    } finally {
      await queryRunner.release();
    }
  }

  /** Apoyo a HU-01: el autor consulta sus propios proyectos (más reciente primero). */
  async findMyProjects(authorId: number): Promise<ProjectSummaryDto[]> {
    const projects = await this.dataSource.getRepository(Project).find({
      where: { authorId },
      relations: { documents: true },
      order: {
        createdAt: 'DESC',
        id: 'DESC',
        documents: { versionNumber: 'ASC' },
      },
    });

    return projects.map((project) => ({
      projectId: Number(project.id),
      projectName: project.projectName,
      projectDescription: project.projectDescription,
      projectStatus: project.projectStatus,
      createdAt: project.createdAt,
      documents: (project.documents ?? []).map((document) =>
        this.toDocumentSummary(document),
      ),
    }));
  }

  /**
   * Apoyo a HU-01: el autor abre una versión de su manuscrito. Si el proyecto
   * no existe o es de otro autor responde 404, para no revelar que existe.
   */
  async getDocumentFile(
    authorId: number,
    projectId: number,
    versionNumber: number,
  ): Promise<DocumentFile> {
    const document = await this.dataSource
      .getRepository(ProjectDocument)
      .findOne({
        where: {
          projectId,
          versionNumber: versionNumber as 1 | 2,
          project: { authorId },
        },
        relations: { project: true },
      });

    if (!document) {
      throw new NotFoundException(DOCUMENT_NOT_FOUND_MESSAGE);
    }

    try {
      return {
        fileName: document.fileName,
        content: await this.storage.read(document.fileUrl),
      };
    } catch (error) {
      this.logger.error(
        `No se encontró el archivo ${document.fileUrl} del documento ${document.id}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new NotFoundException(DOCUMENT_NOT_FOUND_MESSAGE);
    }
  }

  /** CA-06: el usuario debe estar registrado en la tabla author. */
  private async assertIsAuthor(
    manager: EntityManager,
    uid: number,
  ): Promise<void> {
    const isAuthor = await manager.exists(Author, { where: { uid } });
    if (!isAuthor) {
      throw new ForbiddenException('Solo los autores pueden crear proyectos.');
    }
  }

  /**
   * CA-07: el mismo autor no puede tener dos proyectos abiertos con el mismo
   * título (sin importar mayúsculas). Otro autor sí puede usarlo.
   */
  private async assertTitleIsAvailable(
    manager: EntityManager,
    authorId: number,
    projectName: string,
  ): Promise<void> {
    const titleTaken = await manager
      .createQueryBuilder(Project, 'project')
      .where('project.author_id = :authorId', { authorId })
      .andWhere('LOWER(project.project_name) = LOWER(:projectName)', {
        projectName,
      })
      .andWhere('project.project_status = :status', {
        status: ProjectStatus.OPEN,
      })
      .getExists();

    if (titleTaken) {
      throw new ConflictException(TITLE_TAKEN_MESSAGE);
    }
  }

  private toResponse(
    project: Project,
    document: ProjectDocument,
  ): ProjectCreatedDto {
    return {
      projectId: Number(project.id),
      projectName: project.projectName,
      projectStatus: project.projectStatus,
      document: this.toDocumentSummary(document),
    };
  }

  private toDocumentSummary(document: ProjectDocument): DocumentSummary {
    return {
      documentId: Number(document.id),
      versionNumber: document.versionNumber,
      fileName: document.fileName,
      uploadedAt: document.createdAt,
    };
  }

  /** Los errores esperados (403, 409) pasan tal cual; lo demás es 500. */
  private toHttpError(error: unknown): HttpException {
    if (error instanceof HttpException) {
      return error;
    }
    // Dos peticiones simultáneas con el mismo título: lo detecta el índice único.
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string; constraint?: string })?.code ===
        PG_UNIQUE_VIOLATION &&
      (error.driverError as { constraint?: string })?.constraint ===
        OPEN_TITLE_UNIQUE_INDEX
    ) {
      return new ConflictException(TITLE_TAKEN_MESSAGE);
    }
    this.logger.error(
      'No se pudo registrar el proyecto',
      error instanceof Error ? error.stack : String(error),
    );
    return new InternalServerErrorException(
      'No se pudo registrar el proyecto. Intenta de nuevo.',
    );
  }

  private async deleteFileQuietly(key: string): Promise<void> {
    try {
      await this.storage.delete(key);
    } catch (error) {
      this.logger.error(
        `No se pudo borrar el archivo ${key} después del ROLLBACK`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
