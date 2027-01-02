import { reactive, ref } from 'vue';
import { supabase } from '@/lib/supabase';
import { syncAttendanceFromDB } from '@/composables/useAttendance';
import { describeError } from '@/lib/errors';
import { resetHistory } from '@/data/history';
import { assignRanks, countPlayedMeetings, DEFAULT_RANK_BASIS, minRoundsFor, ranksFromRounds, type MemberRound } from '@/lib/ranking';
import type {
  Member,
  Meeting,
  MonthlyHandicap,
  MeetingResult,
  MonthlyRow,
  ResultGroup,
  YearlySummary,
} from '@/lib/index';

// ── 휴면 회원: 해당 year_month 이후 대시보드·랭킹에서 제외 ──────────────────
// 시작월은 members.dormant_from 에서 온다. 예전에는 여기 상수로 박혀 있어
// 회원 한 명이 쉬는 것을 배포로만 반영할 수 있었고, 서버 집계(yearly_ranking)
// 와 규칙이 갈릴 수밖에 없었다.
function isActive(memberName: string, yearMonth: string): boolean {
  const from = MEMBERS.find((m) => m.name === memberName)?.dormant_from;
  return !from || yearMonth < from;
}

// 현재(오늘 기준) 휴면 여부 — 로그인 목록 등에서 제외 판단에 사용
export function isDormantNow(memberName: string): boolean {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return !isActive(memberName, ym);
}

// ── Reactive arrays (Supabase에서 로드 후 채워짐) ────────────────────────────
export const MEMBERS: Member[] = reactive([]);
export const GOLF_COURSES: { id: string; name: string }[] = reactive([]);
export const MEETINGS: Meeting[] = reactive([]);
export const MONTHLY_HANDICAPS: MonthlyHandicap[] = reactive([]);
export const MEETING_RESULTS: MeetingResult[] = reactive([]);

/**
 * 코드 배포 없이 바꿔야 하는 화면 문구 (public.app_settings).
 * 값이 없으면 빈 문자열이라 화면에서 v-if 로 그냥 사라진다 — 테이블이
 * 아직 없는 서버에 새 프런트를 먼저 올려도 깨지지 않게 하려는 것이다.
 */
export const SETTINGS: Record<string, string> = reactive({});

export function setting(key: string): string {
  return SETTINGS[key] ?? '';
}

export const dataLoading = ref(false);
export const dataInitialized = ref(false);
export const dataError = ref<string | null>(null);
export const membersLoading = ref(false);

function fill<T>(arr: T[], items: T[]): void {
  arr.splice(0, arr.length, ...items);
}

const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

/**
 * 조회 하한 (P1-2). 지금은 2026년 데이터뿐이라 실질적으로 전량이지만,
 * 해가 쌓여도 전송량이 무한정 늘지 않게 막아둔다. 2년 치를 가져오는 이유:
 * resolveHandicap() 이 "직전 기록"으로 폴백하고, 나의 기록/연간 랭킹이
 * 이전 연도를 참조할 수 있기 때문에 선택 월만 가져오면 계산이 깨진다.
 */
function defaultFromYearMonth(): string {
  return `${recordsFromYear()}-01`;
}

/** 위 조회 창의 첫 해. 이보다 앞선 해는 data/history.ts(전 기간 읽기 전용)에서 읽는다. */
export function recordsFromYear(now: Date = new Date()): string {
  return String(now.getFullYear() - 2);
}

/** 그 해 경기별 기록(MEETING_RESULTS·MONTHLY_HANDICAPS)이 조회 창 안에 있는지. 기준핸디·월간 누적 순위는 이 해만 셀 수 있다. */
export function isInRecordsWindow(year: string, now: Date = new Date()): boolean {
  return year >= recordsFromYear(now);
}

// ── 조회 창 밖 해의 순위 근거 (21차, 2027-01-02) ─────────────────────────────
// 참석 기준(치른 경기의 50%)의 분모는 경기별 참석·스코어로 센다. 조회 창 밖의 해는
// 그 기록이 처음 조회에 없어 예전에는 순위를 통째로 막았고, 해가 바뀌면 확정된
// 지난 시즌 순위까지 '순위 미산정'으로 넘어갔다. 그런 해는 고를 때 그해 경기별
// 참석·스코어 세 열만 v_meeting_scores 에서 따로 받아 같은 규칙으로 센다.
// 창 밖 해는 편집 경로가 없어 기록 저장 뒤 재조회(_fetchAll)에도 값이 바뀌지 않으므로
// 비우지 않는다 (받아 둔 순위가 재조회마다 미산정으로 깜빡이지 않게). 로그아웃 때만 비운다.
export interface RankingResultRow {
  meeting_id: string;
  attended: boolean;
  score: number | null;
}
const ARCHIVE_BASIS: Record<string, RankingResultRow[]> = reactive({});
const ARCHIVE_BASIS_LOADING: Record<string, boolean> = reactive({});
const ARCHIVE_BASIS_ERROR: Record<string, string> = reactive({});
const archiveBasisInflight: Record<string, Promise<void>> = {};
let archiveBasisEpoch = 0;

/**
 * 연간 랭킹의 참석 기준(치른 경기의 50%)을 이 해에 대해 셀 수 있는지.
 * 조회 창 안의 해는 늘 가능. 창 밖의 해는 loadRankingBasis() 로 근거를 받은 뒤에 가능하다.
 * 근거 없이 매기면 분모가 0 이 되어 1회 참석자까지 전원 순위를 받는다.
 */
export function isRankingBasisAvailable(year: string, now: Date = new Date()): boolean {
  return isInRecordsWindow(year, now) || ARCHIVE_BASIS[year] !== undefined;
}

