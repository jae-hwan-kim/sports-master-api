import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AdminLoginDto {
  @ApiProperty({ description: '관리자 아이디' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  username: string;

  @ApiProperty({ description: '비밀번호' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password: string;
}

export class AdminLoginResponseDto {
  @ApiProperty({ description: '관리 API용 토큰 (Authorization: Bearer)' })
  token: string;

  @ApiProperty({ description: '표시 이름' })
  displayName: string;
}
