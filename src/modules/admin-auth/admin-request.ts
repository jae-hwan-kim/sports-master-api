import type { Request } from 'express';

export interface AdminIdentity {
  id: number;
  username: string;
  displayName: string;
}

/** AdminGuard를 통과한 요청 — 로그인 토큰이면 admin, 기존 X-Admin-Key면 null */
export interface AdminRequest extends Request {
  admin?: AdminIdentity | null;
}