/** 치른 경기 수를 셀 때 쓰는 그해 경기별 결과. 창 안은 MEETING_RESULTS, 창 밖은 따로 받은 근거. */
export function rankingResultsFor(year: string, now: Date = new Date()): readonly RankingResultRow[] {
  if (isInRecordsWindow(year, now)) return MEETING_RESULTS;
  return ARCHIVE_BASIS[year] ?? [];
}

/** 창 밖 해의 근거를 받는 중인지. */
export function isRankingBasisLoading(year: string): boolean {
  return !!year && ARCHIVE_BASIS_LOADING[year] === true;
}

/** 창 밖 해의 근거 받기 실패 원인. 없으면 null. */
export function getRankingBasisError(year: string): string | null {
  return (year && ARCHIVE_BASIS_ERROR[year]) || null;
}

/** 창 밖 해인데 아직 근거가 없고 실패도 아닌 상태 (받는 중이거나 곧 받을 해). */
export function isRankingBasisPending(year: string, now: Date = new Date()): boolean {
  return !!year && !isRankingBasisAvailable(year, now) && !getRankingBasisError(year);
}

/** 조회 창 밖 해의 순위 근거를 받는다. 창 안의 해·이미 받은 해는 바로 끝난다. */
export function loadRankingBasis(year: string, reload = false, now: Date = new Date()): Promise<void> {
  if (!year || isInRecordsWindow(year, now)) return Promise.resolve();
  if (!reload && ARCHIVE_BASIS[year] !== undefined) return Promise.resolve();
  const running = archiveBasisInflight[year];
  if (running) return running;
  const epoch = archiveBasisEpoch;
  ARCHIVE_BASIS_LOADING[year] = true;
  delete ARCHIVE_BASIS_ERROR[year];
  const p = (async () => {
    try {
      const { data, error } = await supabase
        .from('v_meeting_scores')
        .select('meeting_id, attended, gross_over')
        .eq('year', Number(year));
      if (epoch !== archiveBasisEpoch) return;
      if (error) throw new Error(error.message);
      ARCHIVE_BASIS[year] = ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
        meeting_id: String(r.meeting_id),
        attended: r.attended === true,
        score: r.gross_over === null || r.gross_over === undefined ? null : Number(r.gross_over),
      }));
    } catch (err) {
      if (epoch === archiveBasisEpoch) ARCHIVE_BASIS_ERROR[year] = describeError(err, '순위 근거 불러오기 실패');
    } finally {
      if (epoch === archiveBasisEpoch) delete ARCHIVE_BASIS_LOADING[year];
    }
  })();
  const tracked: Promise<void> = p.finally(() => {
    if (archiveBasisInflight[year] === tracked) delete archiveBasisInflight[year];
  });
  archiveBasisInflight[year] = tracked;
  return tracked;
}

function resetRankingBasis(): void {
  archiveBasisEpoch += 1;
  for (const key of Object.keys(ARCHIVE_BASIS)) delete ARCHIVE_BASIS[key];
  for (const key of Object.keys(ARCHIVE_BASIS_LOADING)) delete ARCHIVE_BASIS_LOADING[key];
  for (const key of Object.keys(ARCHIVE_BASIS_ERROR)) delete ARCHIVE_BASIS_ERROR[key];
  for (const key of Object.keys(archiveBasisInflight)) delete archiveBasisInflight[key];
}

/**
 * 로그인 화면용 최소 조회. 회원 목록(id, name) 외에는 아무것도 요청하지 않는다.
 * 나머지 테이블은 세션이 생긴 뒤 loadData() 가 가져온다.
 */
export async function loadMembers(): Promise<void> {
  if (MEMBERS.length > 0 || membersLoading.value) return;
  membersLoading.value = true;
  try {
    // 세션 없이 members 테이블을 읽지 않는다 (5-4). login_members() 는 지금
    // 현역인 회원의 id, name 만 돌려준다 — 휴면 회원·dormant_from 은 로그인 뒤
    // loadData() 가 채운다.
    const { data, error } = await supabase.rpc('login_members');
    if (error) throw new Error(error.message);
    fillMembers(data ?? []);
  } catch (err) {
    dataError.value = describeError(err, '회원 목록 불러오기 실패');
  } finally {
    membersLoading.value = false;
  }
}

/** 로그아웃 시 캐시를 비운다. 다음 로그인 때 다시 채워진다. */
export function clearData(): void {
  fill(GOLF_COURSES, []);
  fill(MEETINGS, []);
  fill(MONTHLY_HANDICAPS, []);
  fill(MEETING_RESULTS, []);
  for (const key of Object.keys(SETTINGS)) delete SETTINGS[key];
  resetYearlyRanking();
  resetRankingBasis();
  resetHistory();
  dataInitialized.value = false;
  dataError.value = null;
}

function fillMembers(rows: { id: unknown; name: unknown; dormant_from?: unknown }[]): void {
  fill(
    MEMBERS,
    rows
      .map((m) => ({
        id: String(m.id),
        name: m.name as string,
        display_order: m.id as number,
        dormant_from: (m.dormant_from as string | null) ?? null,
      }))
      .sort((a, b) => a.display_order - b.display_order)
  );
}

/**
 * 기본값이 1인 이유: postgrest-js 가 이미 요청 단위로 3회(1s·2s·4s 백오프)
 * 재시도한다. 여기서 또 감싸면 재시도가 곱해져 실패 화면이 뜨기까지 26초가
 * 걸린다 — 그동안 사용자는 골격만 본다. 재시도는 아래 계층에 맡기고,
 * 이 층은 "안 되면 빨리 알리고 다시 시도 버튼을 준다"만 한다.
 */
