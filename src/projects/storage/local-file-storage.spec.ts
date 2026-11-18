import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalFileStorage } from './local-file-storage';

describe('LocalFileStorage', () => {
  let baseDir: string;
  let storage: LocalFileStorage;

  beforeEach(() => {
    baseDir = mkdtempSync(join(tmpdir(), 'sirec-storage-'));
    storage = new LocalFileStorage(baseDir);
  });

  afterEach(() => rmSync(baseDir, { recursive: true, force: true }));

  it('guarda el archivo y regresa su ruta relativa', async () => {
    const url = await storage.save('projects/1/v1.pdf', Buffer.from('%PDF-'));

    expect(url).toBe('projects/1/v1.pdf');
    expect(readFileSync(join(baseDir, 'projects/1/v1.pdf'), 'utf8')).toBe(
      '%PDF-',
    );
  });

  it('borra el archivo y no falla si ya no existe', async () => {
    await storage.save('projects/1/v1.pdf', Buffer.from('%PDF-'));
    await storage.delete('projects/1/v1.pdf');
    await storage.delete('projects/1/v1.pdf');

    expect(existsSync(join(baseDir, 'projects/1/v1.pdf'))).toBe(false);
  });

  it('no permite salir de la carpeta base', async () => {
    await expect(
      storage.save('../fuera.pdf', Buffer.from('x')),
    ).rejects.toThrow('Llave de archivo inválida');
  });

  it('lee un archivo guardado', async () => {
    await storage.save('projects/1/v1.pdf', Buffer.from('%PDF-1.7'));
    await expect(storage.read('projects/1/v1.pdf')).resolves.toEqual(
      Buffer.from('%PDF-1.7'),
    );
  });
});
