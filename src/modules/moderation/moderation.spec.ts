import { ExpertProfile } from '../expert-profiles/expert-profile.entity';
import { assertNoBannedWords, containsBannedWord } from './banned-words';
import { isExpertVisible } from './visibility';

describe('금칙어', () => {
  it('금칙어와 기호를 끼운 우회를 잡는다', () => {
    expect(containsBannedWord('이런 병신')).toBe(true);
    expect(containsBannedWord('씨.발')).toBe(true);
    expect(() => assertNoBannedWords(['재활', '야동'])).toThrow();
  });

  it('정상 문장은 통과시킨다', () => {
    expect(containsBannedWord('아저씨 발목 재활')).toBe(false);
    expect(containsBannedWord('운동의 시발점')).toBe(false);
    expect(() => assertNoBannedWords(undefined, null, ['허리'])).not.toThrow();
  });
});

describe('명인 노출 여부', () => {
  const hidden = { userIds: [], reviewIds: [], expertProfileIds: [] };
  const expert = (over: object = {}) =>
    ({ id: 1, userId: 2, hiddenAt: null, user: { isActive: true }, ...over }) as unknown as ExpertProfile;

  it('탈퇴·정지·숨김·차단·신고 대상은 보이지 않는다', () => {
    expect(isExpertVisible(expert(), hidden)).toBe(true);
    expect(isExpertVisible(expert({ user: null }), hidden)).toBe(false);
    expect(isExpertVisible(expert({ user: { isActive: false } }), hidden)).toBe(false);
    expect(isExpertVisible(expert({ hiddenAt: new Date() }), hidden)).toBe(false);
    expect(isExpertVisible(expert(), { ...hidden, userIds: [2] as never[] })).toBe(false);
    expect(isExpertVisible(expert(), { ...hidden, expertProfileIds: [1] as never[] })).toBe(false);
  });
});