export async function loadData(retries = 1): Promise<void> {
  if (dataLoading.value) return;
  dataLoading.value = true;
  dataError.value = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await _fetchAll();
      dataLoading.value = false;
      dataInitialized.value = true;
      return;
    } catch (err) {
      if (attempt < retries) {
        await delay(1500 * attempt);
      } else {
        dataError.value = describeError(err, '데이터 불러오기 실패');
      }
    }
  }
  dataLoading.value = false;
}

async function _fetchAll(): Promise<void> {
  const from = defaultFromYearMonth();

  // 기록을 다시 받으므로 서버 집계 캐시는 낡은 값으로 표시한다 (저장 직후 재조회 포함).
  // 값은 지우지 않는다. 지우면 랭킹 표·평균 카드가 '표 유지 + 받는 중' 대신 첫 로드 골격으로 바뀐다.
  markYearlyRankingStale();
  resetHistory();
  yearlyRankingVersion.value += 1;

  const [
      { data: courses, error: e1 },
      { data: meetings, error: e2 },
      { data: handicaps, error: e3 },
      { data: results, error: e4 },
      { data: members, error: e5 },
      { data: attendances },
      { data: settings },
    ] = await Promise.all([
      supabase.from('golf_courses').select('id, name'),
      // 모임만 전 기간을 받는다. 53행짜리 목차라 전송량이 거의 없고, 연도
      // 탭과 월 드롭다운이 "어떤 달에 모임이 있었나"를 알아야 만들어진다.
      // 기록(핸디·성적)은 아래처럼 최근 2년으로 계속 묶어 둔다.
      supabase
        .from('meetings')
        .select('id, year_month, meeting_date, course_id, host_member_id, notes'),
      supabase
        .from('monthly_handicaps')
        .select('id, member_id, year_month, std_hc, app_hc, next_hc')
        .gte('year_month', from),
      // meeting_results 에는 year_month 가 없어 meetings 를 통해 범위를 건다
      // (meeting_results_meeting_id_fkey 로 임베드 필터가 가능).
      supabase
        .from('meeting_results')
        .select('id, meeting_id, member_id, attended, score, result_group, result_rank, note, meetings!inner(year_month)')
        .gte('meetings.year_month', from),
      supabase.from('members').select('id, name, dormant_from'),
      supabase
        .from('attendance_confirmations')
        .select('year_month, member_id, attending')
        .gte('year_month', from),
      // 오류를 받지 않는다. 테이블이 아직 없는 서버(프런트 선배포)에서도
      // 나머지 화면이 그대로 떠야 한다 — 문구 하나 때문에 기록이 안 보이면
      // 바꾼 보람이 없다.
      supabase.from('app_settings').select('key, value'),
    ]);

    const firstError = e1 ?? e2 ?? e3 ?? e4 ?? e5;
    if (firstError) throw new Error(firstError.message);

    // golf_courses
    fill(GOLF_COURSES, (courses ?? []).map((c) => ({
      id: String(c.id),
      name: c.name as string,
    })));

    // meetings: DB의 course_id → 내부 golf_course_id로 매핑
    fill(
      MEETINGS,
      (meetings ?? [])
        .map((m) => ({
          id: String(m.id),
          year_month: m.year_month as string,
          meeting_date: m.meeting_date as string,
          golf_course_id: String((m as { course_id: unknown }).course_id),
          host_member_id: m.host_member_id ? String(m.host_member_id) : '',
          notes: (m.notes as string | null) ?? null,
        }))
        .sort((a, b) => new Date(a.meeting_date).getTime() - new Date(b.meeting_date).getTime())
    );

    // members — PIN 은 어디에서도 프런트엔드로 내려오지 않는다.
    fillMembers(members ?? []);

    // monthly_handicaps
    fill(
      MONTHLY_HANDICAPS,
      (handicaps ?? []).map((h) => ({
        id: String(h.id),
        member_id: String(h.member_id),
        year_month: h.year_month as string,
        std_hc: h.std_hc as number,
        app_hc: h.app_hc as number,
        next_hc: (h.next_hc as number | null) ?? null,
      }))
    );

    // meeting_results
    fill(
      MEETING_RESULTS,
      (results ?? []).map((r) => ({
        id: String(r.id),
        meeting_id: String(r.meeting_id),
        member_id: String(r.member_id),
        attended: r.attended as boolean,
        score: r.score as number | null,
        result_group: (r.result_group ?? null) as MeetingResult['result_group'],
        result_rank: (r.result_rank ?? null) as MeetingResult['result_rank'],
        note: (r.note as string | null) ?? null,
      }))
    );

    for (const key of Object.keys(SETTINGS)) delete SETTINGS[key];
    for (const s of settings ?? []) SETTINGS[s.key as string] = String(s.value ?? '');

    syncAttendanceFromDB(
      (attendances ?? []).map((a) => ({
        year_month: a.year_month as string,
        member_id: (a as { member_id: number }).member_id,
        attending: (a.attending as boolean | null) ?? null,
      }))
    );
}

// ── 핸디캡 해석 ───────────────────────────────────────────────────────────────
// 해당 월 핸디 레코드가 없으면 직전 달의 next_hc를 당월 핸디로 사용한다.
// (월간/연간/나의기록 모두 동일 규칙을 쓰기 위한 단일 소스)
//
// 폴백의 근거인 직전 달 next_hc 는 그 달 스코어가 입력돼야 정해진다. 아직
// 비어 있으면 당월 적용 핸디를 알 수 없으므로 app_hc 는 null 이다. 이 값을
// 그대로 빼면 JS 는 null 을 0 으로 바꿔 "핸디 0" 으로 계산해 버리므로,
// 받는 쪽은 반드시 null 을 확인하고 Net 계산에서 빼야 한다.
// (서버 yearly_ranking 도 app_hc is not null 인 라운드만 집계한다)

