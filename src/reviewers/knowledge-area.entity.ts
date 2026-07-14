import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm'
import { ReviewerArea } from './reviewer-area.entity'

@Entity('knowledge_areas')
export class KnowledgeArea {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ unique: true })
    name!: string;

    @OneToMany(() => ReviewerArea, (reviewerArea) => reviewerArea.knowledgeArea)
    reviewerAreas!: ReviewerArea[];
}