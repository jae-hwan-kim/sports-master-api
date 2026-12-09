import { EntityManager } from 'typeorm';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { Review } from './review.entity';

// 명인 프로필의 평점/리뷰 수 캐시 갱신 — 탐색·추천 정렬과 '평점 4+' 필터가 이 값을 사용. 숨긴 리뷰는 제외
export async function refreshExpertStats(manager: EntityManager, expertProfileId: number): Promise<void> {
  const row: { avg: string | null; count: string } | undefined = await manager
    .getRepository(Review)
    .createQueryBuilder('r')
    .select('AVG(r.rating)', 'avg')
    .addSelect('COUNT(*)', 'count')
    .where('r.expertProfileId = :expertProfileId', { expertProfileId })
    .andWhere('r.hiddenAt IS NULL')
    .getRawOne();
  const count = Number(row?.count ?? 0);
  const average = count > 0 ? Math.round(Number(row?.avg) * 10) / 10 : 0;
  await manager.update(ExpertProfile, expertProfileId, { averageRating: average, totalReviewCount: count });
}
