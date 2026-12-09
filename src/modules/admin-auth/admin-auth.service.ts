import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { Repository } from 'typeorm';
import { requireEnv } from '../../common/config/require-env';
import { AdminAccount } from './admin-account.entity';
import { AdminIdentity } from './admin-request';

export const ADMIN_TOKEN_AUDIENCE = 'admin';
const TOKEN_EXPIRES_IN_SECONDS = 8 * 60 * 60;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const FAILURE_MESSAGE = '아이디 또는 비밀번호가 올바르지 않습니다.';
// 존재하지 않는 아이디도 같은 시간이 걸리도록 비교할 때 쓰는 값
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

interface Failure {
  count: number;
  resetAt: number;
}

@Injectable()
export class AdminAuthService {
  // 서버 한 대 기준 메모리 제한 — 재시작하면 초기화된다
  private readonly failures = new Map<string, Failure>();

  constructor(
    @InjectRepository(AdminAccount) private readonly accounts: Repository<AdminAccount>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(username: string, password: string): Promise<{ token: string; displayName: string }> {
    const key = username.trim().toLowerCase();
    this.assertNotLocked(key);

    const account = await this.accounts.findOne({ where: { username: key } });
    const matched = await bcrypt.compare(password, account?.passwordHash ?? DUMMY_HASH);
    if (!account || !account.isActive || !matched) {
      this.recordFailure(key);
      throw new UnauthorizedException(FAILURE_MESSAGE);
    }

    this.failures.delete(key);
    await this.accounts.update(account.id, { lastLoginAt: new Date() });
    const token = await this.jwt.signAsync(
      { username: account.username },
      {
        secret: this.secret(),
        subject: String(account.id),
        audience: ADMIN_TOKEN_AUDIENCE,
        expiresIn: TOKEN_EXPIRES_IN_SECONDS,
      },
    );
    return { token, displayName: account.displayName };
  }

  /** 유효한 토큰이고 계정이 아직 활성일 때만 관리자 정보를 돌려준다 */
  async verifyToken(token: string): Promise<AdminIdentity> {
    let id: number;
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token, {
        secret: this.secret(),
        audience: ADMIN_TOKEN_AUDIENCE,
      });
      id = Number(payload.sub);
    } catch {
      throw new UnauthorizedException('로그인이 필요합니다.');
    }
    const account = Number.isInteger(id) ? await this.accounts.findOne({ where: { id } }) : null;
    if (!account?.isActive) throw new UnauthorizedException('로그인이 필요합니다.');
    return { id: account.id, username: account.username, displayName: account.displayName };
  }

  // 서비스 회원 토큰과 서명 키가 달라 서로 통용되지 않는다
  private secret(): string {
    return createHash('sha256')
      .update(`${requireEnv(this.config, 'JWT_ACCESS_SECRET')}:admin`)
      .digest('hex');
  }

  private assertNotLocked(key: string): void {
    const failure = this.failures.get(key);
    if (!failure) return;
    if (failure.resetAt <= Date.now()) {
      this.failures.delete(key);
      return;
    }
    if (failure.count >= MAX_FAILURES) {
      throw new HttpException(
        '로그인 시도가 너무 많습니다. 15분 뒤에 다시 시도해주세요.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private recordFailure(key: string): void {
    const now = Date.now();
    if (this.failures.size > 1000) {
      for (const [k, f] of this.failures) if (f.resetAt <= now) this.failures.delete(k);
    }
    const current = this.failures.get(key);
    this.failures.set(key, { count: (current?.count ?? 0) + 1, resetAt: now + LOCK_MS });
  }
}
