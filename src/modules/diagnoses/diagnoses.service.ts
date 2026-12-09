import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { CustomerProfile } from '../customer-profiles/customer-profile.entity';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { Review } from '../reviews/review.entity';
import { ReviewLinkVisit } from '../reviews/review-link-visit.entity';
import { User } from '../users/user.entity';
import { CreateDiagnosisRequestDto } from './dto/create-diagnosis-request.dto';
import {
  DiagnosisSentItemDto,
  DiagnosisRequestResponseDto,
  DiagnosisIncomingItemDto,
} from './dto/diagnosis-response.dto';
import { DiagnosisGender, DiagnosisRequest, DiagnosisStatus } from './diagnosis-request.entity';
import { ensureExpertProfile, expertDisplayName } from '../expert-profiles/ensure-expert-profile';
import { userDisplayName } from '../users/user-display-name';
import { isExpertAvailable, isExpertVisible } from '../moderation/visibility';
import { VisibilityService } from '../moderation/visibility.service';

@Injectable()
export class DiagnosesService {
  constructor(
    @InjectRepository(DiagnosisRequest)
    private readonly diagnosisRequestRepository: Repository<DiagnosisRequest>,
    @InjectRepository(ExpertProfile)
    private readonly expertProfileRepository: Repository<ExpertProfile>,
    @InjectRepository(CustomerProfile)
    private readonly customerProfileRepository: Repository<CustomerProfile>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    private readonly visibility: VisibilityService,
  ) {}

  // 리뷰 작성 대상 = 진단요청한 명인 + 리뷰 링크로 방문한 명인, 본인 명인 제외
  async getMySent(userId: number): Promise<DiagnosisSentItemDto[]> {
    const requested = await this.diagnosisRequestRepository
      .createQueryBuilder('dr')
      .select('dr.expertProfileId', 'expertProfileId')
      .where('dr.customerId = :userId', { userId })
      .andWhere('dr.status != :deleted', { deleted: DiagnosisStatus.DELETED })
      .distinct(true)
      .getRawMany<{ expertProfileId: number }>();

    const visited = await this.diagnosisRequestRepository.manager
      .getRepository(ReviewLinkVisit)
      .find({ where: { customerId: userId }, select: { expertProfileId: true } });

    const expertProfileIds = [
      ...new Set([...requested.map(r => r.expertProfileId), ...visited.map(v => v.expertProfileId)]),
    ];
    if (expertProfileIds.length === 0) return [];

    const hidden = await this.visibility.getHidden(userId);
    const experts = (
      await this.expertProfileRepository
        .createQueryBuilder('ep')
        .leftJoinAndSelect('ep.user', 'user')
        .whereInIds(expertProfileIds)
        .getMany()
    ).filter(ep => isExpertVisible(ep, hidden) && ep.userId !== userId);

    const writtenReviews = await this.reviewRepository
      .createQueryBuilder('r')
      .select('r.expertProfileId', 'expertProfileId')
      .where('r.customerId = :userId', { userId })
      .andWhere('r.expertProfileId IN (:...ids)', { ids: expertProfileIds })
      .getRawMany<{ expertProfileId: number }>();

    const writtenSet = new Set(writtenReviews.map(r => r.expertProfileId));

    return experts.map(ep => ({
      expertProfileId: ep.id,
      expertName: expertDisplayName(ep),
      expertIntroduction: ep.introduction,
      // 명인 탐색 카드와 같은 대표 사진 우선순위
      expertAvatarUrl: ep.profileImageUrl ?? ep.portfolioImageUrls?.[0] ?? ep.user?.profileImageUrl ?? null,
      expertGrade: ep.expertGrade ?? null,
      avgRating: Number(ep.averageRating),
      reviewCount: ep.totalReviewCount,
      hasWrittenReview: writtenSet.has(ep.id),
    }));
  }

