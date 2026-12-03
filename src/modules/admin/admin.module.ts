import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminPageController } from './admin-page.controller';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [AuthModule],
  controllers: [AdminPageController, AdminController],
  providers: [AdminService],
})
export class AdminModule {}
