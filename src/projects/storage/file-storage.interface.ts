/**
 * Almacenamiento de archivos. ProjectsService depende de esta interfaz y no
 * de una implementación concreta (inversión de dependencias): hoy es disco
 * (LocalFileStorage), después puede ser la nube sin tocar el servicio.
 */
export interface FileStorage {
  /** Guarda el contenido bajo `key` y regresa la ruta que va en file_url. */
  save(key: string, content: Buffer): Promise<string>;
  /** Lee el archivo guardado bajo `key`. Falla si no existe. */
  read(key: string): Promise<Buffer>;
  /** Borra el archivo guardado bajo `key`. No falla si ya no existe. */
  delete(key: string): Promise<void>;
}

/** Token de inyección de FileStorage (las interfaces no existen en runtime). */
export const FILE_STORAGE = Symbol('FILE_STORAGE');
