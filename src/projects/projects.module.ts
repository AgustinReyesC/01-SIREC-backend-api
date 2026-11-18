import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Author } from '../authors/author.entity';
import { ProjectDocument } from './entities/project-document.entity';
import { Project } from './entities/project.entity';
import { PdfFileValidator } from './pdf-file.validator';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { FILE_STORAGE } from './storage/file-storage.interface';
import { LocalFileStorage } from './storage/local-file-storage';

@Module({
  imports: [
    TypeOrmModule.forFeature([Project, ProjectDocument, Author]),
    AuthModule,
  ],
  controllers: [ProjectsController],
  providers: [
    ProjectsService,
    PdfFileValidator,
    {
      provide: FILE_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new LocalFileStorage(
          config.get<string>('FILE_STORAGE_DIR') ?? 'uploads',
        ),
    },
  ],
})
export class ProjectsModule {}
