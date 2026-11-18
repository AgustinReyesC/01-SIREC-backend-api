import { Entity, PrimaryColumn, Column, OneToOne, JoinColumn } from 'typeorm'
import { User } from '../users/user.entity'

/** Tabla `author`: un usuario es autor si tiene fila aquí (CA-06). */
@Entity('author')
export class Author {
    @PrimaryColumn()
    uid!: number;

    @Column({ type: 'varchar', name: 'orcid', nullable: true })
    orcid!: string | null;

    @Column({ type: 'varchar', length: 50 })
    institution!: string;

    @Column({ type: 'varchar', nullable: true })
    address_street!: string | null;

    @Column({ type: 'varchar', nullable: true })
    address_number!: string | null;

    @Column({ type: 'varchar', nullable: true })
    address_col!: string | null;

    @Column({ type: 'varchar', nullable: true })
    address_city!: string | null;

    @Column({ type: 'varchar', nullable: true })
    address_state!: string | null;

    @Column({ type: 'varchar', nullable: true })
    address_country!: string | null;

    @OneToOne(() => User)
    @JoinColumn({ name: 'uid' })
    user!: User;

}
