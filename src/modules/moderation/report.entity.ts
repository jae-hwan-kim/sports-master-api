import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

export enum ReportTargetType {
  REVIEW = 'review',
  EXPERT_PROFILE = 'expert_profile',
  USER = 'user',
}

export enum ReportReason {
  ABUSE = 'abuse',
  OBSCENE = 'obscene',
  FALSE_INFO = 'false_info',
  SPAM = 'spam',
  OTHER = 'other',
}

export enum ReportAction {
  HIDE_CONTENT = 'hide_content',
  CLEAR_NICKNAME = 'clear_nickname',
  SUSPEND_USER = 'suspend_user',
}

export enum ReportStatus {
  PENDING = 'pending',
  RESOLVED = 'resolved',
  REJECTED = 'rejected',
}

// 콘텐츠·회원 신고. 신고한 사람에게는 대상이 즉시 숨겨진다. 대상이 삭제돼도 기록이 남도록 FK는 두지 않음
@Entity('reports')
@Unique(['reporterId', 'targetType', 'targetId'])
export class Report {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  reporterId: number;

  @Column({ type: 'varchar', length: 20 })
  targetType: ReportTargetType;

  // targetType에 따라 reviewId / expertProfileId / userId
  @Column()
  targetId: number;

  @Column()
  targetUserId: number;

  @Column({ type: 'varchar', length: 20 })
  reason: ReportReason;

  @Column({ type: 'varchar', length: 200, nullable: true })
  detail: string | null;

  @Column({ type: 'varchar', length: 20, default: ReportStatus.PENDING })
  status: ReportStatus;

  // 관리자가 처리할 때 취한 조치
  @Column({ type: 'varchar', length: 30, nullable: true })
  action: ReportAction | null;

  @Column({ type: 'timestamp', nullable: true })
  processedAt: Date | null;

  // 처리한 관리자 — 관리 화면 로그인으로 처리했을 때만 기록(X-Admin-Key 처리는 null)
  @Column({ type: 'int', nullable: true })
  processedByAdminId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
