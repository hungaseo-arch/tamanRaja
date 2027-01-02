// save_meeting_results 가 돌려주는 거절 사유(서버 문장)를 개조식 + 다음 행동으로 바꾼다.
// 서버 문구(supabase/migrations/*_save_meeting_results.sql)가 바뀌어 맞는 규칙이 없으면
// null 을 돌려주고, 부르는 쪽이 describeError 결과(서버 원문 또는 일반 안내)를 그대로 쓴다.
// 규칙마다 실제 서버 문장으로 테스트를 고정해 두었다(MonthlyTable.static.test.ts).
// 아래쪽에는 저장 확인 창·저장 줄 공용 판정(삭제 인원·시상 충돌·주의 요약)도 둔다(saveErrors.test.ts).
// 실패 뒤 입력을 살리는 복구 경로. 저장 줄 둘째 줄과 버튼이 이 값으로 갈린다.
// - retry  : 입력을 고쳐 그대로 다시 저장
// - reload : 화면 안에서 최신 기록만 다시 불러온 뒤 저장(입력값 유지). 새로고침은 입력을 지우므로 권하지 않는다
// - relogin: 다시 로그인해야 함. 로그인하면 입력이 지워지므로 먼저 입력값을 옮겨 두라고 적는다
// - blocked: 이 편집으로는 저장할 수 없음(수정 기한 지남·전월 Host). 취소하면 입력이 지워지므로 먼저 복사해 두라고 적는다
// - unlock : 수정 기한 지남(관리자). 입력을 그대로 둔 채 저장 줄에서 잠금 해제 사유만 적고 다시 저장한다
// relogin·blocked 는 저장 줄의 '입력값 복사'(MonthlyTable copyInput)로 입력을 글자로 옮겨 둔다. 손으로 옮겨 적지 않는다.
export type SaveRecovery = 'retry' | 'reload' | 'relogin' | 'blocked' | 'unlock';

export const SAVE_ERROR_RULES: { pattern: RegExp; text: (m: RegExpMatchArray) => string; recovery: SaveRecovery }[] = [
  { pattern: /연월 형식이 올바르지 않습니다/, text: () => '조회 중인 달 정보 오류 · 최신 기록 불러온 뒤 다시 저장', recovery: 'reload' },
  { pattern: /저장할 회원 행이 없습니다/, text: () => '저장할 회원 없음 · 최신 기록 불러온 뒤 다시 저장', recovery: 'reload' },
  { pattern: /경기일을 입력/, text: () => '모임일 없음 · 모임일 입력 후 다시 저장', recovery: 'retry' },
  { pattern: /저장할 권한이 없습니다/, text: () => '저장 권한 없음(관리자·전월 Host 한정) · 로그인 계정 확인 필요', recovery: 'relogin' },
  { pattern: /스코어는 (-?\d+)~(-?\d+) 사이의 정수여야 합니다\s*[—-]\s*(.+)$/, text: (m) => `스코어 범위 오류(${m[1]}~${m[2]} 정수) · 확인할 회원 ${m[3].trim()}`, recovery: 'retry' },
  { pattern: /당월 핸디가 없는 회원이 있어 저장할 수 없습니다\s*[—-]\s*([^.]+)/, text: (m) => `당월 핸디 없는 회원(${m[1].trim()}) · 직전 달 결과 저장 후 다시 저장`, recovery: 'retry' },
  { pattern: /Host 는 한 명만/, text: () => 'Host 중복 지정 · 한 명만 남긴 뒤 다시 저장', recovery: 'retry' },
  { pattern: /Host 지정이 결과 표와 맞지 않습니다/, text: () => 'Host 지정이 최신 기록과 다름 · 최신 기록 불러온 뒤 다시 저장', recovery: 'reload' },
  { pattern: /회원 행이 비었거나/, text: () => '회원 목록이 최신과 다름 · 최신 기록 불러온 뒤 다시 저장', recovery: 'reload' },
  { pattern: /조는 1등조·2등조/, text: () => '결과조 값 오류 · 1등조·2등조 중 선택 후 다시 저장', recovery: 'retry' },
  { pattern: /시상은 Winner·Medalist·Host/, text: () => '시상 값 오류 · Winner·Medalist·Host 중 선택 후 다시 저장', recovery: 'retry' },
  // 20270102000100_p22 배제 제약. RPC 안에서 나는 제약 위반이라 서버 문장 대신 제약 이름으로 맞춘다.
  { pattern: /meeting_results_single_award/, text: () => 'Winner·Medalist 중복 · 월 1명만 남긴 뒤 다시 저장', recovery: 'retry' },
];

