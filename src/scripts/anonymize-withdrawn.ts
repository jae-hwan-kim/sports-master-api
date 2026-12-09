// 기존 방식으로 탈퇴한(soft delete만 된) 계정 일괄 익명화. 되돌릴 수 없다.
// 확인만:  node dist/scripts/anonymize-withdrawn.js
// 실행:    node dist/scripts/anonymize-withdrawn.js --apply
// 주의: 앱 모듈을 그대로 띄우므로 NODE_ENV가 production이 아니면 TypeORM synchronize가 켜진다.
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { AppModule } from '../app.module';
import { AccountAnonymizerService, ANONYMIZED_CODE_PREFIX } from '../modules/users/account-anonymizer.service';
import { User } from '../modules/users/user.entity';

async function main() {
  const logger = new Logger('anonymize-withdrawn');
  const apply = process.argv.includes('--apply');
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const users = app.get<Repository<User>>(getRepositoryToken(User));
    const targets = (
      await users.find({
        where: { deletedAt: Not(IsNull()) },
        withDeleted: true,
        select: { id: true, personalCode: true },
      })
    ).filter(u => !u.personalCode.startsWith(ANONYMIZED_CODE_PREFIX));

    logger.log(`익명화 대상 ${targets.length}명: ${targets.map(u => u.id).join(', ') || '없음'}`);
    if (!apply) {
      logger.log('확인 모드입니다. 실행하려면 --apply 를 붙이세요.');
      return;
    }
    const anonymizer = app.get(AccountAnonymizerService, { strict: false });
    for (const user of targets) await anonymizer.anonymize(user.id);
    logger.log('완료');
  } finally {
    await app.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
