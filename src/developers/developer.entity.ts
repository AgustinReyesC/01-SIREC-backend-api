import { Entity, PrimaryColumn, OneToOne, Column, JoinColumn } from 'typeorm'
import { User } from '../users/user.entity'

@Entity('developer')
export class Developer {
    @PrimaryColumn()
    uid!: number;

    @Column({ default: false })
    is_owner!: boolean;

    @OneToOne(() => User) 
    @JoinColumn({ name: 'uid' })
    user!: User;
}