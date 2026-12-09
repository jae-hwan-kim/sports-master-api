import { LEGAL_DOCUMENTS, LegalBlock, LegalDocumentType, SUPPORT_EMAIL } from './legal-documents';

const APP_NAME = '운동명인';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderBlock(block: LegalBlock): string {
  if (block.type === 'heading') return `<h2>${escapeHtml(block.text)}</h2>`;
  if (block.type === 'paragraph') return `<p>${escapeHtml(block.text)}</p>`;
  const tag = block.type === 'numbered' ? 'ol' : 'ul';
  return `<${tag}>${block.items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</${tag}>`;
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${APP_NAME} ${title}</title>
<style>
  body { margin: 0 auto; max-width: 720px; padding: 24px; color: #07091C; background: #fff; line-height: 1.7;
    font-family: -apple-system, 'Apple SD Gothic Neo', sans-serif; word-break: keep-all; overflow-wrap: anywhere; }
  h1 { font-size: 24px; } h2 { font-size: 17px; margin-top: 28px; } a { color: #1F2A43; }
  nav { margin-top: 40px; padding-top: 16px; border-top: 1px solid #D9D9D9; display: flex; flex-wrap: wrap; gap: 16px; }
  .cards { display: grid; gap: 12px; margin-top: 24px; padding: 0; list-style: none; }
  .cards a { display: block; padding: 16px 20px; border: 1px solid #D9D9D9; border-radius: 12px; text-decoration: none; }
  .cards strong { display: block; font-size: 17px; } .cards span { color: #5B6272; font-size: 14px; }
</style>
</head>
<body>
${body}
<nav>
  <a href="/legal">목차</a>
  <a href="/legal/terms">이용약관</a>
  <a href="/legal/privacy">개인정보 처리방침</a>
  <a href="/legal/account-deletion">계정 삭제 안내</a>
  <a href="/legal/support">고객 지원</a>
</nav>
</body>
</html>`;
}

function documentBody(type: LegalDocumentType): string {
  const document = LEGAL_DOCUMENTS[type];
  // 본문 첫 블록이 문서 제목
  const [, ...blocks] = document.blocks;
  return `<h1>${APP_NAME} ${document.title}</h1>\n${blocks.map(renderBlock).join('\n')}`;
}

export function documentPage(type: LegalDocumentType): string {
  return page(LEGAL_DOCUMENTS[type].title, documentBody(type));
}

const mailLink = (subject: string) =>
  `<a href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}">${SUPPORT_EMAIL}</a>`;

function accountDeletionBody(): string {
  return `<h1>${APP_NAME} 계정 삭제 안내</h1>
<h2>앱에서 삭제하기</h2>
<ul>
  <li>고객: 마이페이지 → 계정 → 계정탈퇴</li>
  <li>명인: 설정 → 계정탈퇴</li>
</ul>
<h2>앱 없이 삭제 요청하기</h2>
<p>가입에 사용한 이메일 주소에서 ${mailLink(`[${APP_NAME}] 계정 삭제 요청`)} 로 메일을 보내주세요. 닉네임과 로그인 방식(이메일, Apple, Google, 카카오)을 함께 적어주시면 본인 확인 후 지체 없이 삭제합니다.</p>
<h2>삭제되는 정보</h2>
<ul>
  <li>이메일, 비밀번호, 닉네임, 이름, 연락처, 소셜 로그인 식별값</li>
  <li>고객·명인 프로필, 진단 요청의 개인정보, 업로드한 사진과 문서, 자격증 파일, 리뷰 내용</li>
</ul>
<h2>보관되는 정보</h2>
<p>평점 등 개인을 알아볼 수 없도록 처리한 기록은 보관될 수 있으며 서비스에 노출되지 않습니다. 법령에 따라 보존해야 하는 정보는 해당 기간 동안 분리하여 보관합니다.</p>
<p>삭제한 계정과 정보는 복구할 수 없습니다.</p>`;
}

export function accountDeletionPage(): string {
  return page('계정 삭제 안내', accountDeletionBody());
}

function supportBody(): string {
  return `<h1>${APP_NAME} 고객 지원</h1>
<p>${APP_NAME}은 운동·건강 분야 전문가(명인)의 정보를 찾고 확인할 수 있는 서비스입니다.</p>
<h2>문의</h2>
<p>이용 문의, 부적절한 콘텐츠 신고, 개인정보 관련 요청: ${mailLink(`[${APP_NAME}] 문의`)}</p>
<h2>부적절한 콘텐츠를 발견하셨나요?</h2>
<p>앱의 더보기(⋯) 버튼에서 신고하거나 차단할 수 있습니다. 신고한 대상은 바로 보이지 않으며 운영자가 확인 후 조치합니다.</p>`;
}

export function supportPage(): string {
  return page('고객 지원', supportBody());
}

const INDEX_ITEMS = [
  { href: '/legal/terms', title: '이용약관', description: '서비스 이용 조건과 운영 정책' },
  { href: '/legal/privacy', title: '개인정보 처리방침', description: '수집하는 개인정보와 보관·파기 기준' },
  {
    href: '/legal/account-deletion',
    title: '계정 삭제 안내',
    description: '앱에서 또는 이메일로 계정을 삭제하는 방법',
  },
  { href: '/legal/support', title: '고객 지원', description: '이용 문의와 부적절한 콘텐츠 신고' },
];

export function indexPage(): string {
  const cards = INDEX_ITEMS.map(
    item => `<li><a href="${item.href}"><strong>${item.title}</strong><span>${item.description}</span></a></li>`,
  ).join('\n');
  return page(
    '안내',
    `<h1>${APP_NAME} 안내</h1>\n<p>서비스 이용에 필요한 문서입니다.</p>\n<ul class="cards">\n${cards}\n</ul>`,
  );
}

const HUB_TABS = [
  { key: 'terms', label: '이용약관', body: () => documentBody('terms') },
  { key: 'privacy', label: '개인정보 처리방침', body: () => documentBody('privacy') },
  { key: 'account-deletion', label: '계정 삭제 안내', body: accountDeletionBody },
  { key: 'support', label: '고객 지원', body: supportBody },
];

// 루트(/) 허브: 탭 전환은 링크(?tab=)라 스크립트 없이 동작하고 주소로 공유할 수 있다
export function hubPage(tab?: string): string {
  const current = HUB_TABS.find(item => item.key === tab) ?? HUB_TABS[0];
  const tabs = HUB_TABS.map(
    item =>
      `<a href="/?tab=${item.key}"${item === current ? ' class="active" aria-current="page"' : ''}>${item.label}</a>`,
  ).join('\n  ');
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${APP_NAME} ${current.label}</title>
<style>
  body { margin: 0 auto; max-width: 720px; padding: 24px; color: #07091C; background: #fff; line-height: 1.7;
    font-family: -apple-system, 'Apple SD Gothic Neo', sans-serif; word-break: keep-all; overflow-wrap: anywhere; }
  h1 { font-size: 24px; } h2 { font-size: 17px; margin-top: 28px; } a { color: #1F2A43; }
  .tabs { display: flex; gap: 4px; overflow-x: auto; border-bottom: 1px solid #D9D9D9; margin: 8px 0 0; }
  .tabs a { flex: none; padding: 10px 14px; text-decoration: none; color: #5B6272; border-bottom: 2px solid transparent; }
  .tabs a.active { color: #07091C; font-weight: 600; border-bottom-color: #07091C; }
  footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid #D9D9D9; font-size: 13px; text-align: right; }
  footer a { color: #5B6272; }
</style>
</head>
<body>
<p><strong>${APP_NAME}</strong></p>
<nav class="tabs" aria-label="안내 문서">
  ${tabs}
</nav>
<main>
${current.body()}
</main>
<footer><a href="/admin">관리자</a></footer>
</body>
</html>`;
}
