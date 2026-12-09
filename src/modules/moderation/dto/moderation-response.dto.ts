import { ApiProperty } from '@nestjs/swagger';
import { ReportStatus } from '../report.entity';

export class ReportResponseDto {
  @ApiProperty({ description: '신고 ID', example: 1 })
  id: number;

  @ApiProperty({ description: '처리 상태', enum: ReportStatus })
  status: ReportStatus;
}

export class BlockResponseDto {
  @ApiProperty({ description: '차단 ID', example: 1 })
  id: number;

  @ApiProperty({ description: '차단한 사용자의 표시 이름', example: '김운동' })
  name: string;

  @ApiProperty({ description: '차단 시각' })
  createdAt: Date;
}
