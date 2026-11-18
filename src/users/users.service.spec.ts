/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/require-await -- pruebas: mocks sin tipo */
import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Role } from 'src/roles/role.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './user.entity';
import { UserRole } from './user-role.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const dto: CreateUserDto = {
    mail: 'nuevo@sirec.test',
    password: 'Prueba123!',
    name: 'Ana',
    last_name: 'López',
    role: 'author',
  };

  let usersRepository: { findOneBy: jest.Mock };
  let rolesRepository: { findOneBy: jest.Mock };
  let queryRunner: any;
  let service: UsersService;

  beforeEach(() => {
    usersRepository = { findOneBy: jest.fn(async () => null) };
    rolesRepository = {
      findOneBy: jest.fn(async () => ({ id: 1, name: 'author' })),
    };
    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: {
        create: jest.fn((_entity, data) => ({ ...data })),
        save: jest.fn(async (entity) =>
          entity.mail ? { ...entity, uid: 9 } : entity,
        ),
      },
    };
    const dataSource = {
      createQueryRunner: () => queryRunner,
    } as unknown as DataSource;
    service = new UsersService(
      usersRepository as unknown as Repository<User>,
      rolesRepository as unknown as Repository<Role>,
      dataSource,
    );
  });

  it('crea el usuario y su rol en una transacción', async () => {
    const user = await service.create(dto);

    expect(user).toMatchObject({ uid: 9, mail: 'nuevo@sirec.test' });
    expect(user.password_hash).not.toBe(dto.password);
    expect(queryRunner.manager.create).toHaveBeenCalledWith(
      UserRole,
      expect.objectContaining({ uid: 9, roleId: 1 }),
    );
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('rechaza un correo ya registrado (409)', async () => {
    usersRepository.findOneBy.mockResolvedValueOnce({ uid: 1 });
    await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza un rol que no existe (400)', async () => {
    rolesRepository.findOneBy.mockResolvedValueOnce(null);
    await expect(service.create(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(queryRunner.startTransaction).not.toHaveBeenCalled();
  });

  it('si falla al guardar el rol hace ROLLBACK', async () => {
    queryRunner.manager.save
      .mockImplementationOnce(async (entity: any) => ({ ...entity, uid: 9 }))
      .mockRejectedValueOnce(new Error('falla'));

    await expect(service.create(dto)).rejects.toThrow('falla');
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });
});
