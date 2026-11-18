import { ProjectStatus } from '../entities/project-status.enum';

/** Resumen del manuscrito guardado (versión 1). */
export class DocumentSummary {
  documentId!: number;
  versionNumber!: 1;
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
