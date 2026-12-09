import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { CertificationReviewStatus, CertificationType } from '../../certifications/certification.entity';
import { ReportAction, ReportReason, ReportStatus, ReportTargetType } from '../../moderation/report.entity';
import { DeleteRequestStatus } from '../../reviews/review-delete-request.entity';

export class ListReportsQueryDto {
  @ApiPropertyOptional({ enum: ReportStatus, default: ReportStatus.PENDING })
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;
}

export class ListDeleteRequestsQueryDto {
  @ApiPropertyOptional({ enum: DeleteRequestStatus, default: DeleteRequestStatus.PENDING })
  @IsOptional()
  @IsEnum(DeleteRequestStatus)
  status?: DeleteRequestStatus;
}

export class ResolveReportDto {
  @ApiProperty({
    description: '취할 조치 — clear_nickname은 회원 신고에만, hide_content는 콘텐츠 신고에만',
    enum: ReportAction,
  })
  @IsEnum(ReportAction)
  action: ReportAction;
}

export class AdminReportDto {
  @ApiProperty() id: number;
  @ApiProperty({ enum: ReportTargetType }) targetType: ReportTargetType;
  @ApiProperty({ enum: ReportReason }) reason: ReportReason;
  @ApiPropertyOptional() detail: string | null;
  @ApiProperty({ enum: ReportStatus }) status: ReportStatus;
  @ApiPropertyOptional({ enum: ReportAction }) action: ReportAction | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ description: '신고 대상 회원의 표시 이름' }) targetUserName: string;
  @ApiProperty({ description: '신고 대상 내용' }) content: string;
}

export class AdminDeleteRequestDto {
  @ApiProperty() id: string;
  @ApiProperty() reviewId: number;
  @ApiProperty({ enum: DeleteRequestStatus }) status: DeleteRequestStatus;
  @ApiProperty() requestedAt: Date;
  @ApiProperty() requesterName: string;
  @ApiProperty() rating: number;
  @ApiProperty() content: string;
}

export class FindUsersQueryDto {
  @ApiProperty({ description: '가입 이메일 (정확히 일치)' })
  @IsString()
  @IsNotEmpty()
  email: string;
}

export class AdminUserDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty() provider: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() createdAt: Date;
}

export class ListCertificationsQueryDto {
  @ApiPropertyOptional({ enum: CertificationReviewStatus, default: CertificationReviewStatus.PENDING })
  @IsOptional()
  @IsEnum(CertificationReviewStatus)
  status?: CertificationReviewStatus;
}

export class RejectCertificationDto {
  @ApiPropertyOptional({ description: '반려 사유', example: '이미지가 불명확합니다.' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class AdminCertificationDto {
  @ApiProperty() id: number;
  @ApiProperty({ description: '명인 표시 이름' }) expertName: string;
  @ApiProperty({ enum: CertificationType }) type: CertificationType;
  @ApiProperty({ enum: CertificationReviewStatus }) status: CertificationReviewStatus;
  @ApiProperty({ description: '제출한 파일 주소' }) fileUrl: string;
  @ApiPropertyOptional({ description: '반려 사유' }) rejectReason: string | null;
  @ApiProperty() createdAt: Date;
}

export class AdminSummaryDto {
  @ApiProperty({ description: '대기 중인 신고 수' }) reports: number;
  @ApiProperty({ description: '대기 중인 리뷰 삭제 요청 수' }) deleteRequests: number;
  @ApiProperty({ description: '검수 대기 중인 자격증 수' }) certifications: number;
}
