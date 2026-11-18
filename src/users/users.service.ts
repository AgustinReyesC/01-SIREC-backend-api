import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './user.entity';
import { UserRole } from './user-role.entity';
import { Role } from 'src/roles/role.entity';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Role)
    private rolesRepository: Repository<Role>,
    private dataSource: DataSource,
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    const existing = await this.usersRepository.findOneBy({ mail: dto.mail });
    if (existing) {
      throw new ConflictException('El correo ya está registrado');
    }

    const role = await this.rolesRepository.findOneBy({ name: dto.role });
    if (!role) {
      throw new BadRequestException(`Rol "${dto.role}" no existe`);
    }

    const password_hash = await bcrypt.hash(dto.password, 10);

    // Usuario y rol se guardan juntos: si algo falla no queda ninguno
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const savedUser = await manager.save(
        manager.create(User, {
          mail: dto.mail,
          password_hash,
          name: dto.name,
          last_name: dto.last_name,
          second_last_name: dto.second_last_name ?? null,
          created_at: new Date(),
          updated_at: new Date(),
        }),
      );

      await manager.save(
        manager.create(UserRole, {
          uid: savedUser.uid,
          roleId: role.id,
          assigned_in: new Date(),
        }),
      );

      await queryRunner.commitTransaction();
      return savedUser;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  findByEmail(mail: string): Promise<User | null> {
    return this.usersRepository.findOneBy({ mail });
  }

  findOne(uid: number): Promise<User | null> {
    return this.usersRepository.findOneBy({ uid });
  }
}
