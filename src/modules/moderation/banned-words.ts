import { BadRequestException } from '@nestjs/common';

// 기본 금칙어 — 정상 단어에 섞여 오탐이 나지 않는 표현만 둔다. 그 밖의 부적절한 내용은 신고 후 관리자가 숨긴다
const BANNED_WORDS = [
  '씨발',
  '씨팔',
  '시발놈',
  '시발년',
  '개새끼',
  '병신',
  '지랄',
  '존나',
  '느금마',
  '니애미',
  '창녀',
  '야동',
  '조건만남',
  'fuck',
];

export function containsBannedWord(text: string): boolean {
  // 글자 사이에 기호를 끼워 넣는 우회만 정리 — 공백을 지우면 "아저씨 발목" 같은 정상 문장이 걸린다
  const normalized = text.toLowerCase().replace(/[.\-_*~·^]/g, '');
  return BANNED_WORDS.some(word => normalized.includes(word));
}

export function assertNoBannedWords(...values: (string | string[] | null | undefined)[]): void {
  if (values.flat().some(value => !!value && containsBannedWord(value))) {
    throw new BadRequestException('사용할 수 없는 표현이 포함되어 있습니다.');
  }
}
