import { MigrationInterface, QueryRunner, Table, TableColumn, TableUnique } from 'typeorm';

// 신고·차단 테이블, 명인 숨김 시각, 약관 동의 시각
// 이미 반영된 DB에서도 안전하게 실행
export class AddModeration1794300000000 implements MigrationInterface {
  name = 'AddModeration1794300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "expert_profiles" ADD COLUMN IF NOT EXISTS "hiddenAt" TIMESTAMP`);
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "termsAgreedAt" TIMESTAMP`);

    const id = new TableColumn({ name: 'id', type: 'serial', isPrimary: true });
    const createdAt = new TableColumn({ name: 'createdAt', type: 'timestamp', default: 'now()' });
    const integer = (name: string) => new TableColumn({ name, type: 'integer' });
    const varchar = (name: string, length: string, extra: Partial<TableColumn> = {}) =>
      new TableColumn({ name, type: 'character varying', length, ...extra });

    // 제약 이름은 TypeORM 기본 규칙에 맡겨 synchronize 환경과 같게 만든다
    await queryRunner.createTable(
      new Table({
        name: 'reports',
        columns: [
          id,
          integer('reporterId'),
          varchar('targetType', '20'),
          integer('targetId'),
          integer('targetUserId'),
          varchar('reason', '20'),
          varchar('detail', '200', { isNullable: true }),
          varchar('status', '20', { default: "'pending'" }),
          varchar('action', '30', { isNullable: true }),
          new TableColumn({ name: 'processedAt', type: 'timestamp', isNullable: true }),
          createdAt,
        ],
        uniques: [new TableUnique({ columnNames: ['reporterId', 'targetType', 'targetId'] })],
      }),
      true,
    );
    await queryRunner.createTable(
      new Table({
        name: 'user_blocks',
        columns: [
          id.clone(),
          integer('blockerId'),
          integer('blockedId'),
          new TableColumn({ name: 'blockedAsExpert', type: 'boolean', default: false }),
          createdAt.clone(),
        ],
        uniques: [new TableUnique({ columnNames: ['blockerId', 'blockedId'] })],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "user_blocks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reports"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "termsAgreedAt"`);
    await queryRunner.query(`ALTER TABLE "expert_profiles" DROP COLUMN IF EXISTS "hiddenAt"`);
  }
}
