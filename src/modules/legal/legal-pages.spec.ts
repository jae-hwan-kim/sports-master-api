import { hubPage } from './legal-pages';

describe('hubPage', () => {
  it('탭 4개와 관리자 링크를 보여준다', () => {
    const html = hubPage();
    for (const key of ['terms', 'privacy', 'account-deletion', 'support']) {
      expect(html).toContain(`href="/?tab=${key}"`);
    }
    expect(html).toContain('href="/admin"');
  });

  it('기본은 이용약관, tab 값에 맞는 문서를 보여준다', () => {
    expect(hubPage()).toContain('class="active" aria-current="page">이용약관');
    expect(hubPage('support')).toContain('class="active" aria-current="page">고객 지원');
    expect(hubPage('support')).toContain('고객 지원</h1>');
  });

  it('알 수 없는 tab 값은 기본 탭으로 처리한다', () => {
    expect(hubPage('<script>')).toContain('class="active" aria-current="page">이용약관');
    expect(hubPage('<script>')).not.toContain('<script>');
  });
});
