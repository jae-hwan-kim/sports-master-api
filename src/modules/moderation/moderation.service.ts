import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { DiagnosisRequest, DiagnosisStatus } from '../diagnoses/diagnosis-request.entity';
import { expertDisplayName } from '../expert-profiles/ensure-expert-profile';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { Review } from '../reviews/review.entity';
import { userDisplayName } from '../users/user-display-name';
import { User } from '../users/user.entity';
import { BlockTargetInput, CreateBlockDto } from './dto/create-block.dto';
import { CreateReportDto, ReportTargetInput } from './dto/create-report.dto';
import { BlockResponseDto, ReportResponseDto } from './dto/moderation-response.dto';
import { Report, ReportTargetType } from './report.entity';
import { UserBlock } from './user-block.entity';
import { isExpertAvailable } from './visibility';

interface ResolvedTarget {
  type: ReportTargetType;
  id: number;
  userId: number;
}

@Injectable()
export class ModerationService {
  constructor(
    @InjectRepository(Report) private readonly reportRepository: Repository<Report>,
    @InjectRepository(UserBlock) private readonly blockRepository: Repository<UserBlock>,
    @InjectRepository(Review) private readonly reviewRepository: Repository<Review>,
    @InjectRepository(ExpertProfile) private readonly expertProfileRepository: Repository<ExpertProfile>,
    @InjectRepository(DiagnosisRequest) private readonly diagnosisRepository: Repository<DiagnosisRequest>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
  ) {}

  async report(userId: number, dto: CreateReportDto): Promise<ReportResponseDto> {
    const target = await this.resolveTarget(userId, dto.targetType, dto.targetId);
    const key = { reporterId: userId, targetType: target.type, targetId: target.id };
    // 같은 대상을 다시 신고해도 한 건으로 유지 (동시 요청 포함)
    await this.reportRepository
      .createQueryBuilder()
      .insert()
      .values({ ...key, targetUserId: target.userId, reason: dto.reason, detail: dto.detail?.trim() || null })
      .orIgnore()
      .execute();
    const saved = await this.reportRepository.findOneByOrFail(key);
    return { id: saved.id, status: saved.status };
  }

  async block(userId: number, dto: CreateBlockDto): Promise<BlockResponseDto> {
    const target = await this.resolveTarget(userId, dto.targetType, dto.targetId);
    const key = { blockerId: userId, blockedId: target.userId };
    await this.blockRepository
      .createQueryBuilder()
      .insert()
      .values({ ...key, blockedAsExpert: dto.targetType === BlockTargetInput.EXPERT_PROFILE })
      .orIgnore()
      .execute();
    const saved = await this.blockRepository.findOneByOrFail(key);
    const [response] = await this.toBlockDtos([saved]);
    return response;
  }

  async listBlocks(userId: number): Promise<BlockResponseDto[]> {
    const blocks = await this.blockRepository.find({ where: { blockerId: userId }, order: { createdAt: 'DESC' } });
    return this.toBlockDtos(blocks);
  }

  async unblock(userId: number, blockId: number): Promise<{ message: string }> {
    const result = await this.blockRepository.delete({ id: blockId, blockerId: userId });
    if (!result.affected) throw new NotFoundException('차단 내역이 없습니다.');
    return { message: '차단을 해제했습니다.' };
  }

  // 탈퇴한 사용자는 목록에서 제외 (조회 결과에 없음)
  private async toBlockDtos(blocks: UserBlock[]): Promise<BlockResponseDto[]> {
    if (blocks.length === 0) return [];
    const ids = blocks.map(b => b.blockedId);
    const users = await this.userRepository.find({ where: { id: In(ids) } });
    const experts = await this.expertProfileRepository.find({ where: { userId: In(ids) }, relations: { user: true } });
    return blocks.flatMap(block => {
      const user = users.find(u => u.id === block.blockedId);
      if (!user) return [];
      const expert = block.blockedAsExpert ? experts.find(e => e.userId === block.blockedId) : undefined;
      const name = (expert ? expertDisplayName(expert) : userDisplayName(user)) || user.personalCode;
      return [{ id: block.id, name, createdAt: block.createdAt }];
    });
  }

  private async resolveTarget(
    viewerId: number,
    type: ReportTargetInput | BlockTargetInput,
    targetId: number,
  ): Promise<ResolvedTarget> {
    const target = await this.findTarget(viewerId, type, targetId);
    if (!target) throw new NotFoundException('대상을 찾을 수 없습니다.');
    if (target.userId === viewerId) throw new BadRequestException('본인은 신고하거나 차단할 수 없습니다.');
    return target;
  }

  private async findTarget(viewerId: number, type: string, targetId: number): Promise<ResolvedTarget | null> {
    if (type === ReportTargetInput.EXPERT_PROFILE) {
      const expert = await this.expertProfileRepository.findOne({ where: { id: targetId }, relations: { user: true } });
      if (!expert || !isExpertAvailable(expert)) return null;
      return { type: ReportTargetType.EXPERT_PROFILE, id: expert.id, userId: expert.userId };
    }
    if (type === ReportTargetInput.DIAGNOSIS_CUSTOMER) {
      // 본인(명인)에게 온 진단 요청의 회원만 지정할 수 있다
      const mine = await this.expertProfileRepository.findOne({ where: { userId: viewerId } });
      if (!mine) return null;
      const request = await this.diagnosisRepository.findOne({
        where: { id: targetId, expertProfileId: mine.id, status: Not(DiagnosisStatus.DELETED) },
      });
      return request ? { type: ReportTargetType.USER, id: request.customerId, userId: request.customerId } : null;
    }
    const review = await this.reviewRepository.findOne({ where: { id: targetId, hiddenAt: IsNull() } });
    if (!review) return null;
    return type === ReportTargetInput.REVIEW
      ? { type: ReportTargetType.REVIEW, id: review.id, userId: review.customerId }
      : { type: ReportTargetType.USER, id: review.customerId, userId: review.customerId };
  }
}
