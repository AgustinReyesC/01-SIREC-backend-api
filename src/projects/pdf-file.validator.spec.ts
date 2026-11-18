import {
  BadRequestException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { PdfFileValidator } from './pdf-file.validator';

const makeFile = (
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File =>
  ({
    fieldname: 'file',
    originalname: 'manuscrito.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\n%contenido de prueba'),
    size: 30,
    ...overrides,
  }) as Express.Multer.File;

describe('PdfFileValidator', () => {
  const validator = new PdfFileValidator();

  it('acepta un PDF real (extensión, tipo y firma %PDF-)', () => {
    const file = makeFile();
    expect(validator.validate(file)).toBe(file);
  });

  it('acepta la extensión en mayúsculas', () => {
    expect(() =>
      validator.validate(makeFile({ originalname: 'MANUSCRITO.PDF' })),
    ).not.toThrow();
  });

  describe('PR-05 / CA-05: archivo obligatorio', () => {
    it('pide adjuntar el PDF cuando no viene archivo (400)', () => {
      expect(() => validator.validate(undefined)).toThrow(BadRequestException);
      expect(() => validator.validate(undefined)).toThrow(
        'Debes adjuntar el manuscrito en PDF.',
      );
    });
  });

  describe('PR-03 / CA-03: solo archivos PDF', () => {
    it('rechaza un .txt (415)', () => {
      const txt = makeFile({
        originalname: 'notas.txt',
        mimetype: 'text/plain',
        buffer: Buffer.from('hola mundo'),
      });
      expect(() => validator.validate(txt)).toThrow(
        UnsupportedMediaTypeException,
      );
    });

    it('rechaza un ejecutable renombrado a .pdf (415)', () => {
      const fakePdf = makeFile({
        originalname: 'manuscrito.pdf',
        mimetype: 'application/pdf',
        buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]), // "MZ" (PE/EXE)
      });
      expect(() => validator.validate(fakePdf)).toThrow(
        UnsupportedMediaTypeException,
      );
    });

    it('rechaza un PDF real con extensión distinta (415)', () => {
      expect(() =>
        validator.validate(makeFile({ originalname: 'manuscrito.docx' })),
      ).toThrow(UnsupportedMediaTypeException);
    });

    it('rechaza un PDF real con tipo MIME distinto (415)', () => {
      expect(() =>
        validator.validate(makeFile({ mimetype: 'application/octet-stream' })),
      ).toThrow(UnsupportedMediaTypeException);
    });

    it('rechaza un archivo vacío (415)', () => {
      expect(() =>
        validator.validate(makeFile({ buffer: Buffer.alloc(0), size: 0 })),
      ).toThrow(UnsupportedMediaTypeException);
    });
  });
});
