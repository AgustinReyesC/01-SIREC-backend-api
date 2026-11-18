import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Response } from 'express';
import { MAX_PDF_SIZE_MB } from './pdf-file.validator';

/**
 * Multer (FileInterceptor) rechaza los archivos de más de 10 MB con un 413
 * cuyo mensaje es "File too large". Este filtro cambia el mensaje para que
 * indique el tamaño máximo, como pide CA-04.
 */
@Catch(PayloadTooLargeException)
export class FileTooLargeFilter implements ExceptionFilter {
  catch(_exception: PayloadTooLargeException, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.PAYLOAD_TOO_LARGE)
      .json({
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        error: 'Payload Too Large',
        message: `El archivo excede el tamaño máximo de ${MAX_PDF_SIZE_MB} MB.`,
      });
  }
}