export function mapSaveError(text: string): { text: string; recovery: SaveRecovery } | null {
  for (const rule of SAVE_ERROR_RULES) {
    const m = text.match(rule.pattern);
    if (m) return { text: rule.text(m), recovery: rule.recovery };
  }
  return null;
}

export function mapSaveErrorText(text: string): string | null {
  return mapSaveError(text)?.text ?? null;
}

// 저장 줄 둘째 줄(복구 안내). 첫 줄의 다음 행동과 어긋나지 않게 복구 경로마다 한 벌이다.
// 어느 경우에도 입력이 지워지는 행동(새로고침·재로그인)을 먼저 권하지 않는다.
export const SAVE_RECOVERY_TEXT: Record<SaveRecovery, string> = {
  retry: '입력값 그대로 유지 · 확인 후 다시 저장',
  reload: "입력값 그대로 유지 · '최신 기록 불러오기'로 최신 기록만 다시 받기",
  relogin: "다시 로그인하면 입력 삭제 · '입력값 복사' 후 화면 위 계정(로그인) 버튼으로 다시 로그인",
  blocked: "다시 저장해도 같은 결과 · 취소하면 입력 삭제 · '입력값 복사' 후 취소",
  unlock: "입력값 그대로 유지 · '잠금 해제 후 저장'으로 사유 기록 후 다시 저장",
};

// ── 저장 확인 창·저장 줄 공용 판정 ─────────────────────────────────────────────
// 화면 상태에 의존하지 않는 순수 함수로 두어 단위 테스트로 기준을 고정한다(saveErrors.test.ts).

// 확인 창 한 줄. 기록이 지워지는 줄은 danger 로 표시해 오류색으로 그린다.
// section : 확인 창 안 묶음 소제목(주의·결과·변경). 줄이 많을 때 한 목록으로 섞이지 않게 나눈다.
export type ConfirmLine = string | { text: string; danger: true } | { text: string; section: true };

