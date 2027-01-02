// 정책 6번 "한도 적용자" 목록의 한 줄. 결과 표(v_handicap_annual)의 capped 행에서 만들어 정책 페이지로 넘긴다.
// 정책 페이지의 CAPPED_MEMBERS 상수는 표를 읽기 전(또는 조회 실패 시) 보이는 p15 스냅샷이고,
// 표가 읽히면 이 함수로 만든 DB 값이 그 자리를 대신한다. 두 화면이 서로 다른 숫자를 보이지 않게 하는 장치다.

export interface CappedMember {
  name: string;
  /** 산정 증감 (한도 적용 전, 둘째 자리, 부호 포함) */
  before: string;
  /** 산정 증감 (한도 적용 후, 둘째 자리, 부호 포함) */
  after: string;
  /** 걸린 한도 */
  rule: string;
}

export interface CappedSource {
  member_name: string;
  raw_delta: number | null;
  final_delta: number | null;
  capped: boolean;
  low_sample: boolean;
}

const MINUS = '\u2212';

/** 둘째 자리 부호 표기 (+3.89, −2.40, 0.00). */
export function fmtSigned2(v: number): string {
  const t = Math.abs(v).toFixed(2);
  return v > 0 ? `+${t}` : v < 0 ? `${MINUS}${t}` : t;
}

/** 걸린 한도 이름. 표본 부족(가중 라운드 3.00 미만)은 연 한도가 아니라 ±1타 한도다. */
export function cappedRule(r: Pick<CappedSource, 'raw_delta' | 'low_sample'>): string {
  if (r.low_sample) return '표본 부족 ±1타';
  return (r.raw_delta ?? 0) < 0 ? '연 인하 2타' : '연 인상 3타';
}

const RULE_ORDER = ['연 인하 2타', '연 인상 3타', '표본 부족 ±1타'];

/** 결과 표 행 → 한도 적용자 목록. 순서는 한도 종류(6번 표 LIMITS 순) → 성명. 증감 값이 비면 뺀다. */
export function cappedMembersOf(rows: readonly CappedSource[]): CappedMember[] {
  return rows
    .filter((r) => r.capped && r.raw_delta !== null && r.final_delta !== null)
    .map((r) => ({
      name: r.member_name,
      before: fmtSigned2(r.raw_delta as number),
      after: fmtSigned2(r.final_delta as number),
      rule: cappedRule(r),
    }))
    .sort((a, b) => RULE_ORDER.indexOf(a.rule) - RULE_ORDER.indexOf(b.rule) || a.name.localeCompare(b.name, 'ko'));
}
