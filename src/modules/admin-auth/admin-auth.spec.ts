import { ExecutionContext, HttpException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { AdminGuard } from '../../common/guards/admin-guard';
import { AdminAccount } from './admin-account.entity';
import { AdminAuthService } from './admin-auth.service';

const PASSWORD = 'correct-horse-battery';

function setup(accountOverrides: Partial<AdminAccount> = {}) {
  const account = {
    id: 7,
    username: 'planner',
    passwordHash: bcrypt.hashSync(PASSWORD, 4),
    displayName: '기획자',
    isActive: true,
    lastLoginAt: null,
    ...accountOverrides,
  } as AdminAccount;
  const repo = {
    findOne: jest.fn(async ({ where }: { where: Partial<AdminAccount> }) =>
      where.username === account.username || where.id === account.id ? account : null,
    ),
    update: jest.fn(async () => undefined),
  };
  const config = { get: (key: string) => ({ JWT_ACCESS_SECRET: 'access-secret', ADMIN_API_KEY: 'the-key' })[key] };
  const service = new AdminAuthService(
    repo as unknown as Repository<AdminAccount>,
    new JwtService(),
    config as unknown as ConfigService,
  );
  return { service, account, repo, config };
}

describe('관리자 로그인', () => {
  it('로그인하면 토큰이 나오고 그 토큰으로 관리자를 확인한다', async () => {
    const { service } = setup();
    const { token, displayName } = await service.login(' Planner ', PASSWORD);
    expect(displayName).toBe('기획자');
    await expect(service.verifyToken(token)).resolves.toMatchObject({ id: 7, username: 'planner' });
  });

  it('비밀번호가 틀리거나 없는 아이디는 같은 메시지로 거부한다', async () => {
    const { service } = setup();
    const wrong = await service.login('planner', 'wrong').catch((e: Error) => e);
    const unknown = await service.login('nobody', PASSWORD).catch((e: Error) => e);
    expect(wrong).toBeInstanceOf(UnauthorizedException);
    expect(unknown).toBeInstanceOf(UnauthorizedException);
    expect((wrong as Error).message).toBe((unknown as Error).message);
  });

  it('5번 틀리면 올바른 비밀번호도 잠근다', async () => {
    const { service } = setup();
    for (let i = 0; i < 5; i += 1) await service.login('planner', 'wrong').catch(() => undefined);
    const error = await service.login('planner', PASSWORD).catch((e: HttpException) => e);
    expect((error as HttpException).getStatus()).toBe(429);
  });

  it('비활성 계정은 로그인할 수 없고 이미 받은 토큰도 쓸 수 없다', async () => {
    const { service, account } = setup();
    const { token } = await service.login('planner', PASSWORD);
    account.isActive = false;
    await expect(service.login('planner', PASSWORD)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.verifyToken(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('다른 키·대상으로 만든 토큰은 받아들이지 않는다', async () => {
    const { service } = setup();
    const jwt = new JwtService();
    const memberToken = await jwt.signAsync({ sub: '7' }, { secret: 'access-secret', expiresIn: 60 });
    const wrongAudience = await jwt.signAsync(
      { sub: '7' },
      { secret: 'access-secret', audience: 'admin', expiresIn: 60 },
    );
    await expect(service.verifyToken(memberToken)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.verifyToken(wrongAudience)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.verifyToken('garbage')).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('AdminGuard', () => {
  const contextOf = (headers: Record<string, string>) => {
    const request: { headers: Record<string, string>; admin?: unknown } = { headers };
    return { request, context: { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext };
  };

  it('로그인 토큰이나 관리자 키 중 하나가 맞으면 통과하고 처리자를 구분한다', async () => {
    const { service, config } = setup();
    const guard = new AdminGuard(config as unknown as ConfigService, service);
    const { token } = await service.login('planner', PASSWORD);

    const byToken = contextOf({ authorization: `Bearer ${token}` });
    await expect(guard.canActivate(byToken.context)).resolves.toBe(true);
    expect(byToken.request.admin).toMatchObject({ id: 7 });

    const byKey = contextOf({ 'x-admin-key': 'the-key' });
    await expect(guard.canActivate(byKey.context)).resolves.toBe(true);
    expect(byKey.request.admin).toBeNull();
  });

  it('아무것도 없거나 틀리면 401', async () => {
    const { service, config } = setup();
    const guard = new AdminGuard(config as unknown as ConfigService, service);
    await expect(guard.canActivate(contextOf({}).context)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(guard.canActivate(contextOf({ 'x-admin-key': 'nope' }).context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(guard.canActivate(contextOf({ authorization: 'Bearer bad' }).context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
