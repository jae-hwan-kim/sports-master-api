import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { DiagnosisRequest } from '../diagnoses/diagnosis-request.entity';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { Review } from '../reviews/review.entity';
import { User } from '../users/user.entity';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';
import { Report } from './report.entity';
import { UserBlock } from './user-block.entity';
import { VisibilityService } from './visibility.service';

// VisibilityService는 목록을 내려주는 여러 모듈이 쓰므로 전역 등록
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Report, UserBlock, Review, ExpertProfile, DiagnosisRequest, User]), AuthModule],
  controllers: [ModerationController],
  providers: [ModerationService, VisibilityService],
  exports: [VisibilityService],
})
export class ModerationModule {}
