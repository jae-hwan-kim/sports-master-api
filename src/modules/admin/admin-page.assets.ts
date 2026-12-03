// 관리 화면 — 별도 프런트 프로젝트 없이 API가 직접 제공. 스크립트는 helmet CSP를 유지하려고 별도 경로로 내려준다.
export const ADMIN_PAGE_HTML = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>운동명인 관리</title>
<style>
  body { margin: 0 auto; max-width: 760px; padding: 24px; color: #1F2A43; background: #F2F2F2;
    font-family: -apple-system, 'Apple SD Gothic Neo', sans-serif; }
  input, select, button { font: inherit; padding: 8px 12px; border-radius: 8px; border: 1px solid #C8C8D0; }
  button { background: #fff; cursor: pointer; }
  nav, form, .actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
  article { background: #fff; border-radius: 12px; padding: 16px; margin: 12px 0; }
  pre { white-space: pre-wrap; word-break: break-all; background: #F2F2F2; padding: 12px; border-radius: 8px; }
  #message { min-height: 1.5em; color: #B3261E; }
</style>
</head>
<body>
<h1>운동명인 관리</h1>
<form id="login">
  <input id="key" type="password" placeholder="관리자 키" autocomplete="off" required>
  <button type="submit">열기</button>
</form>
<nav>
  <button data-view="reports">신고</button>
  <button data-view="delete-requests">리뷰 삭제 요청</button>
  <button data-view="users">계정 삭제 요청</button>
  <select id="status">
    <option value="pending">대기</option>
    <option value="resolved">조치됨(삭제 요청은 승인)</option>
    <option value="rejected">기각·거절</option>
  </select>
</nav>
<form id="search" hidden>
  <input id="email" type="email" placeholder="가입 이메일" required>
  <button type="submit">찾기</button>
</form>
<p id="message" role="status"></p>
<main id="list"></main>
<script src="/admin/app.js"></script>
</body>
</html>`;

export const ADMIN_PAGE_SCRIPT = `'use strict';
const REASONS = { abuse: '욕설·혐오', obscene: '음란물', false_info: '허위 정보', spam: '광고·스팸', other: '기타' };
const TYPES = { review: '리뷰', expert_profile: '명인 프로필', user: '회원' };
const ACTIONS = { hide_content: '콘텐츠 숨김', clear_nickname: '닉네임 삭제', suspend_user: '이용 정지' };
const ALLOWED = { review: ['hide_content', 'suspend_user'], expert_profile: ['hide_content', 'suspend_user'], user: ['clear_nickname', 'suspend_user'] };
const $ = id => document.getElementById(id);
let view = 'reports';

async function api(path, options = {}) {
  const res = await fetch('/admin/' + path, {
    method: options.method || 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Key': sessionStorage.getItem('adminKey') || '' },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || '요청에 실패했습니다.');
  return json.data;
}

// 사용자가 입력한 값은 textContent로만 넣는다
function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, confirmText, run) {
  const node = el('button', label);
  node.addEventListener('click', async () => {
    if (!window.confirm(confirmText)) return;
    node.disabled = true;
    try { await run(); await load(); } catch (e) { $('message').textContent = e.message; node.disabled = false; }
  });
  return node;
}

function reportCard(r) {
  const card = el('article');
  card.append(el('strong', '[' + TYPES[r.targetType] + '] ' + REASONS[r.reason] + ' · ' + r.targetUserName));
  card.append(el('div', new Date(r.createdAt).toLocaleString('ko-KR') + (r.action ? ' · ' + ACTIONS[r.action] : '')));
  if (r.detail) card.append(el('div', '신고 내용: ' + r.detail));
  card.append(el('pre', r.content));
  const actions = el('div');
  actions.className = 'actions';
  const post = (path, body) => api('reports/' + r.id + '/' + path, { method: 'POST', body });
  if (r.status === 'pending') {
    for (const action of ALLOWED[r.targetType]) {
      actions.append(button(ACTIONS[action], ACTIONS[action] + ' 조치를 할까요?', () => post('resolve', { action })));
    }
    actions.append(button('기각', '이 신고를 기각할까요?', () => post('reject')));
  } else if (r.action === 'hide_content' || r.action === 'suspend_user') {
    actions.append(button('되돌리기', '조치를 되돌릴까요?', () => post('revert')));
  }
  card.append(actions);
  return card;
}

function deleteRequestCard(r) {
  const card = el('article');
  card.append(el('strong', '리뷰 #' + r.reviewId + ' ★' + r.rating + ' · 요청자 ' + r.requesterName));
  card.append(el('div', new Date(r.requestedAt).toLocaleString('ko-KR')));
  card.append(el('pre', r.content));
  if (r.status === 'pending') {
    const actions = el('div');
    actions.className = 'actions';
    const post = path => api('delete-requests/' + r.id + '/' + path, { method: 'POST' });
    actions.append(button('승인(리뷰 숨김)', '리뷰를 숨길까요?', () => post('approve')));
    actions.append(button('거절', '삭제 요청을 거절할까요?', () => post('reject')));
    card.append(actions);
  }
  return card;
}

function userCard(u) {
  const card = el('article');
  card.append(el('strong', '#' + u.id + ' ' + u.name + ' · ' + u.email));
  card.append(el('div', u.provider + ' · 가입 ' + new Date(u.createdAt).toLocaleString('ko-KR')));
  const actions = el('div');
  actions.className = 'actions';
  actions.append(button('계정 삭제', '본인 확인을 마쳤나요? 삭제한 계정은 복구할 수 없습니다.', () => api('users/' + u.id + '/delete', { method: 'POST' })));
  card.append(actions);
  return card;
}

async function load() {
  $('message').textContent = '';
  $('search').hidden = view !== 'users';
  $('status').hidden = view === 'users';
  if (view === 'users' && !$('email').value) { $('list').replaceChildren(); return; }
  const status = view === 'delete-requests' && $('status').value === 'resolved' ? 'approved' : $('status').value;
  try {
    const query = view === 'users' ? '?email=' + encodeURIComponent($('email').value) : '?status=' + status;
    const items = await api(view + query);
    const cards = items.map({ reports: reportCard, 'delete-requests': deleteRequestCard, users: userCard }[view]);
    $('list').replaceChildren(...(cards.length ? cards : [el('p', '항목이 없습니다.')]));
  } catch (e) {
    $('list').replaceChildren();
    $('message').textContent = e.message;
  }
}

$('login').addEventListener('submit', event => {
  event.preventDefault();
  sessionStorage.setItem('adminKey', $('key').value);
  $('key').value = '';
  load();
});
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { view = b.dataset.view; load(); }));
$('status').addEventListener('change', load);
$('search').addEventListener('submit', event => { event.preventDefault(); load(); });
if (sessionStorage.getItem('adminKey')) load();
`;