/** 그 달의 직전 달. 1월이면 전해 12월. */
function prevYearMonth(yearMonth: string): string {
  const [yr, mo] = yearMonth.split('-');
  const prev = parseInt(mo, 10) - 1;
  return prev === 0
    ? `${parseInt(yr, 10) - 1}-12`
    : `${yr}-${String(prev).padStart(2, '0')}`;
}

/**
 * 그 달 결과가 확정됐는가. 모임은 잡혀 있는데 스코어가 한 명도 입력되지
 * 않았으면 아직 치르지 않았거나 입력 전이다.
 *
 * monthly_handicaps 에는 아직 치르지 않은 달의 next_hc·app_hc 가 미리 채워져
 * 들어오는 경우가 있다. 그대로 보여 주면 9월 스코어가 하나도 없는데 9월
 * 차월 핸디와 10월 당월 핸디가 정해진 것처럼 보인다. 값이 있어도 근거가 될
 * 결과가 없으면 미정으로 다룬다.
 *
 * 모임 자체가 없던 달은 핸디가 그대로 다음 달로 넘어가므로 확정으로 본다.
 * 판정은 회원별이 아니라 달 단위다 — 불참한 사람은 스코어가 없을 뿐 그 달
 * 결과는 나왔고, 회원별로 보면 불참한 달마다 다음 달 핸디가 사라진다.
 */
function isMonthSettled(yearMonth: string): boolean {
  const meeting = MEETINGS.find((m) => m.year_month === yearMonth);
  if (!meeting) return true;
  const results = MEETING_RESULTS.filter((r) => r.meeting_id === meeting.id);
  // 결과 행이 하나도 없으면 조회 범위(최근 2년) 밖의 오래된 달이다. 판단할
  // 근거가 없는 것이지 미확정인 것이 아니므로 값을 그대로 쓴다.
  if (results.length === 0) return true;
  return results.some((r) => r.score !== null);
}

/** 그 달의 다음 달. 12월이면 다음 해 1월. */
function nextYearMonth(yearMonth: string): string {
  const [yr, mo] = yearMonth.split('-');
  const next = parseInt(mo, 10) + 1;
  return next === 13
    ? `${parseInt(yr, 10) + 1}-01`
    : `${yr}-${String(next).padStart(2, '0')}`;
}

/**
 * 차월핸디 체인(이 달 next_hc = 다음 달 app_hc)을 검사하는 첫 달. 2026-07 에
 * 전 회원 기준핸디를 새로 정했고, 그 전 기록은 시트에서 옮긴 값이라 재설정
 * 달마다 어긋나는 게 정상이다. DB app.check_handicap_chain() 과 같은 값.
 */
const HANDICAP_CHAIN_FROM = '2026-07';

export interface ResolvedHandicap {
  std_hc: number;
  app_hc: number | null;
  next_hc: number | null;
  /**
   * 그 달 next_hc 저장값과 다음 달 app_hc 저장값이 다르다. 화면은 다음 달
   * app_hc 를 차월 핸디로 보여 주고, 상세창에 관리자 확인 배지를 단다.
   */
  next_hc_mismatch: boolean;
}

export function resolveHandicap(
  memberId: string,
  yearMonth: string
): ResolvedHandicap | null {
  // 당월 핸디는 직전 달 결과로, 차월 핸디는 그 달 결과로 정해진다.
  const appSettled = isMonthSettled(prevYearMonth(yearMonth));
  const nextSettled = isMonthSettled(yearMonth);

  const exact = MONTHLY_HANDICAPS.find(
    (h) => h.member_id === memberId && h.year_month === yearMonth
  );
  if (exact) {
    // 차월 핸디는 다음 달 행의 app_hc 가 있으면 그 값이다 — 다음 달 Net 이
    // 실제로 그 값으로 계산되므로, 이 달 next_hc 와 어긋나면 다음 달 쪽이 맞다.
    // 둘이 다르면 숨기지 않고 표시해 관리자가 고치게 한다
    // (DB: app.check_handicap_chain()).
    const nextRow = MONTHLY_HANDICAPS.find(
      (h) => h.member_id === memberId && h.year_month === nextYearMonth(yearMonth)
    );
    const nextApp = nextRow?.app_hc ?? null;
    const nextHc = nextApp ?? exact.next_hc;
    const mismatch =
      yearMonth >= HANDICAP_CHAIN_FROM &&
      nextApp !== null && exact.next_hc !== null && nextApp !== exact.next_hc;
    return {
      std_hc: exact.std_hc,
      app_hc: appSettled ? exact.app_hc : null,
      next_hc: nextSettled ? nextHc : null,
      next_hc_mismatch: nextSettled && mismatch,
    };
  }

  const prev = [...MONTHLY_HANDICAPS]
    .filter((h) => h.member_id === memberId && h.year_month < yearMonth)
    .sort((a, b) => (a.year_month > b.year_month ? -1 : 1))[0];
  if (!prev) return null;

  return {
    std_hc: prev.std_hc,
    app_hc: appSettled ? prev.next_hc : null,
    next_hc: null,
    next_hc_mismatch: false,
  };
}

/**
 * 그 회원이 **마지막으로 조에 편성된 달**의 조.
 *
 * 규칙표의 "계속 1등조가 되어 … 단 1회라도 2등조에 들면" 은 달력이 아니라
 * 라운드를 세는 말이다. 직전 '달'만 보면 그 달 쉬었던 사람은 비교할 조가
 * 없어 전부 조 변경으로 몰리고, 실제로는 이어지던 1등조 행진이 기준핸디로
 * 되돌아가 버린다. 그래서 불참한 달은 건너뛰고 직전 라운드와 견준다.
 */
