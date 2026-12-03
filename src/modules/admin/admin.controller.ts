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
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiDataResponse } from '../../common/decorators/api-data-response.decorator';
import { AdminGuard } from '../../common/guards/admin-guard';
import { MessageResponseDto } from '../auth/dto/auth-response.dto';
import { AdminService } from './admin.service';
import {
  AdminDeleteRequestDto,
  AdminUserDto,
  FindUsersQueryDto,
  AdminReportDto,
  ListDeleteRequestsQueryDto,
  ListReportsQueryDto,
  ResolveReportDto,
} from './dto/admin.dto';

@ApiTags('admin')
@ApiHeader({ name: 'X-Admin-Key', required: true })
@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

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
  resolveReport(@Param('id', ParseIntPipe) id: number, @Body() dto: ResolveReportDto) {
    return this.adminService.resolveReport(id, dto.action);
  }

  @ApiOperation({ summary: '[관리자] 신고 기각' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('reports/:id/reject')
  rejectReport(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.rejectReport(id);
  }

  @ApiOperation({ summary: '[관리자] 숨김·이용 정지 되돌리기' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('reports/:id/revert')
  revertReport(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.revertReport(id);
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
  approve(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.processDeleteRequest(id, true);
  }

  @ApiOperation({ summary: '[관리자] 리뷰 삭제 요청 거절' })
  @ApiDataResponse(MessageResponseDto)
  @HttpCode(HttpStatus.OK)
  @Post('delete-requests/:id/reject')
  reject(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.processDeleteRequest(id, false);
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
  deleteUser(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteUser(id);
  }
}
