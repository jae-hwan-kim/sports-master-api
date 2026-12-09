import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { AccountAnonymizerService } from '../users/account-anonymizer.service';
import { AuthProvider, User, UserMode } from '../users/user.entity';
import { AppleTokenRevokerService } from './apple-token-revoker.service';
import { AuthService } from './auth.service';
import { RefreshToken } from './refresh-token.entity';

// jwks-rsa가 끌어오는 jose는 ESM 전용이라 jest에서 읽지 못함 — 이 테스트는 Apple 토큰 검증을 다루지 않음
jest.mock('jwks-rsa', () => ({ JwksClient: class {} }));

describe('AuthService 소셜 로그인과 탈퇴 계정', () => {
  const social = { provider: AuthProvider.GOOGLE, socialId: 'g-1', email: null, name: '새이름' };

  function setup(found: Partial<User> | null) {
    const users = {
      findOne: jest.fn().mockResolvedValueOnce(found).mockResolvedValue(null),
      create: jest.fn((v: Partial<User>) => v),
      save: jest.fn(async (v: Partial<User>) => ({ ...v, id: 99, currentMode: UserMode.CUSTOMER })),
      restore: jest.fn(),
      update: jest.fn(),
    };
    const tokens = { create: jest.fn(v => v), save: jest.fn() };
    const anonymizer = { anonymize: jest.fn() };
    const config = { get: jest.fn((key: string) => (key.endsWith('_SECRET') ? 'secret' : undefined)) };
    const service = new AuthService(
      users as unknown as Repository<User>,
      tokens as unknown as Repository<RefreshToken>,
      { signAsync: jest.fn().mockResolvedValue('token') } as unknown as JwtService,
      config as unknown as ConfigService,
      anonymizer as unknown as AccountAnonymizerService,
      {} as AppleTokenRevokerService,
    );
    return { service, users, anonymizer };
  }

  it('socialId가 남은 탈퇴 계정은 복구하지 않고 익명화한 뒤 새 계정을 만든다', async () => {
    const { service, users, anonymizer } = setup({ id: 1, deletedAt: new Date() });

    const result = await service['findOrCreateSocialUser'](social);

    expect(anonymizer.anonymize).toHaveBeenCalledWith(1);
    expect(users.restore).not.toHaveBeenCalled();
    expect(result.isNewUser).toBe(true);
    expect(result.user.id).toBe(99);
  });

  it('Apple 키가 없으면 외부 호출 없이 연결 해제를 건너뛴다', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const revoker = new AppleTokenRevokerService({ get: () => undefined } as unknown as ConfigService);

    await expect(revoker.revoke('code')).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
