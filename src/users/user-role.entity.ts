import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm'
import { User } from './user.entity'
import { Role } from '../roles/role.entity'

@Entity('user_roles')
export class UserRole {
    @PrimaryColumn()
    uid!: number;

    @PrimaryColumn({ name: 'role_id'})
    roleId!: number;

    @Column()
    assigned_in!: Date;

    @ManyToOne(() => User, (user) => user.userRoles)
    @JoinColumn({ name: 'uid' })
    user!: User;

    @ManyToOne(() => Role, (role) => role.userRoles)
    @JoinColumn({ name: 'role_id' })
    role!: Role;
}