function lastResultGroup(memberId: string, yearMonth: string): ResultGroup {
  const past = MEETINGS.filter((m) => m.year_month < yearMonth).sort((a, b) =>
    a.year_month > b.year_month ? -1 : 1
  );
  for (const m of past) {
    const r = MEETING_RESULTS.find((x) => x.meeting_id === m.id && x.member_id === memberId);
    if (r?.result_group) return r.result_group;
  }
  return null;
}

// ── 대시보드 데이터 ───────────────────────────────────────────────────────────
export function getMonthlyData(yearMonth: string): MonthlyRow[] {
  const meeting = MEETINGS.find((m) => m.year_month === yearMonth);

  const rows: MonthlyRow[] = [];

  for (const member of MEMBERS) {
    if (!isActive(member.name, yearMonth)) continue;

    // 해당 월 핸디캡(없으면 직전 달 next_hc로 폴백)
    const baseHandicap = resolveHandicap(member.id, yearMonth);
    if (!baseHandicap) continue;

    const stdHc = baseHandicap.std_hc;
    const appHc = baseHandicap.app_hc;

    const result = meeting
      ? MEETING_RESULTS.find((r) => r.meeting_id === meeting.id && r.member_id === member.id)
      : undefined;

    // 핸디캡이 있는 활성 회원은 항상 행 표시. 미팅이 있는데 result 행이 없는 경우
    // (예: 휴면 중 미팅이 생성된 뒤 활성 전환된 회원)에도 미참석(-)으로 노출한다.

    const netScore =
      result?.attended && result.score !== null && appHc !== null ? result.score - appHc : null;

    const year = yearMonth.substring(0, 4);
    const yearMeetings = MEETINGS.filter((m) => m.year_month.startsWith(year));
    const yearlyNetScores: number[] = [];

    for (const ym of yearMeetings) {
      if (!isActive(member.name, ym.year_month)) continue;
      const ymResult = MEETING_RESULTS.find(
        (r) => r.meeting_id === ym.id && r.member_id === member.id
      );
      const ymHandicap = resolveHandicap(member.id, ym.year_month);
      if (
        ymResult &&
        ymResult.attended &&
        ymResult.score !== null &&
        ymResult.score > 0 &&
        ymHandicap?.app_hc != null
      ) {
        yearlyNetScores.push(ymResult.score - ymHandicap.app_hc);
      }
    }

    const yearlyNet =
      yearlyNetScores.length > 0
        ? yearlyNetScores.reduce((a, b) => a + b, 0) / yearlyNetScores.length
        : null;


    rows.push({
      member_id: member.id,
      member_name: member.name,
      display_order: member.display_order,
      std_hc: stdHc,
      app_hc: appHc,
      next_hc: baseHandicap.next_hc,
      next_hc_mismatch: baseHandicap.next_hc_mismatch,
      prev_result_group: lastResultGroup(member.id, yearMonth),
      attended: result?.attended ?? false,
      score: result?.score ?? null,
      net_score: netScore,
      result_group: result?.result_group ?? null,
      result_rank: result?.result_rank ?? null,
      yearly_net: yearlyNet,
      yearly_rank: null,
      note: result?.note ?? null,
    });
  }

  // 연간 순위 : 그달까지 누적, 연간 랭킹 화면과 같은 규칙(lib/ranking.ts ranksFromRounds).
  // 예전에는 평균 Net 순 단순 번호라 참석 기준·동점 처리가 랭킹 화면과 달랐다.
  const year = yearMonth.substring(0, 4);
  // 그달까지 누적은 경기별 핸디가 있어야 세므로 조회 창 안의 해만.
  if (isInRecordsWindow(year)) {
    const upTo = MEETINGS.filter((m) => m.year_month.startsWith(year) && m.year_month <= yearMonth);
    const rounds: MemberRound[] = [];
    for (const row of rows) {
      for (const m of upTo) {
        if (!isActive(row.member_name, m.year_month)) continue;
        const r = MEETING_RESULTS.find((x) => x.meeting_id === m.id && x.member_id === row.member_id);
        if (!r) continue;
        rounds.push({
          member_id: row.member_id,
          attended: r.attended,
          score: r.score,
          app_hc: resolveHandicap(row.member_id, m.year_month)?.app_hc ?? null,
        });
      }
    }
    const { ranks } = ranksFromRounds(rounds, countPlayedMeetings(year, upTo, MEETING_RESULTS));
    for (const row of rows) row.yearly_rank = ranks.get(row.member_id) ?? null;
  }

  rows.sort((a, b) => a.display_order - b.display_order);
  return rows;
}

// ── 연간 요약 (서버 집계) ─────────────────────────────────────────────────────
// 랭킹 규칙은 public.yearly_ranking(year) RPC 한 곳에만 있다. 예전에는 원본
// 기록을 전부 받아 브라우저에서 평균을 냈는데, 규칙이 화면 코드에만 있어
// 어느 쪽이 맞는지 확인할 방법이 없었다. RPC 는 호출자 권한으로 돌아
// 기록 RLS 가 그대로 걸린다 — 세션이 없으면 빈 배열이 온다.
//
// 연도별로 한 번만 받아 두고 재사용한다. 연도를 오가며 볼 때마다 같은
// 집계를 다시 시키지 않기 위해서다. 기록을 고친 뒤에는 reload=true 로 부른다.
const YEARLY_RANKING: Record<string, YearlySummary[]> = reactive({});

