// 관리 화면 — 별도 프런트 프로젝트 없이 API가 직접 제공. 스크립트는 helmet CSP를 유지하려고 별도 경로로 내려준다.
// 스크립트 문자열 안에서는 백틱과 ${ 를 쓰지 않는다.
export const ADMIN_PAGE_HTML = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>운동명인 관리</title>
<style>
  :root { --navy: #1F2A43; --line: #E2E4EA; --muted: #6B7280; --bg: #F2F3F6; --red: #B3261E; --green: #1B7F4B; }
  * { box-sizing: border-box; }
  body { margin: 0; color: var(--navy); background: var(--bg); line-height: 1.5;
    font-family: -apple-system, 'Apple SD Gothic Neo', 'Pretendard', sans-serif; }
  [hidden] { display: none !important; }
  input, select, button { font: inherit; }
  input, select { padding: 10px 12px; border-radius: 8px; border: 1px solid #C8CBD4; background: #fff; color: var(--navy); }
  button { padding: 8px 14px; border-radius: 8px; border: 1px solid #C8CBD4; background: #fff; color: var(--navy); cursor: pointer; }
  button:hover:not(:disabled) { background: #F7F8FA; }
  button:disabled { opacity: .5; cursor: default; }
  button.primary { background: var(--navy); border-color: var(--navy); color: #fff; }
  button.primary:hover:not(:disabled) { background: #2B3957; }
  button.danger { color: var(--red); border-color: #E8B4B0; }

  #login-view { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
  .login-card { width: 100%; max-width: 360px; background: #fff; border-radius: 16px; padding: 32px 28px;
    box-shadow: 0 4px 24px rgba(31, 42, 67, .08); display: flex; flex-direction: column; gap: 12px; }
  .login-card h1 { margin: 0 0 8px; font-size: 22px; }
  .login-card label { font-size: 13px; color: var(--muted); display: flex; flex-direction: column; gap: 6px; }
  .login-card button { padding: 12px; margin-top: 4px; }
  .error { min-height: 1.4em; margin: 0; font-size: 14px; color: var(--red); }

  .topbar { background: var(--navy); color: #fff; display: flex; align-items: center; gap: 12px; padding: 12px 20px; }
  .topbar strong { font-size: 17px; margin-right: auto; }
  .topbar span { font-size: 14px; opacity: .85; }
  .topbar button { background: transparent; color: #fff; border-color: rgba(255, 255, 255, .4); padding: 6px 12px; }
  .topbar button:hover:not(:disabled) { background: rgba(255, 255, 255, .12); }

  .tabs { background: #fff; border-bottom: 1px solid var(--line); display: flex; gap: 4px; padding: 0 12px; overflow-x: auto; }
  .tabs button { border: 0; border-bottom: 3px solid transparent; border-radius: 0; background: none; padding: 14px 14px 11px;
    color: var(--muted); font-weight: 600; white-space: nowrap; }
  .tabs button:hover:not(:disabled) { background: none; color: var(--navy); }
  .tabs button.active { color: var(--navy); border-bottom-color: var(--navy); }
  .badge { display: inline-block; min-width: 20px; margin-left: 6px; padding: 0 6px; border-radius: 10px; background: var(--red);
    color: #fff; font-size: 12px; line-height: 20px; text-align: center; }

  .content { max-width: 820px; margin: 0 auto; padding: 20px 16px 48px; }
  .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 8px; }
  .toolbar form { display: flex; gap: 8px; flex-wrap: wrap; }
  .toolbar input[type=email] { min-width: 260px; }
  .count { margin-left: auto; font-size: 13px; color: var(--muted); }
  #message { min-height: 1.4em; margin: 4px 0 8px; font-size: 14px; color: var(--red); }
  #message.ok { color: var(--green); }

  article { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 16px; margin-bottom: 12px; }
  .card-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
  .card-head strong { font-size: 16px; }
  .card-head time { margin-left: auto; font-size: 13px; color: var(--muted); }
  .pill { padding: 2px 10px; border-radius: 999px; background: #E9ECF3; font-size: 12px; font-weight: 600; }
  .pill.done { background: #DDF2E6; color: var(--green); }
  .pill.rejected { background: #F6DEDC; color: var(--red); }
  .meta { font-size: 14px; color: var(--muted); margin: 2px 0; }
  pre { margin: 10px 0 0; padding: 12px; background: var(--bg); border-radius: 8px; white-space: pre-wrap; word-break: break-all;
    font: inherit; font-size: 14px; max-height: 260px; overflow: auto; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .file-link { display: inline-block; margin-top: 8px; color: #2457C5; word-break: break-all; font-size: 14px; }
  .empty { text-align: center; color: var(--muted); padding: 48px 0; }
  @media (max-width: 520px) { .toolbar input[type=email] { min-width: 0; flex: 1; } .count { width: 100%; margin: 0; } }
  /* 좁은 화면에서는 탭 4개를 같은 너비로 나눠 가로 스크롤 없이 모두 보이게 한다 */
  @media (max-width: 520px) {
    .tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; padding: 0 4px; }
    .tabs button { padding: 12px 4px 9px; font-size: 13px; white-space: normal; word-break: keep-all; line-height: 1.35; }
    .badge { margin-left: 3px; min-width: 18px; padding: 0 5px; font-size: 11px; line-height: 18px; }
  }
</style>
</head>
<body>
<section id="login-view">
  <form id="login" class="login-card">
    <h1>운동명인 관리</h1>
    <label>아이디<input id="username" autocomplete="username" required></label>
    <label>비밀번호<input id="password" type="password" autocomplete="current-password" required></label>
    <p id="login-error" class="error" role="alert"></p>
    <button type="submit" class="primary">로그인</button>
  </form>
</section>
<section id="app-view" hidden>
  <header class="topbar">
    <strong>운동명인 관리</strong>
    <span id="who"></span>
    <button id="logout" type="button">로그아웃</button>
  </header>
  <nav class="tabs" id="tabs"></nav>
  <div class="content">
    <div class="toolbar">
      <select id="status" aria-label="상태"></select>
      <form id="search" hidden>
        <input id="email" type="email" placeholder="가입 이메일" required>
        <button type="submit" class="primary">찾기</button>
      </form>
      <span id="count" class="count"></span>
    </div>
    <p id="message" role="status"></p>
    <main id="list"></main>
  </div>
</section>
<script src="/admin/app.js"></script>
</body>
</html>`;

export const ADMIN_PAGE_SCRIPT = `'use strict';
const REASONS = { abuse: '욕설·혐오', obscene: '음란물', false_info: '허위 정보', spam: '광고·스팸', other: '기타' };
const TYPES = { review: '리뷰', expert_profile: '명인 프로필', user: '회원' };
const ACTIONS = { hide_content: '콘텐츠 숨김', clear_nickname: '닉네임 삭제', suspend_user: '이용 정지' };
const ALLOWED = { review: ['hide_content', 'suspend_user'], expert_profile: ['hide_content', 'suspend_user'], user: ['clear_nickname', 'suspend_user'] };
const CERT_TYPES = { physical_therapist: '물리치료사', health_exercise_manager: '건강운동관리사', graduation_certificate: '졸업증명서', other: '기타' };
const STATUS_LABELS = { pending: '대기', resolved: '조치됨', approved: '승인', rejected: '기각' };
const TABS = [
  { key: 'reports', label: '신고', summary: 'reports', statuses: [['pending', '대기'], ['resolved', '조치됨'], ['rejected', '기각']] },
  { key: 'delete-requests', label: '리뷰 삭제 요청', summary: 'deleteRequests', statuses: [['pending', '대기'], ['approved', '승인'], ['rejected', '거절']] },
  { key: 'certifications', label: '자격증 검수', summary: 'certifications', statuses: [['pending', '대기'], ['approved', '승인'], ['rejected', '반려']] },
  { key: 'users', label: '계정 삭제', summary: null, statuses: [] },
];
const $ = id => document.getElementById(id);
let tab = TABS[0];

class AuthError extends Error {}

async function request(path, options) {
  const opts = options || {};
  const res = await fetch('/admin/' + path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sessionStorage.getItem('adminToken') || '') },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AuthError(json.message || '로그인이 필요합니다.');
  if (!res.ok) throw new Error(json.message || '요청에 실패했습니다.');
  return json.data;
}

// 사용자가 입력한 값은 textContent로만 넣는다
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showMessage(text, ok) {
  const node = $('message');
  node.textContent = text || '';
  node.className = ok ? 'ok' : '';
}

function handleError(error) {
  if (error instanceof AuthError) { logout(error.message); return; }
  showMessage(error.message);
}

function formatTime(value) {
  return new Date(value).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
}

function actionButton(label, className, confirmText, run) {
  const node = el('button', label, className);
  node.type = 'button';
  node.addEventListener('click', async () => {
    if (confirmText && !window.confirm(confirmText)) return;
    node.disabled = true;
    try {
      const message = await run();
      showMessage(message, true);
      await Promise.all([load(true), loadSummary()]);
    } catch (e) {
      handleError(e);
      node.disabled = false;
    }
  });
  return node;
}

function head(tag, title, time, status) {
  const row = el('div', undefined, 'card-head');
  if (tag) row.append(el('span', tag, 'pill'));
  row.append(el('strong', title));
  if (status) row.append(el('span', STATUS_LABELS[status] || status, status === 'rejected' ? 'pill rejected' : status === 'pending' ? 'pill' : 'pill done'));
  if (time) row.append(el('time', formatTime(time)));
  return row;
}

function reportCard(r) {
  const card = el('article');
  card.append(head(TYPES[r.targetType], r.targetUserName, r.createdAt, r.status));
  card.append(el('div', '사유: ' + REASONS[r.reason] + (r.action ? ' · 조치: ' + ACTIONS[r.action] : ''), 'meta'));
  if (r.detail) card.append(el('div', '신고 내용: ' + r.detail, 'meta'));
  card.append(el('pre', r.content));
  const actions = el('div', undefined, 'actions');
  const post = (path, body) => request('reports/' + r.id + '/' + path, { method: 'POST', body: body }).then(d => d.message);
  if (r.status === 'pending') {
    for (const action of ALLOWED[r.targetType]) {
      actions.append(actionButton(ACTIONS[action], 'primary', ACTIONS[action] + ' 조치를 할까요?', () => post('resolve', { action: action })));
    }
    actions.append(actionButton('기각', '', '이 신고를 기각할까요?', () => post('reject')));
  } else if (r.action === 'hide_content' || r.action === 'suspend_user') {
    actions.append(actionButton('되돌리기', '', '조치를 되돌릴까요?', () => post('revert')));
  }
  if (actions.children.length) card.append(actions);
  return card;
}

function deleteRequestCard(r) {
  const card = el('article');
  card.append(head('리뷰 #' + r.reviewId, '★' + r.rating + ' · 요청자 ' + r.requesterName, r.requestedAt, r.status));
  card.append(el('pre', r.content || '(내용 없음)'));
  if (r.status === 'pending') {
    const actions = el('div', undefined, 'actions');
    const post = path => request('delete-requests/' + r.id + '/' + path, { method: 'POST' }).then(d => d.message);
    actions.append(actionButton('승인(리뷰 숨김)', 'primary', '리뷰를 숨길까요?', () => post('approve')));
    actions.append(actionButton('거절', '', '삭제 요청을 거절할까요?', () => post('reject')));
    card.append(actions);
  }
  return card;
}

function certificationCard(c) {
  const card = el('article');
  card.append(head(CERT_TYPES[c.type] || c.type, c.expertName, c.createdAt, c.status));
  if (c.rejectReason) card.append(el('div', '반려 사유: ' + c.rejectReason, 'meta'));
  if (/^https?:\\/\\//.test(c.fileUrl)) {
    const link = el('a', '제출 파일 열기', 'file-link');
    link.href = c.fileUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    card.append(link);
  }
  const actions = el('div', undefined, 'actions');
  const approve = label => actionButton(label, 'primary', '자격증을 승인할까요?', () => request('certifications/' + c.id + '/approve', { method: 'POST' }).then(d => d.message));
  const reject = label => actionButton(label, 'danger', undefined, () => {
    const reason = window.prompt('반려 사유를 입력하세요. 비워도 됩니다.');
    if (reason === null) return Promise.reject(new Error('취소했습니다.'));
    return request('certifications/' + c.id + '/reject', { method: 'POST', body: { reason: reason } }).then(d => d.message);
  });
  if (c.status === 'pending') { actions.append(approve('승인'), reject('반려')); }
  else if (c.status === 'approved') { actions.append(reject('반려로 변경')); }
  else { actions.append(approve('승인으로 변경')); }
  card.append(actions);
  return card;
}

function userCard(u) {
  const card = el('article');
  card.append(head(u.provider, '#' + u.id + ' ' + u.name, u.createdAt, u.isActive ? undefined : 'rejected'));
  card.append(el('div', u.email, 'meta'));
  const actions = el('div', undefined, 'actions');
  actions.append(actionButton('계정 삭제', 'danger', '본인 확인을 마쳤나요? 삭제한 계정은 복구할 수 없습니다.', () => request('users/' + u.id + '/delete', { method: 'POST' }).then(d => d.message)));
  card.append(actions);
  return card;
}

const RENDERERS = { reports: reportCard, 'delete-requests': deleteRequestCard, certifications: certificationCard, users: userCard };

async function load(keepMessage) {
  if (!keepMessage) showMessage('');
  $('count').textContent = '';
  if (tab.key === 'users' && !$('email').value) {
    $('list').replaceChildren(el('p', '삭제를 요청한 사람의 가입 이메일을 입력하세요.', 'empty'));
    return;
  }
  const query = tab.key === 'users' ? '?email=' + encodeURIComponent($('email').value) : '?status=' + $('status').value;
  try {
    const items = await request(tab.key + query);
    const cards = items.map(RENDERERS[tab.key]);
    $('count').textContent = items.length + '건';
    $('list').replaceChildren(...(cards.length ? cards : [el('p', '항목이 없습니다.', 'empty')]));
  } catch (e) {
    $('list').replaceChildren();
    handleError(e);
  }
}

async function loadSummary() {
  try {
    const summary = await request('summary');
    for (const t of TABS) {
      if (!t.summary) continue;
      const badge = document.querySelector('[data-tab="' + t.key + '"] .badge');
      badge.textContent = summary[t.summary];
      badge.hidden = !summary[t.summary];
    }
  } catch (e) {
    handleError(e);
  }
}

function selectTab(next) {
  tab = next;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === next.key));
  $('status').replaceChildren(...next.statuses.map(s => { const o = el('option', s[1]); o.value = s[0]; return o; }));
  $('status').hidden = next.key === 'users';
  $('search').hidden = next.key !== 'users';
  load();
}

function buildTabs() {
  $('tabs').replaceChildren(...TABS.map(t => {
    const b = el('button', t.label);
    b.type = 'button';
    b.dataset.tab = t.key;
    if (t.summary) { const badge = el('span', '0', 'badge'); badge.hidden = true; b.append(badge); }
    b.addEventListener('click', () => selectTab(t));
    return b;
  }));
}

function showApp() {
  $('login-view').hidden = true;
  $('app-view').hidden = false;
  $('who').textContent = sessionStorage.getItem('adminName') || '';
  buildTabs();
  selectTab(TABS[0]);
  loadSummary();
}

function logout(message) {
  sessionStorage.removeItem('adminToken');
  sessionStorage.removeItem('adminName');
  $('app-view').hidden = true;
  $('login-view').hidden = false;
  $('login-error').textContent = typeof message === 'string' ? message : '';
  $('password').value = '';
}

$('login').addEventListener('submit', async event => {
  event.preventDefault();
  $('login-error').textContent = '';
  const submit = $('login').querySelector('button');
  submit.disabled = true;
  try {
    const res = await fetch('/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: $('username').value, password: $('password').value }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.message || '로그인에 실패했습니다.');
    sessionStorage.setItem('adminToken', json.data.token);
    sessionStorage.setItem('adminName', json.data.displayName);
    $('password').value = '';
    showApp();
  } catch (e) {
    $('login-error').textContent = e.message;
  } finally {
    submit.disabled = false;
  }
});
$('logout').addEventListener('click', () => logout());
$('status').addEventListener('change', () => load());
$('search').addEventListener('submit', event => { event.preventDefault(); load(); });
if (sessionStorage.getItem('adminToken')) showApp();
`;