  async createRequest(userId: number, dto: CreateDiagnosisRequestDto): Promise<DiagnosisRequestResponseDto> {
    const expert = await this.expertProfileRepository.findOne({
      where: { id: dto.expertProfileId },
      relations: { user: true },
    });
    if (!expert || !isExpertAvailable(expert)) throw new NotFoundException('명인 프로필이 없습니다.');

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');

    const pendingExists = await this.diagnosisRequestRepository.findOne({
      where: { customerId: userId, expertProfileId: dto.expertProfileId, status: DiagnosisStatus.PENDING },
    });
    if (pendingExists) throw new ConflictException('이미 접수된 진단 요청이 있습니다.');

    const cp = await this.customerProfileRepository.findOne({ where: { userId } });

    const request = new DiagnosisRequest();
    request.customerId = userId;
    request.expertProfileId = dto.expertProfileId;
    request.customerPersonalCode = user.personalCode;
    request.customerName = userDisplayName(user) || user.personalCode;
    request.customerAge = cp?.age ?? null;
    request.customerGender = (cp?.gender ?? null) as unknown as DiagnosisGender | null;
    request.customerRegion = cp?.region ?? null;
    request.mainSport = cp?.mainSport ?? null;
    const saved = await this.diagnosisRequestRepository.save(request);

    return {
      id: saved.id,
      expertId: dto.expertProfileId,
      customerId: userId,
      status: saved.status,
      createdAt: saved.createdAt,
    };
  }

  async getIncoming(userId: number): Promise<DiagnosisIncomingItemDto[]> {
    const expertProfile = await ensureExpertProfile(this.expertProfileRepository.manager, userId);

    const requests = await this.diagnosisRequestRepository.find({
      where: { expertProfileId: expertProfile.id, status: Not(DiagnosisStatus.DELETED) },
      relations: { customer: true },
      order: { createdAt: 'ASC' },
    });
    const hidden = await this.visibility.getHidden(userId);
    const shown = requests.filter(r => !hidden.userIds.includes(r.customerId));

    const customerIds = shown.map(r => r.customerId);
    const profiles =
      customerIds.length > 0
        ? await this.customerProfileRepository
            .createQueryBuilder('cp')
            .where('cp.userId IN (:...ids)', { ids: customerIds })
            .getMany()
        : [];

    const profileMap = new Map(profiles.map(p => [p.userId, p]));

    return shown.map(r => {
      const cp = profileMap.get(r.customerId) ?? null;
      return {
        id: r.id,
        status: r.status,
        isViewed: r.isViewed,
        customerProfile: {
          personalCode: r.customerPersonalCode,
          nickname: r.customer?.nickname ?? null,
          profileImageUrl: r.customer?.profileImageUrl ?? null,
          name: r.customerName,
          age: r.customerAge,
          gender: r.customerGender,
          region: r.customerRegion,
          sport: r.mainSport,
          keywordTags: cp?.keywordTags ?? null,
          introduction: null,
        },
        createdAt: r.createdAt,
      };
    });
  }

  async markAsViewed(userId: number, requestId: number): Promise<void> {
    const expertProfile = await ensureExpertProfile(this.expertProfileRepository.manager, userId);

    const request = await this.diagnosisRequestRepository.findOne({ where: { id: requestId } });
    if (!request) throw new NotFoundException('진단요청을 찾을 수 없습니다.');
    if (request.expertProfileId !== expertProfile.id) throw new ForbiddenException('접근 권한이 없습니다.');

    if (!request.isViewed) {
      await this.diagnosisRequestRepository.update(requestId, { isViewed: true });
    }
  }

  async deleteRequest(userId: number, requestId: number): Promise<void> {
    const expertProfile = await ensureExpertProfile(this.expertProfileRepository.manager, userId);

    const request = await this.diagnosisRequestRepository.findOne({ where: { id: requestId } });
    if (!request) throw new NotFoundException('진단요청을 찾을 수 없습니다.');
    if (request.expertProfileId !== expertProfile.id) throw new ForbiddenException('접근 권한이 없습니다.');

    await this.diagnosisRequestRepository.update(requestId, { status: DiagnosisStatus.DELETED });
  }
}
