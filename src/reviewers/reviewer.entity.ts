import { Entity, PrimaryColumn, Column, OneToOne, JoinColumn, OneToMany } from 'typeorm'
import { User } from '../users/user.entity'
import { ReviewerArea } from './reviewer-area.entity'

@Entity('reviewer')
export class Reviewer {
    @PrimaryColumn()
    uid!: number;

    @Column({ name: 'CURP' })
    curp!: string;

    @Column()
    review_count!: number;

    @Column()
    max_reviews!: number;

    @OneToOne(() => User)
    @JoinColumn({ name: 'uid' })
    user!: User;

    @OneToMany(() => ReviewerArea, (reviewerArea) => reviewerArea.reviewer)
    reviewerAreas!: ReviewerArea[];
}