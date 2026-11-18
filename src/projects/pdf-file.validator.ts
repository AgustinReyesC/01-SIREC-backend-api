import {
  BadRequestException,
  Injectable,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { extname } from 'node:path';

export const MAX_PDF_SIZE_MB = 10;
export const MAX_PDF_SIZE_BYTES = MAX_PDF_SIZE_MB * 1024 * 1024;

const PDF_MIME_TYPES = ['application/pdf', 'application/x-pdf'];
const PDF_SIGNATURE = '%PDF-';

/**
 * Revisa que el manuscrito exista y sea un PDF real.
 * El límite de 10 MB lo aplica antes Multer (CA-04).
 */
@Injectable()
export class PdfFileValidator {
  validate(file?: Express.Multer.File): Express.Multer.File {
    // CA-05: archivo obligatorio
    if (!file || !file.buffer) {
      throw new BadRequestException('Debes adjuntar el manuscrito en PDF.');
    }

    // CA-03: extensión, tipo y firma "%PDF-" (un .exe renombrado no pasa)
    const hasPdfExtension = extname(file.originalname).toLowerCase() === '.pdf';
    const hasPdfMimeType = PDF_MIME_TYPES.includes(file.mimetype);
    const hasPdfSignature =
      file.buffer.subarray(0, PDF_SIGNATURE.length).toString('latin1') ===
      PDF_SIGNATURE;

    if (!hasPdfExtension || !hasPdfMimeType || !hasPdfSignature) {
      throw new UnsupportedMediaTypeException(
        'El manuscrito debe ser un archivo PDF válido.',
      );
    }

    return file;
  }
}
