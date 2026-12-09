import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ChatRoom } from '../chat-rooms/chat-room.entity';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { User } from '../users/user.entity';
import { ReviewDeleteRequest } from './review-delete-request.entity';

@Entity('reviews')
export class Review {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, nullable: true })
  chatRoomId: number | null;

  @Column()
  expertProfileId: number;

  @Column()
  customerId: number;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @Column({ type: 'jsonb', default: [] })
  imageUrls: string[];

  @Column({ unique: true, nullable: true })
  kakaoReviewToken: string | null;

  // 값이 있으면 앱에 노출하지 않고 평점에서도 제외 (탈퇴·관리자 조치)
  @Column({ type: 'timestamp', nullable: true })
  hiddenAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToOne(() => ChatRoom, cr => cr.review)
  @JoinColumn({ name: 'chatRoomId' })
  chatRoom: ChatRoom | null;

  @ManyToOne(() => ExpertProfile, ep => ep.reviews)
  @JoinColumn({ name: 'expertProfileId' })
  expertProfile: ExpertProfile;

  @ManyToOne(() => User, u => u.reviews)
  @JoinColumn({ name: 'customerId' })
  customer: User;

  @OneToMany(() => ReviewDeleteRequest, dr => dr.review)
  deleteRequests: ReviewDeleteRequest[];
}
