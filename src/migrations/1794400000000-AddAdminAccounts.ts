import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

// 관리 화면 로그인 계정과 처리한 관리자 기록
// 이미 반영된 DB에서도 안전하게 실행
export class AddAdminAccounts1794400000000 implements MigrationInterface {
  name = 'AddAdminAccounts1794400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 제약 이름은 TypeORM 기본 규칙에 맡겨 synchronize 환경과 같게 만든다
    await queryRunner.createTable(
      new Table({
        name: 'admin_accounts',
        columns: [
          new TableColumn({ name: 'id', type: 'serial', isPrimary: true }),
          new TableColumn({ name: 'username', type: 'character varying', isUnique: true }),
          new TableColumn({ name: 'passwordHash', type: 'character varying' }),
          new TableColumn({ name: 'displayName', type: 'character varying' }),
          new TableColumn({ name: 'isActive', type: 'boolean', default: true }),
          new TableColumn({ name: 'lastLoginAt', type: 'timestamp', isNullable: true }),
          new TableColumn({ name: 'createdAt', type: 'timestamp', default: 'now()' }),
        ],
      }),
      true,
    );
    for (const table of ['reports', 'review_delete_requests', 'certifications']) {
      await queryRunner.query(`ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "processedByAdminId" integer`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['reports', 'review_delete_requests', 'certifications']) {
      await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN IF EXISTS "processedByAdminId"`);
    }
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_accounts"`);
  }
}
