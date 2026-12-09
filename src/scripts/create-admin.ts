// 관리 화면 로그인 계정 만들기(이미 있는 아이디면 비밀번호·표시 이름 재설정).
// 실행:  node dist/scripts/create-admin.js --username=아이디 --name=표시이름
// 비밀번호는 실행 중에 숨김 입력으로 받는다(셸 기록에 남지 않음). 10자 이상.
// 운영: railway run -p <프로젝트> -e production -s Postgres node dist/scripts/create-admin.js --username=... --name=...
//   (Postgres 서비스의 DATABASE_PUBLIC_URL을 사용한다. 앱을 띄우지 않으므로 DB 구조를 바꾸지 않는다.)
// 로컬 자동 시험용으로만 ADMIN_NEW_PASSWORD 환경변수도 받는다.
import * as bcrypt from 'bcrypt';
import 'reflect-metadata';
import { createInterface } from 'readline';
import { DataSource } from 'typeorm';
import { AdminAccount } from '../modules/admin-auth/admin-account.entity';

const MIN_PASSWORD_LENGTH = 10;

function arg(name: string): string | undefined {
  return process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
}

function askHidden(question: string): Promise<string> {
  return new Promise(resolve => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const writable = rl as unknown as { _writeToOutput: (text: string) => void };
    let muted = false;
    const original = writable._writeToOutput.bind(rl);
    writable._writeToOutput = text => {
      if (!muted) original(text);
    };
    rl.question(question, answer => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const username = arg('username')?.trim().toLowerCase();
  const displayName = arg('name')?.trim();
  if (!username || !displayName) {
    throw new Error('사용법: node dist/scripts/create-admin.js --username=아이디 --name=표시이름');
  }

  let password = process.env.ADMIN_NEW_PASSWORD;
  if (!password) {
    if (!process.stdin.isTTY) throw new Error('터미널에서 직접 실행해 비밀번호를 입력하세요.');
    password = await askHidden('비밀번호(10자 이상): ');
    if (password !== (await askHidden('비밀번호 확인: '))) throw new Error('비밀번호가 서로 다릅니다.');
  }
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`);

  const url = process.env.DATABASE_PUBLIC_URL || process.env.DATABASE_URL;
  const dataSource = new DataSource(
    url
      ? { type: 'postgres', url, ssl: { rejectUnauthorized: false }, entities: [AdminAccount], synchronize: false }
      : {
          type: 'postgres',
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT),
          database: process.env.DB_NAME,
          username: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
          entities: [AdminAccount],
          synchronize: false,
        },
  );
  await dataSource.initialize();
  try {
    const repo = dataSource.getRepository(AdminAccount);
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = await repo.findOne({ where: { username } });
    if (existing) {
      await repo.update(existing.id, { passwordHash, displayName, isActive: true });
      console.log(`관리자 "${username}"의 비밀번호와 표시 이름을 바꿨습니다.`);
    } else {
      await repo.save(repo.create({ username, passwordHash, displayName }));
      console.log(`관리자 "${username}"를 만들었습니다.`);
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