// 로딩·오류도 연도별로 둔다. 전역 한 칸이면 A 해 요청 중 B 해로 넘어갔을 때
// 늦게 실패한 A 의 오류가 B 화면에 잠깐 뜬다. 화면은 자기가 보는 해의 값만 읽는다.
const YEARLY_RANKING_LOADING: Record<string, boolean> = reactive({});
const YEARLY_RANKING_ERROR: Record<string, string> = reactive({});
// 연도별 마지막 요청 번호. 늦게 도착한 옛 응답(다시 받기 전 요청, 로그아웃 전 요청)은 버린다.
const yearlyRankingRequest: Record<string, number> = {};
let yearlyRankingSeq = 0;

/** 그 해 랭킹을 받는 중인지. */
export function isYearlySummaryLoading(year: string): boolean {
  return !!year && YEARLY_RANKING_LOADING[year] === true;
}

/** 그 해 랭킹 받기에 실패했으면 원인 문구, 아니면 null. 다른 해의 실패는 섞이지 않는다. */
export function getYearlySummaryError(year: string): string | null {
  return (year && YEARLY_RANKING_ERROR[year]) || null;
}

// 다시 받아야 하는 해. 값은 화면에 남겨 두고, 다음 loadYearlySummary 가 새로 받는다.
const YEARLY_RANKING_STALE: Record<string, true> = {};

/** 그 해 값이 있고 낡지 않았는지 (다시 받을 필요 없음). */
function isYearlyFresh(year: string): boolean {
  return YEARLY_RANKING[year] !== undefined && !YEARLY_RANKING_STALE[year];
}

/** 값은 두고 진행 중 요청·오류만 버린 뒤 모든 해를 낡음으로 표시한다. 늦게 온 옛 응답은 isLatest 로 버려진다. */
function markYearlyRankingStale(): void {
  for (const key of Object.keys(YEARLY_RANKING)) YEARLY_RANKING_STALE[key] = true;
  for (const key of Object.keys(YEARLY_RANKING_LOADING)) delete YEARLY_RANKING_LOADING[key];
  for (const key of Object.keys(YEARLY_RANKING_ERROR)) delete YEARLY_RANKING_ERROR[key];
  for (const key of Object.keys(yearlyRankingRequest)) delete yearlyRankingRequest[key];
  for (const key of Object.keys(yearlyRankingInflight)) delete yearlyRankingInflight[key];
}

function resetYearlyRanking(): void {
  for (const key of Object.keys(YEARLY_RANKING_STALE)) delete YEARLY_RANKING_STALE[key];
  for (const key of Object.keys(YEARLY_RANKING)) delete YEARLY_RANKING[key];
  for (const key of Object.keys(YEARLY_RANKING_LOADING)) delete YEARLY_RANKING_LOADING[key];
  for (const key of Object.keys(YEARLY_RANKING_ERROR)) delete YEARLY_RANKING_ERROR[key];
  for (const key of Object.keys(yearlyRankingRequest)) delete yearlyRankingRequest[key];
  for (const key of Object.keys(yearlyRankingInflight)) delete yearlyRankingInflight[key];
}

/**
 * 원본 기록을 다시 받을 때마다 1 씩 오른다. 랭킹 화면이 이 값을 지켜보다가
 * 다시 요청한다 — 기록을 고치고 저장하면 loadData() 가 돌므로, 이게 없으면
 * 랭킹만 고치기 전 숫자로 남는다.
 */
export const yearlyRankingVersion = ref(0);

/** 이미 받아 둔 연간 랭킹. 아직 안 받았으면 빈 배열. */
export function getYearlySummary(year: string): YearlySummary[] {
  return YEARLY_RANKING[year] ?? [];
}

export function hasYearlySummary(year: string): boolean {
  return YEARLY_RANKING[year] !== undefined;
}

// 연도별 진행 중 요청. 같은 해를 또 부르면 새 요청 없이 이 약속을 돌려줘 끝까지 기다리게 한다.
// 바로 return 하면 await 직후 getYearlySummary 를 읽는 쪽(CSV 내보내기)이 빈 배열을 받는다.
const yearlyRankingInflight: Record<string, Promise<void>> = {};

export function loadYearlySummary(year: string, reload = false): Promise<void> {
  if (!year) return Promise.resolve();
  // 다시 시도(reload)는 자기 요청만 돌려준다. 누른 쪽은 값을 읽지 않고 화면이 캐시를 지켜본다.
  if (reload) return startYearlySummary(year);
  if (isYearlyFresh(year)) return Promise.resolve();
  return followYearlySummary(year, yearlyRankingInflight[year] ?? startYearlySummary(year));
}

function startYearlySummary(year: string): Promise<void> {
  const p: Promise<void> = fetchYearlySummary(year).finally(() => {
    if (yearlyRankingInflight[year] === p) delete yearlyRankingInflight[year];
  });
  yearlyRankingInflight[year] = p;
  return p;
}

// 값을 읽으려고 기다리는 쪽(CSV 내보내기)이 빈손으로 끝나지 않게 한다. 기다리던 요청의
// 응답은 그 사이 다시 받기(reload)나 캐시 초기화(기록 저장 뒤 _fetchAll)가 끼면 버려진다.
// 그때는 새로 생긴 진행 중 요청을 이어서 기다리고, 그것도 없으면 한 번 새로 받는다.
// 로그아웃으로 비운 경우(dataInitialized=false)는 다시 받지 않는다. 끝없이 돌지 않게 3회로 묶는다.
async function followYearlySummary(year: string, first: Promise<void>): Promise<void> {
  let p = first;
  for (let round = 0; round < 3; round++) {
    await p;
    if (isYearlyFresh(year) || YEARLY_RANKING_ERROR[year]) return;
    const next = yearlyRankingInflight[year];
    if (next && next !== p) {
      p = next;
      continue;
    }
    if (!dataInitialized.value) return;
    p = startYearlySummary(year);
  }
}

