import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { hubPage } from './modules/legal/legal-pages';

// 루트(/): 약관·처리방침·계정 삭제 안내·고객 지원을 탭으로 보여주는 공개 허브. @Res로 직접 응답해 { data } 래핑을 거치지 않는다
@ApiExcludeController()
@Controller()
export class AppController {
  @Get()
  home(@Query('tab') tab: string | undefined, @Res() res: Response) {
    res.type('html').send(hubPage(tab));
  }
}
