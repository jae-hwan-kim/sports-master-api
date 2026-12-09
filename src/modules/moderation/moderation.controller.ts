import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiDataResponse } from '../../common/decorators/api-data-response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { MessageResponseDto } from '../auth/dto/auth-response.dto';
import { CreateBlockDto } from './dto/create-block.dto';
import { CreateReportDto } from './dto/create-report.dto';
import { BlockResponseDto, ReportResponseDto } from './dto/moderation-response.dto';
import { ModerationService } from './moderation.service';

interface AuthenticatedRequest {
  user: { id: number };
}

@ApiTags('moderation')
@Controller()
@UseGuards(JwtAuthGuard)
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @ApiOperation({ summary: '콘텐츠·회원 신고 — 신고한 대상은 본인에게 즉시 숨겨짐' })
  @ApiDataResponse(ReportResponseDto, { status: 201 })
  @Post('reports')
  report(@Req() req: AuthenticatedRequest, @Body() dto: CreateReportDto) {
    return this.moderationService.report(req.user.id, dto);
  }

  @ApiOperation({ summary: '사용자 차단' })
  @ApiDataResponse(BlockResponseDto, { status: 201 })
  @Post('blocks')
  block(@Req() req: AuthenticatedRequest, @Body() dto: CreateBlockDto) {
    return this.moderationService.block(req.user.id, dto);
  }

  @ApiOperation({ summary: '내 차단 목록' })
  @ApiDataResponse(BlockResponseDto, { isArray: true })
  @Get('blocks')
  listBlocks(@Req() req: AuthenticatedRequest) {
    return this.moderationService.listBlocks(req.user.id);
  }

  @ApiOperation({ summary: '차단 해제' })
  @ApiDataResponse(MessageResponseDto)
  @Delete('blocks/:id')
  unblock(@Req() req: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number) {
    return this.moderationService.unblock(req.user.id, id);
  }
}
