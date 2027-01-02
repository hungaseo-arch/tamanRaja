// save_meeting_results 가 돌려주는 거절 사유(서버 문장)를 개조식 + 다음 행동으로 바꾼다.
// 서버 문구(supabase/migrations/*_save_meeting_results.sql)가 바뀌어 맞는 규칙이 없으면
// null 을 돌려주고, 부르는 쪽이 describeError 결과(서버 원문 또는 일반 안내)를 그대로 쓴다.
// 규칙마다 실제 서버 문장으로 테스트를 고정해 두었다(MonthlyTable.static.test.ts).
export const SAVE_ERROR_RULES: { pattern: RegExp; text: (m: RegExpMatchArray) => string }[] = [
  { pattern: /연월 형식이 올바르지 않습니다/, text: () => '조회 중인 달 정보 오류 · 새로고침 후 다시 입력' },
  { pattern: /저장할 회원 행이 없습니다/, text: () => '저장할 회원 없음 · 새로고침 후 다시 입력' },
  { pattern: /경기일을 입력/, text: () => '경기일 없음 · 모임 날짜 입력 후 다시 저장' },
  { pattern: /저장할 권한이 없습니다/, text: () => '저장 권한 없음(관리자·전월 Host 한정) · 다시 로그인 후 시도' },
  { pattern: /스코어는 (-?\d+)~(-?\d+) 사이의 정수여야 합니다\s*[—-]\s*(.+)$/, text: (m) => `스코어 범위 오류(${m[1]}~${m[2]} 정수) · 확인할 회원 ${m[3].trim()}` },
  { pattern: /당월 핸디가 없는 회원이 있어 저장할 수 없습니다\s*[—-]\s*([^.]+)/, text: (m) => `당월 핸디 없는 회원(${m[1].trim()}) · 직전 달 결과 저장 후 다시 저장` },
  { pattern: /Host 는 한 명만/, text: () => 'Host 중복 지정 · 한 명만 남긴 뒤 다시 저장' },
  { pattern: /Host 지정이 결과 표와 맞지 않습니다/, text: () => 'Host 지정이 최신 기록과 다름 · 새로고침 후 다시 입력' },
  { pattern: /회원 행이 비었거나/, text: () => '회원 목록이 최신과 다름 · 새로고침 후 다시 입력' },
  { pattern: /조는 1등조·2등조/, text: () => '결과조 값 오류 · 1등조·2등조 중 선택 후 다시 저장' },
  { pattern: /시상은 Winner·Medalist·Host/, text: () => '시상 값 오류 · Winner·Medalist·Host 중 선택 후 다시 저장' },
];

export function mapSaveErrorText(text: string): string | null {
  for (const rule of SAVE_ERROR_RULES) {
    const m = text.match(rule.pattern);
    if (m) return rule.text(m);
  }
  return null;
}

// ── 저장 확인 창·저장 줄 공용 판정 ─────────────────────────────────────────────
// 화면 상태에 의존하지 않는 순수 함수로 두어 단위 테스트로 기준을 고정한다(saveErrors.test.ts).

// 확인 창 한 줄. 기록이 지워지는 줄은 danger 로 표시해 오류색으로 그린다.
export type ConfirmLine = string | { text: string; danger: true };

// 확인 창에 삭제(위험) 줄이 있는지. 문자열이 아닌 줄이라는 모양이 아니라 danger 뜻으로 판정한다.
export function hasDangerLine(lines: readonly ConfirmLine[]): boolean {
  return lines.some((l) => typeof l !== 'string' && l.danger === true);
}

// 서버에 저장된 스코어가 이번 저장으로 실제로 지워지는 회원.
// 새로 입력만 하고 저장하지 않은 스코어를 비우는 것은 삭제가 아니다(서버 기록이 없다).
// 저장 줄의 인원과 확인 창의 인원이 이 한 함수를 같이 쓴다.
export interface DroppedScore { memberId: string; name: string; reason: '불참 전환' | '스코어 지움' }
export function droppedScores(
  rows: readonly { member_id: string; member_name: string; score: number | null }[],
  localScores: Readonly<Record<string, string | undefined>>,
  localAttendance: Readonly<Record<string, boolean | null | undefined>>,
): DroppedScore[] {
  return rows
    .filter((row) => row.score !== null && !localScores[row.member_id]?.trim())
    .map((row) => ({
      memberId: row.member_id,
      name: row.member_name,
      reason: localAttendance[row.member_id] === true ? '스코어 지움' : '불참 전환',
    }));
}

// 참석으로 되돌릴 때 되살리지 못한 시상이 지금도 다른 회원에게 가 있는지.
// 그 회원의 시상이 나중에 풀리면(직접 지정 해제·자동 계산 변경) 안내도 사라져야 한다.
export function rankHeldByOther(
  memberId: string,
  rank: string | undefined,
  localRanks: Readonly<Record<string, string | undefined>>,
): boolean {
  if (!rank) return false;
  return Object.keys(localRanks).some((id) => id !== memberId && localRanks[id] === rank);
}
