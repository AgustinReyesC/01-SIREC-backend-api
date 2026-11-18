/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/require-await -- pruebas: mocks sin tipo */
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { AuthService, INVALID_CREDENTIALS_MESSAGE } from './auth.service';
import { LoginDto } from './dto/login.dto';

describe('AuthService', () => {
  const password = 'Prueba123!';
  let passwordHash: string;
  let foundUser: Partial<User> | null;
  let lastWhereParams: Record<string, unknown>;
  let jwt: { signAsync: jest.Mock };
  let service: AuthService;

  const userWithRoles = (...roleNames: string[]): Partial<User> => ({
    uid: 3,
    mail: 'autor@sirec.test',
    name: 'Ana',
    password_hash: passwordHash,
    is_active: true,
    userRoles: roleNames.map((name) => ({ role: { name } })) as any,
  });

  const login = (overrides: Partial<LoginDto> = {}) =>
    service.login({
      mail: 'autor@sirec.test',
      password,
      role: 'author',
      ...overrides,
    });

  beforeAll(async () => {
    passwordHash = await bcrypt.hash(password, 4);
  });

  beforeEach(() => {
    foundUser = userWithRoles('author');
    const qb: any = {
      leftJoinAndSelect: () => qb,
      where: (_sql: string, params: Record<string, unknown>) => {
        lastWhereParams = params;
        return qb;
      },
      getOne: async () => foundUser,
    };
    const repository = {
      createQueryBuilder: () => qb,
    } as unknown as Repository<User>;
    jwt = { signAsync: jest.fn(async () => 'token-firmado') };
    service = new AuthService(repository, jwt as unknown as JwtService);
  });

  it('con correo, contraseña y rol correctos regresa el token y el usuario', async () => {
    await expect(login()).resolves.toEqual({
      accessToken: 'token-firmado',
      user: { uid: 3, mail: 'autor@sirec.test', name: 'Ana', role: 'author' },
    });
  });

  it('el token solo lleva el rol con que se entró', async () => {
    foundUser = userWithRoles('author', 'reviewer');

    await login({ role: 'reviewer' });

    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 3,
      mail: 'autor@sirec.test',
      roles: ['reviewer'],
    });
  });

  it('busca el correo sin importar mayúsculas ni espacios', async () => {
    await login({ mail: '  Autor@SIREC.test ' });
    expect(lastWhereParams).toEqual({ mail: 'autor@sirec.test' });
  });

  it('con contraseña incorrecta responde 401 con mensaje genérico', async () => {
    await expect(login({ password: 'otra' })).rejects.toThrow(
      new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE),
    );
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('con un correo que no existe responde el mismo 401', async () => {
    foundUser = null;
    await expect(login()).rejects.toThrow(
      new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE),
    );
  });

  it('si el usuario no tiene el rol elegido responde 403', async () => {
    await expect(login({ role: 'reviewer' })).rejects.toThrow(
      new ForbiddenException('No tienes el rol de revisor.'),
    );
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('si la cuenta está desactivada responde 403', async () => {
    foundUser = { ...userWithRoles('author'), is_active: false };
    await expect(login()).rejects.toThrow(
      new ForbiddenException('Tu cuenta está desactivada.'),
    );
  });
});
