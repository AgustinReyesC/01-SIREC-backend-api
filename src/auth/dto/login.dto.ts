import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { LOGIN_ROLES } from '../login-role';
import type { LoginRole } from '../login-role';

/** Cuerpo de POST /auth/login. */
export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Escribe un correo válido.' })
  @MaxLength(150)
  mail!: string;

  @IsString()
  @IsNotEmpty({ message: 'Escribe tu contraseña.' })
  @MaxLength(200)
  password!: string;

  @IsIn(LOGIN_ROLES, { message: 'Elige un rol válido.' })
  role!: LoginRole;
}

/** Respuesta 200 de POST /auth/login. */
export class LoginResponseDto {
  accessToken!: string;
  user!: {
    uid: number;
    mail: string;
    name: string;
    role: LoginRole;
  };
}
