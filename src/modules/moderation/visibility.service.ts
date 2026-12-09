import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Report, ReportTargetType } from './report.entity';
import { UserBlock } from './user-block.entity';
import { HiddenTargets } from './visibility';

@Injectable()
export class VisibilityService {
  constructor(
    @InjectRepository(Report) private readonly reportRepository: Repository<Report>,
    @InjectRepository(UserBlock) private readonly blockRepository: Repository<UserBlock>,
  ) {}

  async getHidden(viewerId: number): Promise<HiddenTargets> {
    const [blocks, reports] = await Promise.all([
      this.blockRepository.find({ where: { blockerId: viewerId } }),
      this.reportRepository.find({ where: { reporterId: viewerId } }),
    ]);
    const reported = (type: ReportTargetType) => reports.filter(r => r.targetType === type).map(r => r.targetId);
    return {
      userIds: [...new Set([...blocks.map(b => b.blockedId), ...reported(ReportTargetType.USER)])],
      reviewIds: reported(ReportTargetType.REVIEW),
      expertProfileIds: reported(ReportTargetType.EXPERT_PROFILE),
    };
  }
}
