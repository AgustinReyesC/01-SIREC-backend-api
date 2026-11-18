import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { FileStorage } from './file-storage.interface';

/** Guarda los archivos en disco, dentro de `baseDir`. */
export class LocalFileStorage implements FileStorage {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = resolve(baseDir);
  }

  async save(key: string, content: Buffer): Promise<string> {
    const path = this.resolveKey(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content);
    return key;
  }

  read(key: string): Promise<Buffer> {
    return readFile(this.resolveKey(key));
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolveKey(key), { force: true });
  }

  /** Convierte la llave en ruta absoluta sin dejar que salga de baseDir. */
  private resolveKey(key: string): string {
    const path = resolve(this.baseDir, key);
    const rel = relative(this.baseDir, path);
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) {
      throw new Error(`Llave de archivo inválida: ${key}`);
    }
    return path;
  }
}
