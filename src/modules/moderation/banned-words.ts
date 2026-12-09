import { BadRequestException } from '@nestjs/common';

// 기본 금칙어 — 정상 단어에 섞여 오탐이 나지 않는 표현만 둔다. 그 밖의 부적절한 내용은 신고 후 관리자가 숨긴다
// ("보지", "자지", "새끼", "꺼져"처럼 일상 문장에 흔한 말은 일부러 뺐다)
const BANNED_WORDS = [
  // 욕설
  '씨발',
  '씨팔',
  '씨바',
  '시발',
  '시팔',
  '시발놈',
  '시발년',
  '씹새',
  '씹년',
  '씹놈',
  '개새끼',
  '개색',
  '개세끼',
  '병신',
  '븅신',
  '지랄',
  '존나',
  '좆',
  '썅',
  '쌍놈',
  '쌍년',
  '미친놈',
  '미친년',
  '엿먹어',
  '느금',
  '니애미',
  '니애비',
  'ㅅㅂ',
  'ㅆㅂ',
  'ㅂㅅ',
  'ㅈㄹ',
  'ㅁㅊ',
  // 혐오
  '한남충',
  '김치녀',
  '된장녀',
  '맘충',
  '틀딱',
  '급식충',
  '짱깨',
  '쪽바리',
  '깜둥이',
  // 성적·불법 광고
  '창녀',
  '야동',
  '포르노',
  '섹스',
  '자위',
  '몸캠',
  '조건만남',
  '성매매',
  '출장안마',
  '출장마사지',
  // 도박·마약
  '카지노',
  '바카라',
  '토토사이트',
  '도박사이트',
  '불법도박',
  '필로폰',
  '대마초',
  '히로뽕',
  // 영문
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'nigger',
  'porn',
];

// 검사 대상 문장과 같은 방식으로 정규화해 비교한다 (NFKC는 한글 자모(ㅅㅂ)도 바꾸므로 목록에도 적용)
const NORMALIZED_BANNED_WORDS = BANNED_WORDS.map(word => word.normalize('NFKC').toLowerCase());

// 금칙어가 들어 있지만 정상적으로 쓰이는 말 — 검사 전에 지운다
const ALLOWED_PHRASES = ['시발점', '시발역', '시발택시'];

export function containsBannedWord(text: string): boolean {
  // 글자 사이에 기호를 끼워 넣는 우회만 정리 — 공백을 지우면 "아저씨 발목" 같은 정상 문장이 걸린다
  let normalized = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[.\-_*~·^\u200b-\u200d\ufeff]/g, '');
  for (const phrase of ALLOWED_PHRASES) normalized = normalized.split(phrase).join('');
  return NORMALIZED_BANNED_WORDS.some(word => normalized.includes(word));
}

export function assertNoBannedWords(...values: (string | string[] | null | undefined)[]): void {
  if (values.flat().some(value => !!value && containsBannedWord(value))) {
    throw new BadRequestException('사용할 수 없는 표현이 포함되어 있습니다.');
  }
}
