import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class WithdrawDto {
  @ApiPropertyOptional({ description: '비밀번호 (소셜 로그인 사용자는 불필요)', example: 'P@ssw0rd!' })
  @IsString()
  @IsOptional()
  password?: string;

  @ApiPropertyOptional({ description: '애플 로그인 사용자의 authorizationCode — 애플 연결 해제에 사용' })
  @IsString()
  @IsOptional()
  appleAuthorizationCode?: string;
}
