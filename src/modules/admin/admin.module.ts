import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CertificationsModule } from '../certifications/certifications.module';
import { AdminPageController } from './admin-page.controller';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [AuthModule, CertificationsModule],
  controllers: [AdminPageController, AdminController],
  providers: [AdminService],
})
export class AdminModule {}
