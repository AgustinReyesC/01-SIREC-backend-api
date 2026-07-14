import { Entity, PrimaryColumn, Column, OneToOne, JoinColumn } from 'typeorm'
import { User } from '../users/user.entity'

@Entity('author')
export class Author {
    @PrimaryColumn()
    uid!: number;

    @Column({ type: 'varchar', name: 'ORCID', nullable: true })
    orcid!: string | null;

    @Column()
    address_street!: string;

    @Column()
    address_number!: string;

    @Column()
    address_col!: string;

    @Column()
    address_city!: string;

    @Column()
    address_state!: string;

    @Column()
    address_country!: string;

    @OneToOne(() => User)
    @JoinColumn({ name: 'uid' })
    user!: User;

}