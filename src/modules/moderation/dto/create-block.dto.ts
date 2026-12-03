import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsPositive } from 'class-validator';

export enum BlockTargetInput {
  REVIEW_AUTHOR = 'review_author',
  EXPERT_PROFILE = 'expert_profile',
  DIAGNOSIS_CUSTOMER = 'diagnosis_customer',
}

export class CreateBlockDto {
  @ApiProperty({
    description: '차단 대상 종류 — review_author는 리뷰 ID, diagnosis_customer는 진단요청 ID로 회원을 지정',
    enum: BlockTargetInput,
  })
  @IsEnum(BlockTargetInput)
  targetType: BlockTargetInput;

  @ApiProperty({ description: '대상 ID (reviewId / expertProfileId / diagnosisRequestId)', example: 1 })
  @IsInt()
  @IsPositive()
  targetId: number;
}
