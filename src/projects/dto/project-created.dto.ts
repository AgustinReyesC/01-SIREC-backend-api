import { ProjectStatus } from '../entities/project-status.enum';

/** Resumen de una versión del manuscrito. */
export class DocumentSummary {
  documentId!: number;
  versionNumber!: 1 | 2;
  fileName!: string;
  uploadedAt!: Date;
}

/** Respuesta 201 de POST /projects. */
export class ProjectCreatedDto {
  projectId!: number;
  projectName!: string;
  projectStatus!: ProjectStatus;
  document!: DocumentSummary;
}
