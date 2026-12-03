import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';
import { ReportReason } from '../report.entity';

export enum ReportTargetInput {
  REVIEW = 'review',
  REVIEW_AUTHOR = 'review_author',
  EXPERT_PROFILE = 'expert_profile',
  DIAGNOSIS_CUSTOMER = 'diagnosis_customer',
}

export class CreateReportDto {
  @ApiProperty({
    description: '신고 대상 종류 — review_author는 리뷰 ID, diagnosis_customer는 진단요청 ID로 회원을 지정',
    enum: ReportTargetInput,
  })
  @IsEnum(ReportTargetInput)
  targetType: ReportTargetInput;

  @ApiProperty({ description: '대상 ID (reviewId / expertProfileId / diagnosisRequestId)', example: 1 })
  @IsInt()
  @IsPositive()
  targetId: number;

  @ApiProperty({ description: '신고 사유', enum: ReportReason })
  @IsEnum(ReportReason)
  reason: ReportReason;

  @ApiPropertyOptional({ description: '상세 내용', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  detail?: string;
}
