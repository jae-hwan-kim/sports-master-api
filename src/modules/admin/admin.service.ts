import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Not } from 'typeorm';
import { RefreshToken } from '../auth/refresh-token.entity';
import { Certification, CertificationReviewStatus } from '../certifications/certification.entity';
import { CertificationsService } from '../certifications/certifications.service';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { Report, ReportAction, ReportStatus, ReportTargetType } from '../moderation/report.entity';
import { refreshExpertStats } from '../reviews/refresh-expert-stats';
import { DeleteRequestStatus, ReviewDeleteRequest } from '../reviews/review-delete-request.entity';
import { Review } from '../reviews/review.entity';
import { AccountAnonymizerService } from '../users/account-anonymizer.service';
import { userDisplayName } from '../users/user-display-name';
import { User } from '../users/user.entity';
import { CertificationStatus } from '../certifications/dto/update-certification-status.dto';
import {
  AdminCertificationDto,
  AdminDeleteRequestDto,
  AdminReportDto,
  AdminSummaryDto,
  AdminUserDto,
} from './dto/admin.dto';

const LIST_LIMIT = 100;

const ALLOWED_ACTIONS: Record<ReportTargetType, ReportAction[]> = {
  [ReportTargetType.REVIEW]: [ReportAction.HIDE_CONTENT, ReportAction.SUSPEND_USER],
  [ReportTargetType.EXPERT_PROFILE]: [ReportAction.HIDE_CONTENT, ReportAction.SUSPEND_USER],
  [ReportTargetType.USER]: [ReportAction.CLEAR_NICKNAME, ReportAction.SUSPEND_USER],
};

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly anonymizer: AccountAnonymizerService,
    private readonly certifications: CertificationsService,
  ) {}

  async summary(): Promise<AdminSummaryDto> {
    const manager = this.dataSource.manager;
    const [reports, deleteRequests, certifications] = await Promise.all([
      manager.count(Report, { where: { status: ReportStatus.PENDING } }),
      manager.count(ReviewDeleteRequest, { where: { status: DeleteRequestStatus.PENDING } }),
      manager.count(Certification, { where: { status: CertificationReviewStatus.PENDING, fileUrl: Not('') } }),
    ]);
    return { reports, deleteRequests, certifications };
  }

  async listCertifications(status = CertificationReviewStatus.PENDING): Promise<AdminCertificationDto[]> {
    const items = await this.dataSource.manager.find(Certification, {
      // 탈퇴로 파일을 지운 항목(fileUrl이 빈 값)은 제외
      where: { status, fileUrl: Not('') },
      relations: { expertProfile: { user: true } },
      order: { createdAt: 'ASC' },
      take: LIST_LIMIT,
    });
    return items.map(c => ({
      id: c.id,
      expertName: c.expertProfile?.displayName || userDisplayName(c.expertProfile?.user) || '이름 없음',
      type: c.type,
      status: c.status,
      fileUrl: c.fileUrl,
      rejectReason: c.adminComment,
      createdAt: c.createdAt,
    }));
  }

  async reviewCertification(
    id: number,
    approve: boolean,
    reason: string | undefined,
    adminId: number | null,
  ): Promise<{ message: string }> {
    await this.certifications.updateStatus(
      id,
      {
        status: approve ? CertificationStatus.APPROVED : CertificationStatus.REJECTED,
        rejectReason: reason?.trim() || undefined,
      },
      adminId,
    );
    return { message: approve ? '승인했습니다.' : '반려했습니다.' };
  }

  // 앱 없이 들어온 계정 삭제 요청 처리용
  async findUsers(email: string): Promise<AdminUserDto[]> {
    const users = await this.dataSource.manager.find(User, { where: { email: email.trim() } });
    return users.map(u => ({
      id: u.id,
      name: userDisplayName(u) || u.personalCode,
      email: u.email ?? '',
      provider: u.authProvider,
      isActive: u.isActive,
      createdAt: u.createdAt,
    }));
  }

  async deleteUser(id: number, adminId: number | null): Promise<{ message: string }> {
    const user = await this.dataSource.manager.findOne(User, { where: { id } });
    if (!user) throw new NotFoundException('계정을 찾을 수 없습니다.');
    await this.anonymizer.anonymize(id);
    this.logger.log(`관리자 계정 삭제 user=${id} admin=${adminId ?? 'key'}`);
    return { message: '계정을 삭제했습니다.' };
  }

  async listReports(status = ReportStatus.PENDING): Promise<AdminReportDto[]> {
    const manager = this.dataSource.manager;
    const reports = await manager.find(Report, { where: { status }, order: { createdAt: 'ASC' }, take: LIST_LIMIT });
    return Promise.all(reports.map(report => this.toReportDto(manager, report)));
  }

  async resolveReport(id: number, action: ReportAction, adminId: number | null): Promise<{ message: string }> {
    await this.dataSource.transaction(async manager => {
      const report = await this.findReport(manager, id, ReportStatus.PENDING);
      if (!ALLOWED_ACTIONS[report.targetType].includes(action)) {
        throw new BadRequestException('이 신고 대상에는 할 수 없는 조치입니다.');
      }
      await this.apply(manager, report, action);
      // 같은 대상에 대한 대기 신고는 함께 처리
      await manager.update(
        Report,
        { targetType: report.targetType, targetId: report.targetId, status: ReportStatus.PENDING },
        { status: ReportStatus.RESOLVED, action, processedAt: new Date(), processedByAdminId: adminId },
      );
    });
    return { message: '조치했습니다.' };
  }

  async rejectReport(id: number, adminId: number | null): Promise<{ message: string }> {
    const result = await this.dataSource.manager.update(
      Report,
      { id, status: ReportStatus.PENDING },
      { status: ReportStatus.REJECTED, processedAt: new Date(), processedByAdminId: adminId },
    );
    if (!result.affected) throw new NotFoundException('처리할 신고가 없습니다.');
    return { message: '기각했습니다.' };
  }

  // 잘못한 조치 되돌리기 — 숨김과 이용 정지만 가능(지운 닉네임은 복구할 수 없음)
  async revertReport(id: number, adminId: number | null): Promise<{ message: string }> {
    await this.dataSource.transaction(async manager => {
      const report = await this.findReport(manager, id, ReportStatus.RESOLVED);
      if (report.action === ReportAction.SUSPEND_USER) {
        // 탈퇴한 계정은 조회되지 않으므로 다시 활성화되지 않는다
        const user = await manager.findOne(User, { where: { id: report.targetUserId } });
        if (!user) throw new BadRequestException('탈퇴한 계정은 되돌릴 수 없습니다.');
        await manager.update(User, user.id, { isActive: true });
      } else if (report.action === ReportAction.HIDE_CONTENT) {
        await this.unhide(manager, report);
      } else {
        throw new BadRequestException('되돌릴 수 없는 조치입니다.');
      }
      await manager.update(
        Report,
        {
          targetType: report.targetType,
          targetId: report.targetId,
          status: ReportStatus.RESOLVED,
          action: report.action!,
        },
        { status: ReportStatus.REJECTED, action: null, processedAt: new Date(), processedByAdminId: adminId },
      );
    });
    return { message: '되돌렸습니다.' };
  }

  async listDeleteRequests(status = DeleteRequestStatus.PENDING): Promise<AdminDeleteRequestDto[]> {
    const requests = await this.dataSource.manager.find(ReviewDeleteRequest, {
      where: { status },
      relations: { review: true, requestedBy: true },
      order: { requestedAt: 'ASC' },
      take: LIST_LIMIT,
    });
    return requests.map(r => ({
      id: r.id,
      reviewId: r.reviewId,
      status: r.status,
      requestedAt: r.requestedAt,
      requesterName: userDisplayName(r.requestedBy) || '탈퇴한 계정',
      rating: r.review.rating,
      content: r.review.comment ?? '',
    }));
  }

  async processDeleteRequest(id: string, approve: boolean, adminId: number | null): Promise<{ message: string }> {
    await this.dataSource.transaction(async manager => {
      const request = await manager.findOne(ReviewDeleteRequest, {
        where: { id, status: DeleteRequestStatus.PENDING },
      });
      if (!request) throw new NotFoundException('처리할 삭제 요청이 없습니다.');
      const processed = {
        status: approve ? DeleteRequestStatus.APPROVED : DeleteRequestStatus.REJECTED,
        processedAt: new Date(),
        processedByAdminId: adminId,
      };
      if (!approve) {
        await manager.update(ReviewDeleteRequest, id, processed);
        return;
      }
      await this.hideReview(manager, request.reviewId);
      await manager.update(
        ReviewDeleteRequest,
        { reviewId: request.reviewId, status: DeleteRequestStatus.PENDING },
        processed,
      );
    });
    return { message: approve ? '리뷰를 숨겼습니다.' : '삭제 요청을 거절했습니다.' };
  }

  private async findReport(manager: EntityManager, id: number, status: ReportStatus): Promise<Report> {
    // 동시에 두 번 처리되지 않도록 행 잠금
    const report = await manager.findOne(Report, { where: { id, status }, lock: { mode: 'pessimistic_write' } });
    if (!report) throw new NotFoundException('처리할 신고가 없습니다.');
    return report;
  }

  private async apply(manager: EntityManager, report: Report, action: ReportAction): Promise<void> {
    if (action === ReportAction.SUSPEND_USER) {
      await manager.update(User, report.targetUserId, { isActive: false });
      await manager.delete(RefreshToken, { userId: report.targetUserId });
    } else if (action === ReportAction.CLEAR_NICKNAME) {
      await manager.update(User, report.targetUserId, { nickname: null, name: null });
    } else if (report.targetType === ReportTargetType.REVIEW) {
      await this.hideReview(manager, report.targetId);
    } else {
      await manager.update(ExpertProfile, report.targetId, { hiddenAt: new Date() });
    }
  }

  private async hideReview(manager: EntityManager, reviewId: number): Promise<void> {
    const review = await manager.findOne(Review, { where: { id: reviewId } });
    if (!review) return; // 작성자가 이미 삭제한 리뷰
    await manager.update(Review, { id: reviewId, hiddenAt: IsNull() }, { hiddenAt: new Date() });
    await refreshExpertStats(manager, review.expertProfileId);
  }

  private async unhide(manager: EntityManager, report: Report): Promise<void> {
    if (report.targetType === ReportTargetType.EXPERT_PROFILE) {
      await manager.update(ExpertProfile, report.targetId, { hiddenAt: null });
      return;
    }
    const review = await manager.findOne(Review, {
      where: { id: report.targetId },
      relations: { customer: true, expertProfile: { user: true } },
    });
    // 탈퇴로 숨겨진 리뷰는 다시 보이게 하지 않는다
    if (!review?.customer || !review.expertProfile?.user) {
      throw new BadRequestException('삭제되었거나 탈퇴와 관련된 리뷰는 되돌릴 수 없습니다.');
    }
    await manager.update(Review, review.id, { hiddenAt: null });
    await refreshExpertStats(manager, review.expertProfileId);
  }

  private async toReportDto(manager: EntityManager, report: Report): Promise<AdminReportDto> {
    const user = await manager.findOne(User, { where: { id: report.targetUserId } });
    return {
      id: report.id,
      targetType: report.targetType,
      reason: report.reason,
      detail: report.detail,
      status: report.status,
      action: report.action,
      createdAt: report.createdAt,
      targetUserName: user ? userDisplayName(user) || user.personalCode : '탈퇴한 계정',
      content: await this.describeTarget(manager, report, user),
    };
  }

  private async describeTarget(manager: EntityManager, report: Report, user: User | null): Promise<string> {
    if (report.targetType === ReportTargetType.REVIEW) {
      const review = await manager.findOne(Review, { where: { id: report.targetId } });
      return review ? `★${review.rating} ${review.comment ?? ''}` : '삭제된 리뷰';
    }
    if (report.targetType === ReportTargetType.EXPERT_PROFILE) {
      const e = await manager.findOne(ExpertProfile, { where: { id: report.targetId } });
      if (!e) return '삭제된 프로필';
      return [
        e.displayName,
        e.centerName,
        e.representativeService,
        e.introduction,
        e.careerText,
        ...(e.keywordTags ?? []),
        e.kakaoOpenChatUrl,
        e.centerInfoUrl,
        e.profileImageUrl,
        ...(e.portfolioImageUrls ?? []),
        e.educationPdfUrl,
      ]
        .filter(Boolean)
        .join('\n');
    }
    return user ? `닉네임: ${user.nickname ?? '-'} / 이름: ${user.name ?? '-'}` : '탈퇴한 계정';
  }
}
