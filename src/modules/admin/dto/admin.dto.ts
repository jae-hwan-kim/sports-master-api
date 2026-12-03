import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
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
