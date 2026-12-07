import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { requireEnv } from '../config/require-env';
import { AdminAuthService } from '../../modules/admin-auth/admin-auth.service';
import { AdminRequest } from '../../modules/admin-auth/admin-request';

function sameKey(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * 관리자 인증 — 관리 화면의 로그인 토큰(Authorization: Bearer) 또는 기존 X-Admin-Key.
 * 키는 Swagger·스크립트용으로 남겨 두었다. 키로 들어온 요청은 req.admin이 null이라 처리자가 기록되지 않는다.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    private readonly adminAuth: AdminAuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();

    const bearer = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (bearer) {
      request.admin = await this.adminAuth.verifyToken(bearer);
      return true;
    }

    const providedKey = request.headers['x-admin-key'];
    if (typeof providedKey === 'string' && sameKey(providedKey, requireEnv(this.config, 'ADMIN_API_KEY'))) {
      request.admin = null;
      return true;
    }
    throw new UnauthorizedException('관리자 권한이 필요합니다.');
  }
}