async function fetchYearlySummary(year: string): Promise<void> {

  const req = ++yearlyRankingSeq;
  yearlyRankingRequest[year] = req;
  YEARLY_RANKING_LOADING[year] = true;
  delete YEARLY_RANKING_ERROR[year];
  const isLatest = () => yearlyRankingRequest[year] === req;
  try {
    const { data, error } = await supabase.rpc('yearly_ranking', { p_year: year });
    if (!isLatest()) return;
    if (error) throw new Error(error.message);

    // numeric 은 postgrest 가 문자열로 내려보낸다. 화면에서 toFixed 를 쓰므로
    // 여기서 숫자로 바꿔 둔다 — 안 그러면 정렬이 문자열 비교가 된다.
    delete YEARLY_RANKING_STALE[year];
    YEARLY_RANKING[year] = ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      member_id: String(r.member_id),
      member_name: r.member_name as string,
      // 값이 없으면 Number(null)=0 이 되어 "+0.00"으로 보인다. NaN 으로 두면 화면이 '-' 로 그린다.
      avg_net_score: r.avg_net_score === null || r.avg_net_score === undefined ? Number.NaN : Number(r.avg_net_score),
      avg_score: r.avg_score == null ? null : Number(r.avg_score),
      attended_count: Number(r.attended_count),
      winner_count: Number(r.winner_count),
      medalist_count: Number(r.medalist_count),
      host_count: Number(r.host_count),
      rank: Number(r.rank),
    }));
  } catch (err) {
    if (isLatest()) YEARLY_RANKING_ERROR[year] = describeError(err, '연간 랭킹 불러오기 실패');
  } finally {
    if (isLatest()) delete YEARLY_RANKING_LOADING[year];
  }
}

// ── 연간 기록 내보내기(CSV) ───────────────────────────────────────────────────
// 데이터 검증·개인 분석용. 해당 연도의 모든 미팅 × 전회원을 한 행씩 펼친 형태로,
// 월간 화면과 동일한 규칙(휴면 제외·핸디 폴백)을 그대로 따른다.
export interface YearlyExportRow {
  year_month: string;
  meeting_date: string;
  course_name: string;
  member_name: string;
  attended: boolean;
  std_hc: number;
  /** 적용 핸디를 정할 수 없는 달이면 null (Net 도 함께 비운다) */
  app_hc: number | null;
  next_hc: number | null;
  score: number | null;
  net_score: number | null;
  monthly_rank: number | null;
  result_group: MeetingResult['result_group'];
  result_rank: MeetingResult['result_rank'];
  yearly_avg_net: number | null;
  /** 연간 평균 스코어 — 연간 순위의 기준 지표 */
  yearly_avg_score: number | null;
  yearly_rank: number | null;
}

export async function getYearlyExportRows(year: string): Promise<YearlyExportRow[]> {
  const yearMeetings = MEETINGS.filter((m) => m.year_month.startsWith(year)).sort((a, b) =>
    a.year_month < b.year_month ? -1 : a.year_month > b.year_month ? 1 : 0
  );
  // 연간 평균·순위는 랭킹 화면과 같은 서버 집계를 그대로 쓴다.
  // 여기서 따로 계산하면 파일과 화면이 다른 순위를 말하게 된다.
  await Promise.all([loadYearlySummary(year), loadRankingBasis(year)]);
  const yearSummary = getYearlySummary(year);
  const summaryByMember = new Map(yearSummary.map((s) => [s.member_id, s]));
  // 연간 순위는 연간 랭킹 화면과 같은 규칙 : 치른 경기 50% 이상 참석자만, 평균 스코어 낮은 순,
  // 동점 공동 순위. 서버 rank(전원 일련번호)를 그대로 쓰면 화면과 다른 순위가 파일에 남는다.
  const played = countPlayedMeetings(year, MEETINGS, rankingResultsFor(year));
  const yearRanks: Map<string, number> =
    isRankingBasisAvailable(year) && played > 0
      ? assignRanks(yearSummary, minRoundsFor(played), DEFAULT_RANK_BASIS).ranks
      : new Map();

  const rows: YearlyExportRow[] = [];

  for (const meeting of yearMeetings) {
    const courseName = GOLF_COURSES.find((c) => c.id === meeting.golf_course_id)?.name ?? '';
    const monthRows: YearlyExportRow[] = [];

    for (const member of MEMBERS) {
      if (!isActive(member.name, meeting.year_month)) continue;

      const handicap = resolveHandicap(member.id, meeting.year_month);
      if (!handicap) continue;

      const result = MEETING_RESULTS.find(
        (r) => r.meeting_id === meeting.id && r.member_id === member.id
      );
      const attended = result?.attended ?? false;
      const score = attended ? result?.score ?? null : null;
      const scored = score !== null && score > 0;
      const summary = summaryByMember.get(member.id);

      monthRows.push({
        year_month: meeting.year_month,
        meeting_date: meeting.meeting_date ?? '',
        course_name: courseName,
        member_name: member.name,
        attended,
        std_hc: handicap.std_hc,
        app_hc: handicap.app_hc,
        // 차월 핸디는 스코어가 기록된 경우에만 확정값 (월간 화면과 동일)
        next_hc: scored ? handicap.next_hc : null,
        score,
        net_score: scored && handicap.app_hc !== null ? score - handicap.app_hc : null,
        monthly_rank: null,
        result_group: result?.result_group ?? null,
        result_rank: result?.result_rank ?? null,
        yearly_avg_net: summary && Number.isFinite(summary.avg_net_score) ? summary.avg_net_score : null,
        yearly_avg_score: summary?.avg_score ?? null,
        yearly_rank: yearRanks.get(member.id) ?? null,
      });
    }

    // 해당 월 Net 스코어 기준 순위 (미참석·미기록은 순위 없음). 같은 Net 은 공동 순위(1, 1, 3) —
    // 연간 순위와 같은 동점 규칙이다.
    const byNet = monthRows
      .filter((r) => r.net_score !== null)
      .sort((a, b) => (a.net_score ?? 0) - (b.net_score ?? 0));
    byNet.forEach((r, idx) => {
      const prev = byNet[idx - 1];
      r.monthly_rank = prev && prev.net_score === r.net_score ? prev.monthly_rank : idx + 1;
    });

    monthRows.sort((a, b) => {
      if (a.monthly_rank !== null && b.monthly_rank !== null) return a.monthly_rank - b.monthly_rank;
      if (a.monthly_rank !== null) return -1;
      if (b.monthly_rank !== null) return 1;
      return a.member_name.localeCompare(b.member_name, 'ko');
    });

    rows.push(...monthRows);
  }

  return rows;
}

