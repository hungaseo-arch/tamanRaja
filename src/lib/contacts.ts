/**
 * 로그인 전 화면에 안내하는 PIN 초기화 담당 관리자 이름.
 *
 * 로그인 전에는 회원 명단 RPC(관리자 등급 포함)를 읽을 수 없어 화면에 고정 문구로 둔다.
 * 관리자가 바뀌면 이 목록 하나만 고친다(회원 관리 화면의 등급 변경과 함께 갱신).
 */
export const PIN_RESET_ADMINS: readonly string[] = ['서종환', '조학영'];

/** "관리자(서종환·조학영)" 형태. 목록이 비면 "관리자" 만. */
export function pinResetContactLabel(names: readonly string[] = PIN_RESET_ADMINS): string {
  return names.length > 0 ? `관리자(${names.join('·')})` : '관리자';
}
