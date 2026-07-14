import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm'
import { UserRole } from '../users/user-role.entity'

@Entity('roles')
export class Role {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ unique: true })
    name!: string;

    @OneToMany(()=> UserRole, (userRole) => userRole.role)
    userRoles!: UserRole[];
}