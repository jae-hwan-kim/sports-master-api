import { Controller, Get, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { ADMIN_PAGE_HTML, ADMIN_PAGE_SCRIPT } from './admin-page.assets';

// 화면 껍데기만 공개 — 데이터는 모두 X-Admin-Key가 필요한 /admin API에서 가져온다
@ApiExcludeController()
@Controller('admin')
export class AdminPageController {
  @Get()
  page(@Res() res: Response) {
    res.type('html').set('Cache-Control', 'no-store').send(ADMIN_PAGE_HTML);
  }

  @Get('app.js')
  script(@Res() res: Response) {
    res.type('application/javascript').set('Cache-Control', 'no-store').send(ADMIN_PAGE_SCRIPT);
  }
}
