import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm'
import { Exclude } from 'class-transformer'
import { UserRole } from './user-role.entity'

@Entity('users')
export class User {
    @PrimaryGeneratedColumn()
    uid!: number;

    @Column({ unique: true })
    mail!: string;

    @Column()
    name!: string;

    @Column()
    last_name!: string;

    @Column({ type: 'varchar', length: 30, nullable: true})
    second_last_name?: string | null;

    @Exclude()
    @Column()
    password_hash!: string;

    @Column({ default: true })
    is_active?: boolean;

    @Column()
    created_at!: Date;

    @Column()
    updated_at!: Date;

    @OneToMany(() => UserRole, (userRole) => userRole.user)
    userRoles?: UserRole[];
}