// 확인 창에 삭제(위험) 줄이 있는지. 문자열이 아닌 줄이라는 모양이 아니라 danger 뜻으로 판정한다.
export function hasDangerLine(lines: readonly ConfirmLine[]): boolean {
  return lines.some((l) => typeof l !== 'string' && 'danger' in l && l.danger === true);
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

// 서버 스코어가 있던 회원 중 이번 저장으로 값이 바뀌는 회원(이전→새 값).
// 저장 확인 창에서 '무엇이 바뀌는지'를 회원 단위로 보여 준다. 지워지는 회원은 droppedScores 가 맡는다.
// 숫자로 읽히지 않는 입력은 저장 전에 막히므로 여기서는 건너뛴다.
export function changedScores(
  rows: readonly { member_id: string; member_name: string; score: number | null }[],
  localScores: Readonly<Record<string, string | undefined>>,
): string[] {
  return rows.flatMap((row) => {
    const next = localScores[row.member_id]?.trim();
    if (row.score === null || !next) return [];
    const n = Number(next);
    if (!Number.isFinite(n) || n === row.score) return [];
    return [`${row.member_name} ${row.score}→${n}`];
  });
}

// 다른 회원이 이 시상을 직접 지정으로 갖고 있는지. 복원 판정(restoreCleared)과 미복원 안내가
// 이 한 함수를 같이 쓴다. 자동 계산 시상은 세지 않는다 — 직접 지정은 자동값을 밀어내므로
// 자동 계산으로 다른 회원에게 간 시상은 복원을 막지 않는다.
// 그 회원의 직접 지정이 나중에 풀리면(지정 해제·다른 시상) 안내도 사라진다.
export function rankHeldByOther(
  memberId: string,
  rank: string | undefined,
  localRanks: Readonly<Record<string, string | undefined>>,
  manualRanks: Readonly<Record<string, boolean | undefined>>,
): boolean {
  if (!rank) return false;
  return Object.keys(manualRanks).some((id) => id !== memberId && !!manualRanks[id] && localRanks[id] === rank);
}

// 참석으로 표시됐는데 스코어가 없는 회원. 응답만 '참석'이고 실제로 오지 않았을 수 있다.
// 스코어를 한 명도 넣지 않은 동안(모임 전 날짜·골프장만 정하는 중)은 전원이 해당하므로 세지 않는다.
// 서버에 스코어가 있던 회원은 droppedScores('스코어 지움')가 따로 세므로 여기서 뺀다 —
// 같은 사람이 저장 줄·확인 창에 두 문제로 두 번 나오지 않게.
export function attendedNoScore<R extends { member_id: string; member_name: string; score: number | null }>(
  rows: readonly R[],
  localScores: Readonly<Record<string, string | undefined>>,
  localAttendance: Readonly<Record<string, boolean | null | undefined>>,
): string[] {
  const has = (id: string): boolean => !!localScores[id]?.trim();
  if (!rows.some((row) => has(row.member_id))) return [];
  return rows
    .filter((row) => localAttendance[row.member_id] === true && !has(row.member_id) && row.score === null)
    .map((row) => row.member_name);
}

// 저장 줄 주의 요약. 좁은 화면에서 저장 줄이 늘면 편집 표가 줄어 가장 중요한 1건 + "외 N건"만 보인다.
// notices 는 중요도 순. full 은 낭독용 전체 문장이고, 같은 내용은 저장 확인 창에도 모두 나온다.
export function summarizeNotices(notices: readonly string[]): { brief: string; full: string } {
  if (notices.length === 0) return { brief: '', full: '' };
  const rest = notices.length - 1;
  return {
    brief: rest > 0 ? `${notices[0]} 외 ${rest}건` : notices[0],
    full: notices.join(' · '),
  };
}

// 스코어 범위 오류 문구. 평소 힌트와 저장 시도 뒤 문구가 같은 한 벌이다.
export function scoreRangeText(min: number, max: number, names: readonly string[]): string {
  return `스코어 범위 오류(오버파 ${min}~${max} 정수, 총타수 아님): ${names.join(', ')}`;
}

// 당월 핸디 없는 회원 안내. 치르기 전 달에서 직전 달 결과가 아직 저장되지 않았으면 전원이 해당한다 —
// 이름 20여 개를 빨강으로 나열하면 개인 문제로 읽힌다. 전원이면 원인(직전 달 결과 저장 뒤 산정) 한 줄로 묶고,
// 일부면 이름을 적는다. 저장은 그대로 막는다(서버 save_meeting_results no_handicap 이 거절한다).
// prevLabel: 직전 달 표기(예: '2026년 12월'). bar 는 저장 줄 한 줄용 짧은 문구.
export function missingHcText(
  names: readonly string[],
  total: number,
  prevLabel: string,
): { text: string; bar: string; all: boolean } {
  if (names.length === 0) return { text: '', bar: '', all: false };
  const all = total > 0 && names.length >= total;
  if (all) {
    return {
      text: `저장 불가 · 당월 핸디 산정 전(전원 ${names.length}명) · ${prevLabel} 결과 저장 뒤 자동 산정`,
      bar: `${prevLabel} 결과 저장 전 · 저장 불가`,
      all,
    };
  }
  return {
    text: `당월 핸디 없는 회원 ${names.length}명(${names.join(', ')}) · ${prevLabel} 결과 저장 후 저장 가능`,
    bar: '당월 핸디 없어 저장 불가',
    all,
  };
}

// 직전 달 표기. 'YYYY-MM' → 'YYYY년 M월'. 형식이 어긋나면 '직전 달'.
export function prevMonthLabel(yearMonth: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!m) return '직전 달';
  let y = Number(m[1]);
  let mo = Number(m[2]) - 1;
  if (mo === 0) { y -= 1; mo = 12; }
  return `${y}년 ${mo}월`;
}
