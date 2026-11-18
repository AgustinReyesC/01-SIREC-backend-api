import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedUser, JwtPayload } from './authenticated-user.interface';

/** Valida el token Bearer y lo convierte en AuthenticatedUser. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    const uid = Number(payload?.sub);
    if (!Number.isInteger(uid) || uid <= 0) {
      throw new UnauthorizedException('Token inválido.');
    }
    return {
      uid,
      mail: payload.mail,
      roles: Array.isArray(payload.roles) ? payload.roles : [],
    };
  }
}
