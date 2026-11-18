import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import type { JwtPayload } from './authenticated-user.interface';
import { LoginDto, LoginResponseDto } from './dto/login.dto';
import { LOGIN_ROLE_LABEL } from './login-role';

export const INVALID_CREDENTIALS_MESSAGE = 'Correo o contraseña incorrectos.';

/**
 * Hash con el que se compara cuando el correo no existe, para que la
 * respuesta tarde lo mismo y no revele qué correos están registrados.
 */
const DUMMY_PASSWORD_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8.nGq0yV1Y5ZBJF1iqZ7H6r9GFK3vW';

/** Inicio de sesión con correo, contraseña y el rol con que se entra. */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.userRoles', 'userRole')
      .leftJoinAndSelect('userRole.role', 'role')
      .where('LOWER(user.mail) = :mail', {
        mail: dto.mail.trim().toLowerCase(),
      })
      .getOne();

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.password_hash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    if (user.is_active === false) {
      throw new ForbiddenException('Tu cuenta está desactivada.');
    }

    const hasRole = (user.userRoles ?? []).some(
      (userRole) => userRole.role?.name === dto.role,
    );
    if (!hasRole) {
      throw new ForbiddenException(
        `No tienes el rol de ${LOGIN_ROLE_LABEL[dto.role]}.`,
      );
    }

    // La sesión solo lleva el rol con que se entró
    const payload: JwtPayload = {
      sub: user.uid,
      mail: user.mail,
      roles: [dto.role],
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: { uid: user.uid, mail: user.mail, name: user.name, role: dto.role },
    };
  }
}