// ── 월 목록 ───────────────────────────────────────────────────────────────────
export function getAvailableMonths(): Meeting[] {
  return [...MEETINGS].sort(
    (a, b) => new Date(b.meeting_date).getTime() - new Date(a.meeting_date).getTime()
  );
}

// ── 참석 확인 대상 달 ─────────────────────────────────────────────────────────
/** 그 달 첫째 주 토요일 (YYYY-MM-DD). 모임 행이 아직 없는 달의 예정일로 쓴다. */
export function firstSaturday(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const day = 1 + ((6 - first.getDay() + 7) % 7); // 1일 이후 첫 토요일
  return `${ym}-${String(day).padStart(2, '0')}`;
}

/**
 * 참석 확인을 받는 달. 이번 달 모임이 아직 열리지 않았으면(모임일이 오늘 이후이고
 * 스코어가 하나도 없음) 이번 달, 아니면 다음 달이다. 예전에는 무조건 다음 달이라
 * 11월 7일 모임을 앞둔 11월 2일에 11월 참석을 바꿀 수 없고 12월로 저장됐다.
 * 모임 행은 보통 모임이 끝난 뒤에야 저장되므로, 행이 없으면 월간 화면과 같은
 * 기본값(첫째 주 토요일)을 예정일로 본다.
 */
export function getAttendanceMonth(today: Date = new Date()): string {
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const currentYM = ym(today);
  const todayStr = `${currentYM}-${String(today.getDate()).padStart(2, '0')}`;
  const meeting = MEETINGS.find((m) => m.year_month === currentYM);
  const meetingDate = meeting?.meeting_date || firstSaturday(currentYM);
  const notPlayed = meetingDate >= todayStr
    && !(meeting && MEETING_RESULTS.some((r) => r.meeting_id === meeting.id && r.score !== null));
  if (notPlayed) return currentYM;
  // 12월의 다음 달은 이듬해 1월이다. 월만 더하면 '2026-13' 이 된다.
  return ym(new Date(today.getFullYear(), today.getMonth() + 1, 1));
}

/** 모임일 뒤 며칠이 지나면 월간 기록 첫 화면을 다음 달로 여는지. */
export const NEXT_MONTH_AFTER_DAYS = 14;

/**
 * 월간 기록 첫 화면의 달. 이번 달 모임일(행이 없으면 첫째 주 토요일)에서
 * NEXT_MONTH_AFTER_DAYS 일이 지나면 다음 달, 그 전이면 이번 달이다.
 */
/**
 * 연간 랭킹의 기본 연도. 올해 이하에서 실제로 치른 경기(참석 + 스코어 > 0)가
 * 있는 가장 최근 해. 1월 모임을 참석 응답용으로 먼저 등록해도 스코어가 저장되기
 * 전까지는 지난해 랭킹을 연다. 치른 해가 없으면 모임이 등록된 해 기준으로 고른다.
 */
export function getDefaultRankingYear(today: Date = new Date()): string {
  const thisYear = String(today.getFullYear());
  const played = new Set<string>();
  for (const r of MEETING_RESULTS) {
    if (r.attended && r.score !== null && r.score > 0) played.add(r.meeting_id);
  }
  const years = [...new Set(MEETINGS.map((m) => m.year_month.substring(0, 4)))].sort().reverse();
  const playedYears = new Set(MEETINGS.filter((m) => played.has(m.id)).map((m) => m.year_month.substring(0, 4)));
  return (
    years.find((y) => y <= thisYear && playedYears.has(y)) ??
    years.find((y) => y <= thisYear) ??
    years[years.length - 1] ??
    ''
  );
}

export function getDefaultMonth(today: Date = new Date()): string {
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const currentYM = ym(today);
  const meeting = MEETINGS.find((m) => m.year_month === currentYM);
  const meetingDate = meeting?.meeting_date || firstSaturday(currentYM);
  const [y, m, d] = meetingDate.split('-').map(Number);
  const switchDay = new Date(y, m - 1, d + NEXT_MONTH_AFTER_DAYS);
  const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (todayDay < switchDay) return currentYM;
  // 12월의 다음 달은 이듬해 1월이다. 월만 더하면 '2026-13' 이 된다.
  return ym(new Date(today.getFullYear(), today.getMonth() + 1, 1));
}

/** 그 달 참석을 아직 답할 수 있는지. 참석 확인 대상 달과 그 뒤의 달이 해당한다. */
export function canAnswerAttendance(yearMonth: string, today: Date = new Date()): boolean {
  return /^\d{4}-\d{2}$/.test(yearMonth) && yearMonth >= getAttendanceMonth(today);
}
