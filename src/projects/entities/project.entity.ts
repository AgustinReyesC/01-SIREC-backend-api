import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Author } from '../../authors/author.entity';
import { ProjectDocument } from './project-document.entity';
import { ProjectStatus } from './project-status.enum';

/** Tabla `project`. Un autor crea 0..* proyectos. */
@Entity('project')
export class Project {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: number;

  @Column({ name: 'project_name', type: 'text' })
  projectName!: string;

  @Column({ name: 'project_description', type: 'text', nullable: true })
  projectDescription!: string | null;

  @Column({ name: 'author_id', type: 'bigint' })
  authorId!: number;

  /** La BD le pone 'open' por defecto (CA-01). */
  @Column({
    name: 'project_status',
    type: 'enum',
    enum: ProjectStatus,
    enumName: 'project_status',
    default: ProjectStatus.OPEN,
  })
  projectStatus!: ProjectStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => Author)
  @JoinColumn({ name: 'author_id', referencedColumnName: 'uid' })
  author?: Author;

  @OneToMany(() => ProjectDocument, (document) => document.project)
  documents?: ProjectDocument[];
}
