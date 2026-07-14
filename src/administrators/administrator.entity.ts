import { Entity, PrimaryColumn, OneToOne, JoinColumn } from 'typeorm'
import { User } from '../users/user.entity'

@Entity('administrator')
export class Administrator {
    @PrimaryColumn()
    uid!: number;

    @OneToOne(() => User) 
    @JoinColumn({ name: 'uid' })
    user!: User;
}