import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

// 차단 — blocker에게만 blocked의 프로필·리뷰·진단 요청이 숨겨진다
@Entity('user_blocks')
@Unique(['blockerId', 'blockedId'])
export class UserBlock {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  blockerId: number;

  @Column()
  blockedId: number;

  // 명인 프로필에서 차단했으면 차단 목록에 명인 표시명을 보여준다
  @Column({ default: false })
  blockedAsExpert: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
