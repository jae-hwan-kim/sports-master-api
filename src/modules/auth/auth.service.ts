import { randomBytes, createHash } from 'crypto';
import { BadRequestException, ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import * as jwt from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';
import { Repository } from 'typeorm';
import { requireEnv } from '../../common/config/require-env';
import { AuthProvider, User, UserMode } from '../users/user.entity';
import { RefreshToken } from './refresh-token.entity';
import { AppleLoginDto } from './dto/apple-login.dto';
import { AuthTokenResponseDto, AuthUserDto, OAuthTokenResponseDto } from './dto/auth-response.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { KakaoLoginDto } from './dto/kakao-login.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { WithdrawDto } from './dto/withdraw.dto';
import { ensureExpertProfile } from '../expert-profiles/ensure-expert-profile';
import { userDisplayName } from '../users/user-display-name';
import { AccountAnonymizerService } from '../users/account-anonymizer.service';
import { AppleTokenRevokerService } from './apple-token-revoker.service';
import { assertNoBannedWords } from '../moderation/banned-words';

const APPLE_JWKS_URI = 'https://appleid.apple.com/auth/keys';
const APPLE_ISSUER = 'https://appleid.apple.com';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly appleJwksClient = new JwksClient({ jwksUri: APPLE_JWKS_URI });

  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken) private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly anonymizer: AccountAnonymizerService,
    private readonly appleRevoker: AppleTokenRevokerService,
  ) {}

  async checkNickname(nickname: string): Promise<{ available: boolean }> {
    if (!nickname) return { available: false };
    const user = await this.userRepository.findOne({ where: { nickname } });
    return { available: !user };
  }

  async checkEmail(email: string): Promise<{ available: boolean }> {
    if (!email) return { available: false };
    // withDeleted: true로 soft-deleted 포함 조회 — 탈퇴 계정은 "사용 가능"으로 처리
    const user = await this.userRepository.findOne({ where: { email }, withDeleted: true });
    return { available: !user || !!user.deletedAt };
  }

  async register(dto: RegisterDto): Promise<AuthTokenResponseDto> {
    assertNoBannedWords(dto.nickname);
    const existing = await this.userRepository.findOne({ where: { email: dto.email }, withDeleted: true });
    if (existing) {
      if (!existing.deletedAt) throw new ConflictException('이미 가입된 이메일입니다.');
      // 예전 방식으로 탈퇴해 값이 남은 계정 — 익명화한 뒤 새 계정으로 가입
      await this.anonymizer.anonymize(existing.id);
    }

    const existingNickname = await this.userRepository.findOne({
      where: { nickname: dto.nickname },
      withDeleted: true,
    });
    if (existingNickname) {
      if (!existingNickname.deletedAt) throw new ConflictException('이미 사용중인 닉네임입니다.');
      await this.anonymizer.anonymize(existingNickname.id);
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const user = await this.userRepository.save(
      this.userRepository.create({
        email: dto.email,
        password: hashedPassword,
        nickname: dto.nickname,
        phoneNumber: dto.phone ?? null,
        authProvider: AuthProvider.LOCAL,
        currentMode: (dto.mode as unknown as UserMode) ?? UserMode.CUSTOMER,
        // register()는 앱에서 항상 SignUpRoleSelect에서 명시적으로 고른 mode와 함께 호출됨
        hasSelectedMode: true,
        termsAgreedAt: dto.agreedTerms ? new Date() : null,
        personalCode: await this.generatePersonalCode(),
      }),
    );
    if (user.currentMode === UserMode.EXPERT) {
      await ensureExpertProfile(this.userRepository.manager, user.id);
    }

    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthTokenResponseDto> {
    const user = await this.userRepository.findOne({ where: { email: dto.email } });
    if (!user || !user.password) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    return this.issueTokens(user);
  }

  async kakaoLogin(dto: KakaoLoginDto): Promise<OAuthTokenResponseDto> {
    const clientSecret = this.config.get<string>('KAKAO_CLIENT_SECRET');
    const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: this.config.get<string>('KAKAO_REST_API_KEY') ?? '',
        redirect_uri: dto.redirectUri,
        code: dto.code,
        // 콘솔에서 "카카오 로그인" 클라이언트 시크릿을 활성화한 경우에만 필수
        ...(clientSecret ? { client_secret: clientSecret } : {}),
      }),
    });
    if (!tokenRes.ok) {
      const errorBody = await tokenRes.text().catch(() => '');
      this.logger.warn(`카카오 토큰 교환 실패 (${tokenRes.status}): ${errorBody}`);
      throw new UnauthorizedException('카카오 인가코드 검증에 실패했습니다.');
    }
    const { access_token: kakaoAccessToken } = (await tokenRes.json()) as { access_token: string };

    const profileRes = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${kakaoAccessToken}` },
    });
    if (!profileRes.ok) {
      throw new UnauthorizedException('카카오 사용자 정보 조회에 실패했습니다.');
    }
    const profile = (await profileRes.json()) as {
      id: number;
      kakao_account?: { email?: string; profile?: { nickname?: string } };
      properties?: { nickname?: string };
    };

    return this.findOrCreateSocialUser({
      provider: AuthProvider.KAKAO,
      socialId: String(profile.id),
      email: profile.kakao_account?.email ?? null,
      name: profile.kakao_account?.profile?.nickname ?? profile.properties?.nickname ?? null,
    });
  }

  async appleLogin(dto: AppleLoginDto): Promise<OAuthTokenResponseDto> {
    const decoded = jwt.decode(dto.identityToken, { complete: true });
    if (!decoded || typeof decoded === 'string' || !decoded.header.kid) {
      throw new UnauthorizedException('유효하지 않은 애플 identityToken입니다.');
    }

    const appleClientId = this.config.get<string>('APPLE_CLIENT_ID');
    if (!appleClientId) {
      throw new UnauthorizedException('Apple 로그인이 설정되지 않았습니다.');
    }
    const signingKey = await this.appleJwksClient.getSigningKey(decoded.header.kid);
    const payload = jwt.verify(dto.identityToken, signingKey.getPublicKey(), {
      algorithms: ['RS256'],
      issuer: APPLE_ISSUER,
      audience: appleClientId,
    }) as jwt.JwtPayload;

    return this.findOrCreateSocialUser({
      provider: AuthProvider.APPLE,
      socialId: String(payload.sub),
      email: (payload.email as string | undefined) ?? null,
      // 애플은 이름을 토큰에 담지 않고 최초 로그인 시에만 클라이언트에 전달
      name: dto.fullName?.trim() || null,
    });
  }

  async googleLogin(dto: GoogleLoginDto): Promise<OAuthTokenResponseDto> {
    // idToken의 aud는 발급 경로별로 다르다 — iOS는 iOS 유형 클라이언트 ID, Android는
    // 네이티브 SDK가 쓰는 Web 유형 클라이언트 ID. 둘 다 유효한 audience로 허용해야 한다.
    // (Android 유형 클라이언트 ID는 aud로 등장하지 않으므로 여기 넣지 않는다.)
    const validAudiences = [
      this.config.get<string>('GOOGLE_CLIENT_ID'),
      this.config.get<string>('GOOGLE_WEB_CLIENT_ID'),
    ].filter((id): id is string => Boolean(id));
    const client = new OAuth2Client();
    const ticket = await client.verifyIdToken({ idToken: dto.idToken, audience: validAudiences }).catch(() => {
      throw new UnauthorizedException('유효하지 않은 구글 idToken입니다.');
    });
    const payload = ticket.getPayload();
    if (!payload?.sub) {
      throw new UnauthorizedException('구글 사용자 정보를 확인할 수 없습니다.');
    }

    return this.findOrCreateSocialUser({
      provider: AuthProvider.GOOGLE,
      socialId: payload.sub,
      email: payload.email ?? null,
      name: payload.name ?? null,
    });
  }

  async refresh(refreshToken: string): Promise<AuthTokenResponseDto> {
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.refreshTokenRepository.findOne({ where: { tokenHash } });
    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh Token이 만료되었거나 유효하지 않습니다.');
    }

    const user = await this.userRepository.findOne({ where: { id: stored.userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('유효하지 않은 사용자입니다.');
    }

    await this.refreshTokenRepository.delete({ id: stored.id });
    const tokens = await this.issueTokens(user);
    return { user: tokens.user, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  }

  async logout(userId: number): Promise<void> {
    await this.refreshTokenRepository.delete({ userId });
  }

  async withdraw(userId: number, dto: WithdrawDto): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('유효하지 않은 사용자입니다.');
    }

    if (user.authProvider === AuthProvider.LOCAL) {
      if (!dto.password || !user.password || !(await bcrypt.compare(dto.password, user.password))) {
        throw new BadRequestException('비밀번호가 올바르지 않습니다.');
      }
    }

    if (user.authProvider === AuthProvider.APPLE && dto.appleAuthorizationCode) {
      await this.appleRevoker.revoke(dto.appleAuthorizationCode);
    }
    await this.anonymizer.anonymize(userId);
  }

  private async findOrCreateSocialUser(params: {
    provider: AuthProvider;
    socialId: string;
    email: string | null;
    name: string | null;
  }): Promise<OAuthTokenResponseDto> {
    let user = await this.userRepository.findOne({
      where: { authProvider: params.provider, socialId: params.socialId },
      withDeleted: true,
    });
    let isNewUser = false;

    // 탈퇴한 계정은 복구하지 않는다. 예전 방식으로 탈퇴해 socialId가 남은 계정은 익명화하고 새로 가입
    if (user?.deletedAt) {
      await this.anonymizer.anonymize(user.id);
      user = null;
    }
    if (!user && params.email) {
      const existingByEmail = await this.userRepository.findOne({ where: { email: params.email } });
      if (existingByEmail) {
        throw new ConflictException('이미 다른 방식으로 가입된 이메일입니다. 기존 로그인 방식을 이용해주세요.');
      }
    }

    if (!user) {
      user = await this.userRepository.save(
        this.userRepository.create({
          email: params.email,
          authProvider: params.provider,
          socialId: params.socialId,
          name: params.name,
          currentMode: UserMode.CUSTOMER,
          personalCode: await this.generatePersonalCode(),
        }),
      );
      isNewUser = true;
    }

    // 기존 가입자도 이름이 비어 있으면 채움 (name 컬럼 추가 전 가입자)
    if (!user.name && params.name) {
      await this.userRepository.update(user.id, { name: params.name });
      user.name = params.name;
    }

    const tokens = await this.issueTokens(user);
    return { ...tokens, isNewUser };
  }

  private async issueTokens(user: User): Promise<AuthTokenResponseDto> {
    if (user.isActive === false) throw new UnauthorizedException('이용이 정지된 계정입니다.');
    const payload = { sub: user.id, currentMode: user.currentMode };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: requireEnv(this.config, 'JWT_ACCESS_SECRET'),
      expiresIn: (this.config.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '1h') as unknown as number,
    });
    const refreshTokenExpiresIn = this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '30d';
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: requireEnv(this.config, 'JWT_REFRESH_SECRET'),
      expiresIn: refreshTokenExpiresIn as unknown as number,
    });

    await this.refreshTokenRepository.save(
      this.refreshTokenRepository.create({
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: this.addDuration(new Date(), refreshTokenExpiresIn),
      }),
    );

    const authUser: AuthUserDto = {
      id: user.id,
      email: user.email ?? '',
      name: userDisplayName(user),
      personalCode: user.personalCode,
      currentMode: user.currentMode,
      socialProvider: user.authProvider,
      hasSelectedMode: user.hasSelectedMode,
      hasSubmittedCertification: user.hasSubmittedCertification,
      hasAgreedTerms: !!user.termsAgreedAt,
    };

    return { user: authUser, accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private addDuration(base: Date, duration: string): Date {
    const match = /^(\d+)([smhd])$/.exec(duration);
    if (!match) {
      return new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
    }
    const value = Number(match[1]);
    const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2] as 's' | 'm' | 'h' | 'd'];
    return new Date(base.getTime() + value * unitMs);
  }

  private async generatePersonalCode(): Promise<string> {
    let code: string;
    let exists: User | null;
    do {
      code = `USR-${randomBytes(3).toString('hex').toUpperCase()}`;
      exists = await this.userRepository.findOne({ where: { personalCode: code } });
    } while (exists);
    return code;
  }
}
