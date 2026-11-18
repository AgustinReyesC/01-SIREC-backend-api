import { ProjectStatus } from '../entities/project-status.enum';
import { DocumentSummary } from './project-created.dto';

/** Un proyecto del autor en GET /projects/mine. */
export class ProjectSummaryDto {
  projectId!: number;
  projectName!: string;
  projectDescription!: string | null;
  projectStatus!: ProjectStatus;
  createdAt!: Date;
  /** Versiones del manuscrito, de la 1 a la 2. */
  documents!: DocumentSummary[];
}

/** Archivo del manuscrito listo para enviarse al autor. */
export interface DocumentFile {
  fileName: string;
  content: Buffer;
}
