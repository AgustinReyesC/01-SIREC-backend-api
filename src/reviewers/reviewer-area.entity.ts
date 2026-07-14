import { Entity, PrimaryColumn, ManyToOne, JoinColumn } from 'typeorm'
import { Reviewer } from './reviewer.entity'
import { KnowledgeArea } from './knowledge-area.entity'

@Entity('reviewer_area')
export class ReviewerArea {
    @PrimaryColumn()
    uid!: number;

    @PrimaryColumn({ name: 'knowledge_id' })
    knowledgeId!: number;

    @ManyToOne(() => Reviewer, (reviewer) => reviewer.reviewerAreas)
    @JoinColumn({ name: 'uid' })
    reviewer!: Reviewer;

    @ManyToOne(() => KnowledgeArea, (area) => area.reviewerAreas)
    @JoinColumn({ name: 'knowledge_id' })
    knowledgeArea!: KnowledgeArea;
}