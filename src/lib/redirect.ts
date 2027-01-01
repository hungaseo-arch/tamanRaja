/**
 * 로그인 뒤 돌아갈 주소(?redirect=)를 검사한다. 단톡방 링크로 연간 랭킹·참석 확인에
 * 들어왔다가 로그인하면 월간 기록이 아니라 그 화면으로 돌려보내기 위해 쓴다.
 *
 * 주소창에서 마음대로 바꿀 수 있는 값이라 앱 안의 로그인 필요 화면만 받는다.
 * 바깥 주소('//evil.example', 'https:...')나 없는 경로는 null.
 */
export function safeRedirect(raw: unknown, allowedPaths: ReadonlySet<string>): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return null;
  const path = raw.split(/[?#]/)[0];
  return allowedPaths.has(path) ? raw : null;
}
