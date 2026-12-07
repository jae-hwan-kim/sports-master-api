import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiDataResponse } from '../../common/decorators/api-data-response.decorator';
import { AdminGuard } from '../../common/guards/admin-guard';
import { AdminRequest } from '../admin-auth/admin-request';
import { MessageResponseDto } from '../auth/dto/auth-response.dto';
import { AdminService } from './admin.service';
import {
  AdminCertificationDto,
  AdminDeleteRequestDto,
  AdminReportDto,
  AdminSummaryDto,
  AdminUserDto,
  FindUsersQueryDto,
  ListCertificationsQueryDto,
  ListDeleteRequestsQueryDto,
  ListReportsQueryDto,
  RejectCertificationDto,
  ResolveReportDto,
} from './dto/admin.dto';

const adminId = (req: AdminRequest) => req.admin?.id ?? null;

@ApiTags('admin')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Admin-Key', required: false, description: '로그인 토큰 대신 쓸 수 있는 관리자 키' })
@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @ApiOperation({ summary: '[관리자] 처리 대기 건수' })
  @ApiDataResponse(AdminSummaryDto)
  @Get('summary')
  summary() {
    return this.adminService.summary();
  }

  @ApiOperation({ summary: '[관리자] 신고 목록' })
  @ApiDataResponse(AdminReportDto, { isArray: true })
  @Get('reports')
  listReports(@Query() query: ListReportsQueryDto) {
    return this.adminService.listReports(query.status);
  }

  @ApiOperation({ summary: '[관리자] 신고 조치' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('reports/:id/resolve')
  resolveReport(@Param('id', ParseIntPipe) id: number, @Body() dto: ResolveReportDto, @Req() req: AdminRequest) {
    return this.adminService.resolveReport(id, dto.action, adminId(req));
  }

  @ApiOperation({ summary: '[관리자] 신고 기각' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('reports/:id/reject')
  rejectReport(@Param('id', ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.adminService.rejectReport(id, adminId(req));
  }

  @ApiOperation({ summary: '[관리자] 숨김·이용 정지 되돌리기' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('reports/:id/revert')
  revertReport(@Param('id', ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.adminService.revertReport(id, adminId(req));
  }

  @ApiOperation({ summary: '[관리자] 리뷰 삭제 요청 목록' })
  @ApiDataResponse(AdminDeleteRequestDto, { isArray: true })
  @Get('delete-requests')
  listDeleteRequests(@Query() query: ListDeleteRequestsQueryDto) {
    return this.adminService.listDeleteRequests(query.status);
  }

  @ApiOperation({ summary: '[관리자] 리뷰 삭제 요청 승인 — 리뷰 숨김' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('delete-requests/:id/approve')
  approve(@Param('id', ParseUUIDPipe) id: string, @Req() req: AdminRequest) {
    return this.adminService.processDeleteRequest(id, true, adminId(req));
  }

  @ApiOperation({ summary: '[관리자] 리뷰 삭제 요청 거절' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('delete-requests/:id/reject')
  reject(@Param('id', ParseUUIDPipe) id: string, @Req() req: AdminRequest) {
    return this.adminService.processDeleteRequest(id, false, adminId(req));
  }

  @ApiOperation({ summary: '[관리자] 이메일로 계정 찾기 (삭제 요청 처리)' })
  @ApiDataResponse(AdminUserDto, { isArray: true })
  @Get('users')
  findUsers(@Query() query: FindUsersQueryDto) {
    return this.adminService.findUsers(query.email);
  }

  @ApiOperation({ summary: '[관리자] 계정 삭제(익명화) — 되돌릴 수 없음' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('users/:id/delete')
  deleteUser(@Param('id', ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.adminService.deleteUser(id, adminId(req));
  }

  @ApiOperation({ summary: '[관리자] 자격증 검수 목록' })
  @ApiDataResponse(AdminCertificationDto, { isArray: true })
  @Get('certifications')
  listCertifications(@Query() query: ListCertificationsQueryDto) {
    return this.adminService.listCertifications(query.status);
  }

  @ApiOperation({ summary: '[관리자] 자격증 승인' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('certifications/:id/approve')
  approveCertification(@Param('id', ParseIntPipe) id: number, @Req() req: AdminRequest) {
    return this.adminService.reviewCertification(id, true, undefined, adminId(req));
  }

  @ApiOperation({ summary: '[관리자] 자격증 반려' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('certifications/:id/reject')
  rejectCertification(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectCertificationDto,
    @Req() req: AdminRequest,
  ) {
    return this.adminService.reviewCertification(id, false, dto.reason, adminId(req));
  }
}
