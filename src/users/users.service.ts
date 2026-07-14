import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt'
import { User } from './user.entity';
import { UserRole } from './user-role.entity';
import { Role } from 'src/roles/role.entity';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {

    constructor(
        @InjectRepository(User)
        private usersRepository: Repository<User>,
        @InjectRepository(UserRole)
        private userRolesRepository: Repository<UserRole>,
        @InjectRepository(Role)
        private rolesRepository: Repository<Role>,
        private dataSource: DataSource,
    ){}

    async create(dto: CreateUserDto): Promise<User> {
        const existing = await this.usersRepository.findOneBy({ mail: dto.mail });
        if(existing) {
            throw new ConflictException('El correo ya está registrado');
        }

        const role = await this.rolesRepository.findOneBy({ name: dto.role });
        if(existing) {
            throw new ConflictException(`Rol "${dto.role}" no existe`);
        }

        const password_hash = await bcrypt.hash(dto.password, 10);

        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const user = this.usersRepository.create({
                mail: dto.mail,
                password_hash,
                name: dto.name,
                last_name: dto.last_name,
                second_last_name: dto.second_last_name ?? null,
                created_at: new Date(),
                updated_at: new Date(),
            });

            const savedUser = await this.usersRepository.save(user);

            const userRole = this.userRolesRepository.create({
                uid: savedUser.uid,
                roleId: role!.id,
                assigned_in: new Date()
            });
            await this.userRolesRepository.save(userRole);

            return savedUser;
        } catch(error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    }

    findByEmail(mail: string): Promise<User | null> {
        return this.usersRepository.findOneBy({ mail });
    }

    findOne(uid: number): Promise<User | null>{
        return this.usersRepository.findOneBy({ uid });
    }
}
