import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

// 관리 화면 로그인 계정 — 서비스 회원(users)과 완전히 별개
@Entity('admin_accounts')
export class AdminAccount {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  username: string;

  @Column()
  passwordHash: string;

  @Column()
  displayName: string;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
