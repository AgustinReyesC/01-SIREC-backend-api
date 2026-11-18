/**
 * Contenido del token JWT que emite SIREC.
 * `sub` es el uid del usuario (tabla users).
 */
export interface JwtPayload {
  sub: number;
  mail: string;
  roles: string[];
}

/** Usuario ya identificado que JwtAuthGuard deja en `request.user`. */
export interface AuthenticatedUser {
  uid: number;
  mail: string;
  roles: string[];
}
