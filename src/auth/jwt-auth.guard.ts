import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Verifica el token de sesión antes de llegar al controlador.
 * Sin token o con token inválido/expirado responde 401 (CA-06).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
