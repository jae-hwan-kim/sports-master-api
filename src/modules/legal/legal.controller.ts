import { Controller, Get, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { accountDeletionPage, documentPage, indexPage, supportPage } from './legal-pages';

// 스토어에 등록하는 공개 웹페이지 (인증 없음). @Res로 직접 응답해 전역 { data } 래핑을 거치지 않는다
@ApiExcludeController()
@Controller('legal')
export class LegalController {
  @Get()
  index(@Res() res: Response) {
    res.type('html').send(indexPage());
  }

  @Get('terms')
  terms(@Res() res: Response) {
    res.type('html').send(documentPage('terms'));
  }

  @Get('privacy')
  privacy(@Res() res: Response) {
    res.type('html').send(documentPage('privacy'));
  }

  @Get('account-deletion')
  accountDeletion(@Res() res: Response) {
    res.type('html').send(accountDeletionPage());
  }

  @Get('support')
  support(@Res() res: Response) {
    res.type('html').send(supportPage());
  }
}
