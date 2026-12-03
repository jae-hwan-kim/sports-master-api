import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

const APPLE_BASE_URL = 'https://appleid.apple.com';

/**
 * 탈퇴 시 Sign in with Apple 연결 해제. Apple 키가 설정되지 않았거나 호출이 실패해도 탈퇴는 계속 진행한다.
 */
@Injectable()
export class AppleTokenRevokerService {
  private readonly logger = new Logger(AppleTokenRevokerService.name);

  constructor(private readonly config: ConfigService) {}

  async revoke(authorizationCode: string): Promise<boolean> {
    const clientId = this.config.get<string>('APPLE_CLIENT_ID');
    const teamId = this.config.get<string>('APPLE_TEAM_ID');
    const keyId = this.config.get<string>('APPLE_KEY_ID');
    const privateKey = this.config.get<string>('APPLE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
    if (!clientId || !teamId || !keyId || !privateKey) {
      this.logger.warn('Apple 키 환경변수가 없어 Apple 연결 해제를 건너뜁니다.');
      return false;
    }

    try {
      const clientSecret = jwt.sign({}, privateKey, {
        algorithm: 'ES256',
        keyid: keyId,
        issuer: teamId,
        subject: clientId,
        audience: APPLE_BASE_URL,
        expiresIn: 300,
      });
      const credentials = { client_id: clientId, client_secret: clientSecret };

      const tokenRes = await this.post('/auth/token', {
        ...credentials,
        grant_type: 'authorization_code',
        code: authorizationCode,
      });
      const { refresh_token: refreshToken } = (await tokenRes.json()) as { refresh_token?: string };
      if (!refreshToken) throw new Error('refresh_token 없음');

      await this.post('/auth/revoke', { ...credentials, token: refreshToken, token_type_hint: 'refresh_token' });
      return true;
    } catch (error) {
      this.logger.error(`Apple 연결 해제 실패: ${(error as Error).message}`);
      return false;
    }
  }

  private async post(path: string, body: Record<string, string>): Promise<Response> {
    const res = await fetch(`${APPLE_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`${path} ${res.status}`);
    return res;
  }
}
