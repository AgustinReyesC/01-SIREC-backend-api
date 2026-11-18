import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AuthenticatedUser } from '../auth/authenticated-user.interface';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateProjectDto } from './dto/create-project.dto';
import { ProjectCreatedDto } from './dto/project-created.dto';
import { ProjectSummaryDto } from './dto/project-summary.dto';
import { FileTooLargeFilter } from './file-too-large.filter';
import { MAX_PDF_SIZE_BYTES, PdfFileValidator } from './pdf-file.validator';
import { ProjectsService } from './projects.service';

/**
 * POST /projects (multipart/form-data): projectName, projectDescription, file.
 * Orden en NestJS: JwtAuthGuard (401) → Multer, en memoria y con límite de
 * 10 MB (413) → ValidationPipe del DTO (400) → PdfFileValidator (400/415)
 * → ProjectsService (403/409/500).
 *
 * Apoyo a HU-01 (para que el autor vea lo que creó):
 *   GET /projects/mine                              → sus proyectos
 *   GET /projects/:projectId/documents/:version     → su PDF (404 si no es suyo)
 */
@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly pdfValidator: PdfFileValidator,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseFilters(FileTooLargeFilter)
  @UseInterceptors(
    // Sin `storage` ni `dest`, Multer deja el archivo en memoria (file.buffer)
    FileInterceptor('file', {
      limits: { fileSize: MAX_PDF_SIZE_BYTES, files: 1 },
    }),
  )
  createProject(
    @CurrentUser() user: AuthenticatedUser,
    @Body(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    dto: CreateProjectDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<ProjectCreatedDto> {
    const pdf = this.pdfValidator.validate(file);
    return this.projectsService.createProject(user.uid, dto, pdf);
  }

  @Get('mine')
  findMyProjects(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProjectSummaryDto[]> {
    return this.projectsService.findMyProjects(user.uid);
  }

  @Get(':projectId/documents/:versionNumber')
  async getDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('versionNumber', ParseIntPipe) versionNumber: number,
  ): Promise<StreamableFile> {
    const file = await this.projectsService.getDocumentFile(
      user.uid,
      projectId,
      versionNumber,
    );
    return new StreamableFile(file.content, {
      type: 'application/pdf',
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      length: file.content.length,
    });
  }
}
