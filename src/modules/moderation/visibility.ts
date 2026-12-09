import { SelectQueryBuilder } from 'typeorm';
import { ExpertProfile } from '../expert-profiles/expert-profile.entity';

/** 보는 사람 기준으로 숨길 대상 (차단 + 본인이 신고한 것) */
export interface HiddenTargets {
  userIds: number[];
  reviewIds: number[];
  expertProfileIds: number[];
}

/** 누구에게나 보여줄 수 있는 명인인지 — 탈퇴(user 관계 없음)·이용 정지·관리자 숨김 제외. user 관계를 로드해야 함 */
export function isExpertAvailable(ep: ExpertProfile): boolean {
  return !!ep.user && ep.user.isActive && !ep.hiddenAt;
}

/** 특정 사용자에게 보여줄 명인인지 */
export function isExpertVisible(ep: ExpertProfile, hidden: HiddenTargets): boolean {
  return isExpertAvailable(ep) && !hidden.userIds.includes(ep.userId) && !hidden.expertProfileIds.includes(ep.id);
}

/** 명인 목록 쿼리(alias `ep`)에 숨김 조건 추가 — 탈퇴·정지 조건은 각 쿼리의 user 조인에서 처리 */
export function applyExpertVisibility(qb: SelectQueryBuilder<ExpertProfile>, hidden: HiddenTargets): void {
  qb.andWhere('ep.hiddenAt IS NULL');
  if (hidden.userIds.length > 0) {
    qb.andWhere('ep.userId NOT IN (:...hiddenUserIds)', { hiddenUserIds: hidden.userIds });
  }
  if (hidden.expertProfileIds.length > 0) {
    qb.andWhere('ep.id NOT IN (:...hiddenExpertIds)', { hiddenExpertIds: hidden.expertProfileIds });
  }
}
