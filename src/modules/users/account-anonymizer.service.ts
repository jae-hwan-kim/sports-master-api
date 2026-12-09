import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { StorageService } from '../../common/storage/storage.service';
import { RefreshToken } from '../auth/refresh-token.entity';
import { Certification } from '../certifications/certification.entity';
import { CustomerProfile } from '../customer-profiles/customer-profile.entity';
import { DiagnosisRequest, DiagnosisStatus } from '../diagnoses/diagnosis-request.entity';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { refreshExpertStats } from '../reviews/refresh-expert-stats';
import { Review } from '../reviews/review.entity';
import { Schedule } from '../schedules/schedule.entity';
import { User } from './user.entity';
import { Report } from '../moderation/report.entity';
import { UserBlock } from '../moderation/user-block.entity';

/** 익명화가 끝난 계정의 personalCode 접두사 — 기존 탈퇴 계정 일괄 정리에서 처리 여부 판별에 사용 */
export const ANONYMIZED_CODE_PREFIX = 'deleted-';

/**
 * 탈퇴 계정 익명화 — DB 행은 남기되 개인을 알아볼 수 있는 값과 파일은 지우고, 관련 콘텐츠는 앱에서 숨긴다.
 * 사용자 입력이 담기는 컬럼을 새로 추가하면 여기에도 반드시 추가할 것.
 */
@Injectable()
export class AccountAnonymizerService {
  private readonly logger = new Logger(AccountAnonymizerService.name);

  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly storage: StorageService,
  ) {}

  async anonymize(userId: number): Promise<void> {
    const fileUrls = await this.userRepository.manager.transaction(manager => this.anonymizeRows(manager, userId));
    // 파일은 DB 커밋 후 삭제 — DB에 연결돼 있던 URL만 지운다(폴더 단위 삭제는 하지 않음)
    await Promise.all(fileUrls.map(url => this.storage.deleteByUrl(url)));
    this.logger.log(`계정 익명화 완료 user=${userId} files=${fileUrls.length}`);
  }

  private async anonymizeRows(manager: EntityManager, userId: number): Promise<string[]> {
    const user = await manager.findOne(User, { where: { id: userId }, withDeleted: true });
    if (!user) return [];

    const files: (string | null | undefined)[] = [user.profileImageUrl];
    const now = new Date();

    const expert = await manager.findOne(ExpertProfile, { where: { userId } });
    if (expert) {
      const certifications = await manager.find(Certification, { where: { expertProfileId: expert.id } });
      files.push(
        expert.profileImageUrl,
        expert.educationPdfUrl,
        ...(expert.portfolioImageUrls ?? []),
        ...(expert.imageUrls ?? []),
        ...(expert.certificateUrls ?? []),
        ...certifications.map(c => c.fileUrl),
      );
      await manager.update(Certification, { expertProfileId: expert.id }, { fileUrl: '', adminComment: null });
      await manager.update(ExpertProfile, expert.id, {
        region: '',
        centerName: '',
        representativeService: '',
        introduction: null,
        displayName: null,
        kakaoOpenChatUrl: null,
        profileImageUrl: null,
        centerPhone: null,
        externalSiteUrl: null,
        careerText: null,
        keywordTags: null,
        portfolioImageUrls: null,
        educationPdfUrl: null,
        imageUrls: [],
        certificateUrls: [],
        centerInfoUrl: null,
        isAdActive: false,
        adExpiresAt: null,
        averageRating: 0,
        totalReviewCount: 0,
      });
      // 받은 리뷰는 다른 회원의 글 — 숨기기만 한다
      await manager.update(Review, { expertProfileId: expert.id, hiddenAt: IsNull() }, { hiddenAt: now });
    }

    const written = await manager.find(Review, { where: { customerId: userId } });
    files.push(...written.flatMap(r => r.imageUrls ?? []));
    await manager.update(Review, { customerId: userId, hiddenAt: IsNull() }, { hiddenAt: now });
    await manager.update(Review, { customerId: userId }, { comment: null, imageUrls: [], kakaoReviewToken: null });
    for (const expertProfileId of new Set(written.map(r => r.expertProfileId))) {
      if (expertProfileId !== expert?.id) await refreshExpertStats(manager, expertProfileId);
    }

    await manager.update(
      DiagnosisRequest,
      { customerId: userId },
      {
        customerName: '',
        customerAge: null,
        customerGender: null,
        customerRegion: null,
        mainSport: null,
        customerPersonalCode: '',
        status: DiagnosisStatus.DELETED,
      },
    );
    await manager.update(
      CustomerProfile,
      { userId },
      {
        region: '',
        age: null,
        gender: null,
        ageGroup: null,
        mainSport: null,
        symptoms: null,
        keywordTags: null,
        weeklyExerciseCount: null,
      },
    );
    await manager.update(Schedule, { userId }, { title: '' });
    // 본인이 쓴 신고 상세 내용과 차단 설정
    await manager.update(Report, { reporterId: userId }, { detail: null });
    await manager.delete(UserBlock, { blockerId: userId });
    await manager.delete(RefreshToken, { userId });

    // unique 컬럼(email·nickname·socialId)을 비워야 같은 계정으로 새로 가입할 수 있다
    await manager.update(User, userId, {
      email: null,
      password: null,
      phoneNumber: null,
      socialId: null,
      profileImageUrl: null,
      nickname: null,
      name: null,
      personalCode: `${ANONYMIZED_CODE_PREFIX}${userId}`,
      isActive: false,
      hasSubmittedCertification: false,
      lastReviewStatShownAt: null,
    });
    if (!user.deletedAt) await manager.softDelete(User, userId);

    return [...new Set(files.filter((url): url is string => !!url))];
  }
}
