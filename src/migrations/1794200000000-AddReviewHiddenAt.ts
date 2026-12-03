import { MigrationInterface, QueryRunner } from 'typeorm';

// 리뷰 숨김 시각 — 탈퇴·관리자 조치로 앱에서 보이지 않게 할 때 사용
// IF NOT EXISTS로 이미 반영된 DB에서도 안전하게 실행
export class AddReviewHiddenAt1794200000000 implements MigrationInterface {
  name = 'AddReviewHiddenAt1794200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "hiddenAt" TIMESTAMP`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "reviews" DROP COLUMN IF EXISTS "hiddenAt"`);
  }
}
