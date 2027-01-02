<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type Directive } from 'vue';
import { matchedRouteKey, onBeforeRouteLeave } from 'vue-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';
import { describeError, errorCause } from '@/lib/errors';
import { cn } from '@/lib/utils';
import AsyncState from '@/components/ui/AsyncState.vue';
import Dialog from '@/components/ui/Dialog.vue';
import RowDetailDialog from '@/components/ui/RowDetailDialog.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Alert from '@/components/ui/Alert.vue';
import HandicapDetailStep from '@/components/handicap/HandicapDetailStep.vue';
import { CONFIRMED_FINAL_2027, CONFIRMED_ON } from '@/components/handicap/confirmed2027';
import { cappedMembersOf, type CappedMember } from '@/components/handicap/capped';
import { ArrowDown, ArrowUp, ChevronsUpDown, RefreshCw } from 'lucide-vue-next';
import '@/components/handicap/policy.css';

// 회원별 27년 기준핸디 산정결과(2026-12-05 연말모임 확정). v_handicap_annual 에서 year=2027 을 읽는다.
// 이름 규칙 : std_hc = 27년 제안(산정값) · humanity = 인간미 · 27년 기준(확정) = 27년 제안 + 인간미.
// 산정값은 DB 에 적재된 그대로 보여 주고 화면에서 다시 계산하지 않는다. 화면이 더하는 것은 인간미뿐이다.
interface Row {
  member_id: number;
  member_name: string;
  /** 26년 기준핸디 */
  prev_std_hc: number | null;
  /** 비교자료: 25년 기준핸디 (year=2025 행에서 가져온다. 없으면 null) */
  std_hc_2025?: number | null;
  /** 27년 제안 (산정값, 인간미 반영 전) */
  std_hc: number;
  w_sum: number | null;
  /** 가중 시상횟수와 시상 원점수 (마이그레이션 20261108000400 적용 전에는 null) */
  w_win?: number | null;
  w_med?: number | null;
  w_host?: number | null;
  award_raw?: number | null;
  w_avg: number | null;
  avg_a: number | null;
  avg_b: number | null;
  avg_c: number | null;
  award_adj: number | null;
  calc_hc: number | null;
  attend_rate: number | null;
  apply_rate: number | null;
  /** 산정 증감 (한도 적용 전) */
  raw_delta: number | null;
  /** 산정 증감 (한도 적용 후) = 27년 제안 − 26년 기준 (반올림 전) */
  final_delta: number | null;
  capped: boolean;
  low_sample: boolean;
  note: string | null;
  status: string;
  /** 휴면 개시 연월 (없으면 null). 휴면 뱃지에 쓴다. */
  dormant_from?: string | null;
  /** 인간미 보정 (정수 -5~+5, 미입력 null). handicap_humanity 에서 가져온다. */
  humanity?: number | null;
  /** 관리자가 확정일(2026-12-05) 뒤에 인간미를 저장한 날짜 (KST, YYYY-MM-DD). 마이그레이션 저장·확정일 이전 저장은 null. */
  hum_edited_on?: string | null;
}

// 인간미 보정 범위. 서버(handicap_humanity CHECK · save_handicap_humanity)도 같은 범위로 다시 검증한다.
const HUMANITY_MIN = -5;
const HUMANITY_MAX = 5;

// ── 확정 후 수정 ─────────────────────────────────────────────────────────────
// 27년 기준은 2026-12-05(토) 연말모임에서 확정돼 1월 월간 핸디로 옮겨졌다(p18). 그 뒤 관리자가 인간미를 고치면
// 1월 월간 핸디는 자동으로 바뀌지 않으므로(알려진 과제) 회원 화면에도 "확정 후 수정"을 밝힌다.
// 확정일·확정 시점 값은 정책 6번 사례와 같은 출처(handicap/confirmed2027.ts)에서 읽는다.
const KST_DATE = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
/** 관리자 저장(updated_by 있음)이 확정일 뒤(KST)면 그 날짜, 아니면 null. */
function editedOnOf(updatedAt: unknown, updatedBy: unknown): string | null {
  if (updatedBy == null || typeof updatedAt !== 'string') return null;
  const t = new Date(updatedAt);
  if (Number.isNaN(t.getTime())) return null;
  const day = KST_DATE.format(t);
  return day > CONFIRMED_ON ? day : null;
}

const YEAR = 2027;
const COMPARE_YEAR = 2025;
const rows = ref<Row[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

const props = withDefaults(
  defineProps<{
    /** 산식 ①~⑨ 원문. 정책 화면(FORMULA_STEPS.formula)이 넘겨 준다. 상세 창 각 단계 아래에 한 줄로 보인다. */
    formulas?: readonly string[];
    /** 상세 창 전용 산식 문구 ①~⑨ (FORMULA_STEPS.detailFormula, 없는 단계는 빈 문자열). 있으면 원문 대신 쓴다. */
    detailFormulas?: readonly string[];
  }>(),
  { formulas: () => [], detailFormulas: () => [] },
);
/** n단계(1~9) 상세 창 산식. 창 전용 문구가 있으면 그것, 없으면 정책 원문. 원문이 없으면 빈 문자열 (산식 줄을 그리지 않음).
 *  문구는 모두 정책 화면 정의(HandicapPolicy.vue FORMULA_STEPS)에서 오고 이 컴포넌트는 고르기만 한다. */
function formulaOf(n: number): string {
  if (!props.formulas[n - 1]) return '';
  return props.detailFormulas[n - 1] || props.formulas[n - 1];
}

const emit = defineEmits<{
  /** 상세 창의 참조 버튼. 부모(정책 페이지)가 섹션을 열고 "읽던 곳으로" 복귀 지점을 기억한다.
   *  reopen 은 복귀할 때 같은 회원의 상세 창을 같은 단계 위치로 다시 여는 함수다. */
  (e: 'ref-jump', targetId: string, returnTo: HTMLElement | null, reopen: (() => void) | null): void;
  /** 하단 저장 줄 높이(px). 줄이 없으면 0. 부모가 "읽던 곳으로" 알약을 그 위에 띄우는 데 쓴다. */
  (e: 'save-bar-resize', height: number): void;
  /** 확정(2026-12-05) 뒤 인간미가 바뀐 회원 수와 가장 최근 수정 날짜. 정책 제목 아래 안내에 쓴다. */
  (e: 'confirm-edits', info: { count: number; latest: string | null }): void;
  /** 한도 적용자(DB capped 행). 정책 6번 목록이 정적 스냅샷 대신 이 값을 써서 표와 같은 숫자를 보인다. 못 읽었으면 보내지 않는다. */
  (e: 'capped-members', list: CappedMember[]): void;
}>();

const NUMERIC_KEYS = [
  'w_sum', 'w_win', 'w_med', 'w_host', 'award_raw', 'w_avg', 'avg_a', 'avg_b', 'avg_c', 'award_adj', 'calc_hc',
  'attend_rate', 'apply_rate', 'raw_delta', 'final_delta',
] as const;

/**
 * 산정결과·인간미를 읽는다. silent 면 표를 골격으로 바꾸지 않고 그대로 둔 채 값만 바꾼다
 * (저장 직후 재조회 : 버튼이 DOM 에서 사라져 포커스·스크롤을 잃지 않게). 성공 여부를 돌려준다.
 */
async function load(opts: { silent?: boolean } = {}): Promise<boolean> {
  if (!opts.silent) {
    loading.value = true;
    error.value = null;
  }
  // 두 조회는 서로 의존하지 않으므로 병렬로 보낸다.
  // 인간미는 별도 테이블이다. 읽기에 실패해도 산정결과(27년 제안)는 보여 주되, 실패를 빈 값으로 삼키지 않는다 :
  // humError 가 서면 27년 기준·증감·총합을 막고 인간미 수정도 잠근다(빈 칸을 보고 저장된 값을 덮어쓰지 않게).
  const [{ data, error: err }, hum] = await Promise.all([
    supabase.from('v_handicap_annual').select('*').in('year', [COMPARE_YEAR, YEAR]),
    supabase.from('handicap_humanity').select(HUM_COLUMNS).eq('year', YEAR),
  ]);
  loading.value = false;
  if (err) {
    if (!opts.silent) error.value = describeError(err, '산정결과를 불러오지 못했음');
    return false;
  }
  humError.value = hum.error ? errorCause(describeError(hum.error, '인간미를 불러오지 못했음')) : null;
  const humMap = humanityMap(hum.error ? [] : (hum.data ?? []));
  // numeric 열이 문자열로 올 수 있어 숫자로 맞춘다 (null 은 그대로 둔다).
  const all = data ?? [];
  const std2025 = new Map<number, number>(
    all.filter((r) => r.year === COMPARE_YEAR).map((r) => [r.member_id as number, Number(r.std_hc)]),
  );
  rows.value = all
    .filter((r) => r.year === YEAR)
    .map((r) => {
      const out: Record<string, unknown> = { ...r };
      for (const k of NUMERIC_KEYS) out[k] = r[k] === null || r[k] === undefined ? null : Number(r[k]);
      out.std_hc_2025 = std2025.get(r.member_id as number) ?? null;
      const h = humMap.get(r.member_id as number);
      out.humanity = h?.adj ?? null;
      out.hum_edited_on = h?.editedOn ?? null;
      return out as unknown as Row;
    });
  refreshFailed.value = false;
  emit('capped-members', cappedMembersOf(rows.value));
  return !hum.error;
}
onMounted(() => void load());

const HUM_COLUMNS = 'member_id, adj, updated_at, updated_by';
interface HumEntry { adj: number; editedOn: string | null }
function humanityMap(list: { member_id: unknown; adj: unknown; updated_at?: unknown; updated_by?: unknown }[]): Map<number, HumEntry> {
  return new Map<number, HumEntry>(
    list.map((h) => [h.member_id as number, { adj: Number(h.adj), editedOn: editedOnOf(h.updated_at, h.updated_by) }]),
  );
}

// ── 인간미 조회 실패 ─────────────────────────────────────────────────────────
// 실패 사유(원인·조치만). 값이 있으면 27년 기준 열·증감·총합·상세 ⑨ 를 '—' 로 막고 인간미 수정을 잠근다.
const humError = ref<string | null>(null);
const humBlocked = computed(() => humError.value !== null);
const humRetrying = ref(false);
/** 다시 시도 결과를 읽어 주는 상시 live 영역 문구 (알림 상자는 성공하면 사라지므로 따로 둔다). */
const humStatus = ref('');
// 저장은 성공했지만 직후 재조회가 실패한 상태. 토스트는 몇 초 뒤 사라지므로 표 위 경고 줄로 남긴다.
// 인간미 조회 실패(humError)는 자체 경고 상자가 있어 그때는 이 줄을 띄우지 않는다.
const refreshFailed = ref(false);
const HUM_ERROR_ID = 'pp-hum-load-error';
const tableEl = ref<HTMLElement | null>(null);
/** 인간미만 다시 읽는다. 표는 골격으로 바꾸지 않는다. 성공하면 알림 상자가 사라지므로
 *  초점을 "인간미 수정"(관리자) 또는 표로 옮기고, 실패하면 누른 버튼에 그대로 둔다. */
async function retryHumanity(): Promise<void> {
  if (humRetrying.value) return;
  humRetrying.value = true;
  humStatus.value = '';
  const { data, error: err } = await supabase.from('handicap_humanity').select(HUM_COLUMNS).eq('year', YEAR);
  humRetrying.value = false;
  if (err) {
    humError.value = errorCause(describeError(err, '인간미를 불러오지 못했음'));
    humStatus.value = `인간미 다시 불러오기 실패 · ${humError.value}`;
    return;
  }
  const m = humanityMap(data ?? []);
  rows.value = rows.value.map((r) => ({ ...r, humanity: m.get(r.member_id)?.adj ?? null, hum_edited_on: m.get(r.member_id)?.editedOn ?? null }));
  humError.value = null;
  humStatus.value = '인간미 불러오기 완료 · 27년 기준 표시';
  void nextTick(() => {
    const target = document.getElementById(EDIT_BUTTON_ID) ?? tableEl.value;
    target?.focus({ preventScroll: true });
  });
}

// 수정 중 입력이 남아 있으면 새로고침·탭 닫기 때 브라우저 경고를 띄운다 (입력 소실 방지).
function warnBeforeUnload(e: BeforeUnloadEvent): void {
  e.preventDefault();
  e.returnValue = '';
}

// ── 27년 기준 · 증감 ─────────────────────────────────────────────────────────
// 27년 기준(확정) = 27년 제안(std_hc) + 인간미 (미입력은 0). 수정 중에는 입력 중인 값으로 바로 더한다.
function savedHumanity(r: Row): number | null {
  return r.humanity ?? null;
}
function humanityOf(r: Row): number | null {
  if (editing.value) {
    const d = draft.value[r.member_id];
    if (d !== undefined) return parseHumanity(d);
  }
  return r.humanity ?? null;
}
/** 27년 기준. 입력이 형식에 맞지 않으면 NaN. */
function finalOf(r: Row): number {
  return r.std_hc + (humanityOf(r) ?? 0);
}
/** 27년 기준 표기. 수정 중 형식이 틀린 입력이면 NaN 대신 '—'. */
function fmtFinal(r: Row): string {
  if (humBlocked.value) return '—';
  const f = finalOf(r);
  return Number.isNaN(f) ? '—' : String(f);
}
/** 저장된 값 기준 27년 기준 (정렬·합계용. 수정 중 입력에 흔들리지 않는다). */
function savedFinalOf(r: Row): number {
  return r.std_hc + (savedHumanity(r) ?? 0);
}
/** 확정 후 수정 여부(저장된 값 기준). 수정이면 { on: 저장 날짜 또는 null(날짜 모름) }, 아니면 null.
 *  인간미를 못 읽었으면 판정하지 않는다. */
function confirmEditOf(r: Row): { on: string | null } | null {
  if (humBlocked.value) return null;
  const confirmed = CONFIRMED_FINAL_2027[r.member_name];
  const edited = confirmed === undefined ? r.hum_edited_on != null : savedFinalOf(r) !== confirmed;
  return edited ? { on: r.hum_edited_on ?? null } : null;
}
/** 확정 시점 27년 기준 (목록에 없으면 null). 상세 창 ⑨ 보조 줄에 쓴다. */
function confirmedFinalOf(r: Row): number | null {
  return CONFIRMED_FINAL_2027[r.member_name] ?? null;
}
/** 확정 후 수정 요약 : 회원 수와 가장 최근 날짜. 정책 제목 아래 한 줄에 쓴다. */
const confirmEdits = computed(() => {
  const list = rows.value.map(confirmEditOf).filter((e): e is { on: string | null } => e !== null);
  const dates = list.map((e) => e.on).filter((d): d is string => d !== null).sort();
  return { count: list.length, latest: dates.at(-1) ?? null };
});
watch(confirmEdits, (v) => emit('confirm-edits', v), { immediate: true });
/** 증감 = 27년 기준 − 26년 기준 (인간미 포함 최종 변동). 비교값이 없거나 입력이 틀리면 null. */
function finalChange(r: Row): number | null {
  if (r.prev_std_hc === null || humBlocked.value) return null;
  const f = finalOf(r);
  return Number.isNaN(f) ? null : f - r.prev_std_hc;
}

// ── 정렬 ─────────────────────────────────────────────────────────────────────
type SortKey =
  | 'member_name' | 'std_hc_2025' | 'prev_std_hc' | 'std_hc' | 'humanity' | 'final'
  | 'final_change' | 'w_avg' | 'attend_rate';
const sortKey = ref<SortKey>('final');
const sortAsc = ref(true);

function setSort(key: SortKey): void {
  if (sortKey.value === key) sortAsc.value = !sortAsc.value;
  else {
    sortKey.value = key;
    sortAsc.value = true;
  }
}

function sortValue(r: Row, k: SortKey): string | number | null | undefined {
  // 수정 중에는 저장된 값으로만 정렬해 입력 칸이 키 입력마다 움직이지 않게 한다. 저장·취소 후 반영된다.
  // 인간미 조회 실패 중에는 인간미가 들어간 열을 모두 '—' 로 막았으므로 정렬 값도 비운다.
  if (humBlocked.value && (k === 'final' || k === 'final_change' || k === 'humanity')) return null;
  if (k === 'final') return savedFinalOf(r);
  if (k === 'final_change') return r.prev_std_hc === null ? null : savedFinalOf(r) - r.prev_std_hc;
  if (k === 'humanity') return savedHumanity(r);
  return r[k];
}

const sorted = computed(() => {
  const k = sortKey.value;
  const dir = sortAsc.value ? 1 : -1;
  return [...rows.value].sort((a, b) => {
    const av = sortValue(a, k);
    const bv = sortValue(b, k);
    // 빈 값('—' : 25년·26년 기준 없음 등)은 0 이 아니다. 정렬 방향과 관계없이 항상 끝으로 보낸다.
    const aNil = av === null || av === undefined;
    const bNil = bv === null || bv === undefined;
    let c: number;
    if (aNil || bNil) {
      if (aNil !== bNil) return aNil ? 1 : -1;
      c = 0;
    } else if (typeof av === 'string' || typeof bv === 'string') c = String(av).localeCompare(String(bv), 'ko') * dir;
    else c = (av - bv) * dir;
    // 같은 값(둘 다 빈 값 포함)이면 27년 제안, 이름 순으로 고정해 정렬이 흔들리지 않게 한다.
    return c || a.std_hc - b.std_hc || a.member_name.localeCompare(b.member_name, 'ko');
  });
});

function ariaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
  if (sortKey.value !== key) return 'none';
  return sortAsc.value ? 'ascending' : 'descending';
}

/** 정렬 방향 아이콘. aria-sort 와 같은 상태를 화면에도 보인다 (연간 랭킹과 같은 아이콘). */
function sortIcon(key: SortKey) {
  if (sortKey.value !== key) return ChevronsUpDown;
  return sortAsc.value ? ArrowUp : ArrowDown;
}

const DORMANT_TIP = '휴면 중. 복귀 전까지 적용되지 않는 참고값임';

// 상세 창을 닫고 정책 본문의 대상(산식 단계 카드·9번 섹션 휴면 안내문)으로 이동한다. 창이 닫히며 성명 버튼으로
// 포커스를 되돌리고 스크롤 잠금을 푸는 일은 같은 틱 안에 끝나므로, 다음 틱에 이동을 부탁한다
// (전환 시간에 기대지 않는다). 복귀 지점은 그 회원의 성명 버튼이고, "읽던 곳으로"는 창을 같은 단계 위치로 다시 연다.
async function jumpFromDetail(targetId: string, step = 0): Promise<void> {
  const id = selectedId.value;
  selectedId.value = null;
  await nextTick();
  const back = id === null ? null : document.getElementById(`pp-name-${id}`);
  emit('ref-jump', targetId, back, id === null ? null : () => reopenDetail(id, step));
}
/** 상세 창을 다시 열고, 창이 첫 요소에 포커스를 준 뒤(Dialog 의 열림 처리) 보던 단계 번호로 옮긴다. */
function reopenDetail(id: number, step: number): void {
  if (!rows.value.some((r) => r.member_id === id)) return;
  selectedId.value = id;
  if (!step) return;
  void nextTick(() => {
    requestAnimationFrame(() => {
      const el = document.getElementById(`hds-step-${step}`);
      el?.scrollIntoView({ block: 'nearest' });
      el?.focus();
    });
  });
}
function goFormulaStep(step: number): void {
  void jumpFromDetail(`formula-step-${step}`, step);
}
function goDormantSection(): void {
  void jumpFromDetail('sec-dormant-note');
}

// ── 상세 창 ──────────────────────────────────────────────────────────────────
// 성명을 누르면 그 회원의 산정 근거를 모달로 보여 준다 (RowDetailDialog).
const selectedId = ref<number | null>(null);
const selected = computed(() => rows.value.find((r) => r.member_id === selectedId.value) ?? null);
const dialogOpen = computed({
  get: () => selected.value !== null,
  set: (v: boolean) => {
    if (!v) selectedId.value = null;
  },
});

// ── 표기 ─────────────────────────────────────────────────────────────────────
const MINUS = '−'; // 지시서 표기와 같은 − (U+2212)

function fmt(v: number | null, digits = 1): string {
  return v === null ? '—' : v.toFixed(digits);
}
// 시상 원점수는 소수 셋째 자리까지 쓴다.
function fmtSigned3(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  const t = Math.abs(v).toFixed(3);
  if (v > 0) return `+${t}`;
  if (v < 0) return `${MINUS}${t}`;
  return t;
}
// 인쇄용 비고: 상태 표시(휴면·한도·표본 부족)와 비고 문구를 ' · ' 로 잇는다.
function printNote(r: Row): string {
  return [r.dormant_from ? '휴면' : '', r.capped ? '한도 적용' : '', r.low_sample ? '표본 부족' : '', r.note ?? '']
    .filter(Boolean)
    .join(' · ');
}

function fmtAwardCounts(r: Row): string {
  if (r.w_win == null || r.w_med == null || r.w_host == null) return '—';
  return `${fmt(r.w_win, 2)} / ${fmt(r.w_med, 2)} / ${fmt(r.w_host, 2)}`;
}
/** 정수 부호 표기 (인간미·증감). */
function fmtSignedInt(v: number): string {
  if (v > 0) return `+${v}`;
  if (v < 0) return `${MINUS}${Math.abs(v)}`;
  return '0';
}
/** 인간미 표기. 미입력·형식 오류(NaN)는 '—'. */
function fmtHumanity(v: number | null): string {
  return v === null || Number.isNaN(v) ? '—' : fmtSignedInt(v);
}
function fmtChange(v: number | null): string {
  return v === null ? '—' : fmtSignedInt(v);
}
function fmtPct(v: number | null): string {
  return v === null ? '—' : `${v.toFixed(1)}%`;
}
// 산정 증감·시상보정은 소수 둘째 자리까지 쓰는 값이라 별도 포맷터를 둔다.
function fmtSigned2(v: number | null): string {
  if (v === null) return '—';
  const t = Math.abs(v).toFixed(2);
  if (v > 0) return `+${t}`;
  if (v < 0) return `${MINUS}${t}`;
  return t;
}
/** 증감 부호에 따른 글자색 클래스 (+ 붉은색, − 파란색, 0 중립). */
function deltaClass(v: number | null): string {
  if (v === null || v === 0) return '';
  return v > 0 ? 'pp-up' : 'pp-down';
}
/** 인간미 칸 색 클래스. 인간미는 증감(빨강·파랑)과 뜻이 달라 pp-up/pp-down 을 빌리지 않고 청록 전용 클래스를 쓴다.
 *  값이 있으면(0 아닌 정수) pp-hum-set, 없음·0·형식 오류는 흐린 회색. */
function humClass(r: Row): string {
  return humanityOf(r) ? 'pp-hum-set' : '';
}
/** 색만으로 뜻을 전달하지 않도록 붙이는 문자 라벨. */
function deltaLabel(v: number | null): string {
  if (v === null) return '';
  if (v > 0) return '인상';
  if (v < 0) return '인하';
  return '유지';
}

// 핸디 총합 : 26년 기준 → 27년 제안 → 27년 기준 세 단계. 27년 기준 합은 표의 27년 기준 열과 같은 값이다
// (수정 중 형식이 틀린 칸은 저장된 값으로 센다).
const totalPrev = computed(() => rows.value.reduce((s, r) => s + (r.prev_std_hc ?? 0), 0));
const totalProposal = computed(() => rows.value.reduce((s, r) => s + r.std_hc, 0));
const totalFinal = computed(() =>
  rows.value.reduce((s, r) => {
    const f = finalOf(r);
    return s + (Number.isNaN(f) ? savedFinalOf(r) : f);
  }, 0),
);
const totalChange = computed(() => totalFinal.value - totalPrev.value);
/** 합계 줄의 27년 기준 합. 인간미 조회 실패 중에는 인간미가 빠진 값이라 숫자 대신 사유를 쓴다. */
const totalFinalText = computed(() => (humBlocked.value ? '— (인간미 조회 실패)' : String(totalFinal.value)));

// ── 본인 행 ──────────────────────────────────────────────────────────────────
const { isAdmin, currentMember } = useAuth();
function isSelf(r: Row): boolean {
  return currentMember.value !== null && String(r.member_id) === currentMember.value.id;
}
// 로그인 회원 행이 표에 있을 때만 "내 줄 보기"를 보인다. 정렬이 바뀌어도 바로 본인 행으로 간다.
const selfRow = computed(() => rows.value.find(isSelf) ?? null);
/** 표 앞 본인 결과 한 줄(27년 기준 · 26년 대비). 저장된 값 기준이라 관리자 수정 중 입력에 흔들리지 않는다.
 *  인간미 조회 실패 중에는 인간미가 빠진 값이라 숫자를 막는다(표와 같은 규칙). */
const selfSummary = computed(() => {
  const r = selfRow.value;
  if (!r) return null;
  const final = savedFinalOf(r);
  return {
    id: r.member_id,
    final: humBlocked.value ? null : final,
    change: humBlocked.value || r.prev_std_hc === null ? null : final - r.prev_std_hc,
    dormant: Boolean(r.dormant_from),
    edited: confirmEditOf(r),
  };
});
// 도착한 본인 행을 짧게(1초) 바탕 펄스로 짚는다. 스크롤이 끝난 뒤(scrollend, 없으면 0.6초 뒤) 시작해야 눈에 들어온다.
// 움직임 줄이기 설정이면 펄스 없이 이동·포커스만 한다.
const flashId = ref<number | null>(null);
let flashTimer: ReturnType<typeof setTimeout> | undefined;
// 이전 호출의 scrollend 리스너. 연달아 누르거나 펄스 전에 언마운트되면 이것으로 함께 거둔다.
let flashAbort: AbortController | null = null;
function stopFlash(): void {
  clearTimeout(flashTimer);
  flashTimer = undefined;
  flashAbort?.abort();
  flashAbort = null;
}
function flashRow(id: number): void {
  stopFlash();
  flashId.value = null;
  const abort = new AbortController();
  flashAbort = abort;
  const start = (): void => {
    if (abort.signal.aborted) return;
    abort.abort();
    if (flashAbort === abort) flashAbort = null;
    clearTimeout(flashTimer);
    flashId.value = id;
    flashTimer = setTimeout(() => {
      flashId.value = null;
    }, 1000);
  };
  document.addEventListener('scrollend', start, { capture: true, once: true, signal: abort.signal });
  flashTimer = setTimeout(start, 600);
}
onBeforeUnmount(stopFlash);
function goSelfRow(): void {
  const r = selfRow.value;
  if (!r) return;
  const el = document.getElementById(`pp-name-${r.member_id}`);
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  el.focus({ preventScroll: true });
  if (!reduce) flashRow(r.member_id);
}

// ── 인간미 입력 · 저장 (관리자만) ────────────────────────────────────────────
const { toast } = useToast();
const editing = ref(false);
const saving = ref(false);
/** 마지막 저장 실패 사유. 저장 줄에 남겨 토스트를 놓쳐도 실패 사실과 다시 저장 경로가 보인다. */
const saveError = ref<string | null>(null);
/** 입력 중인 문자열. 빈 문자열은 '지움'이다. */
const draft = ref<Record<number, string>>({});
const EDIT_BUTTON_ID = 'pp-hum-edit';
const ERROR_ID = 'pp-hum-error';

/** 입력 문자열 → 값. 비어 있으면 null, 범위·정수가 아니면 NaN. 앞의 + 와 − (U+2212) 도 받는다. */
function parseHumanity(raw: string | number): number | null {
  const t = String(raw ?? '').trim().replace(MINUS, '-');
  if (t === '') return null;
  const n = Number(t);
  if (!Number.isInteger(n) || n < HUMANITY_MIN || n > HUMANITY_MAX) return NaN;
  return n;
}
function isInvalid(r: Row): boolean {
  const d = draft.value[r.member_id];
  return d !== undefined && Number.isNaN(parseHumanity(d));
}
// 오류 표시 시점 : 칸을 떠날 때(blur) 또는 저장을 누를 때. "−3" 을 치려고 "−" 만 넣은 순간에는 경고하지 않는다.
const touched = ref<Set<number>>(new Set());
const saveAttempted = ref(false);
function markTouched(memberId: number): void {
  if (touched.value.has(memberId)) return;
  touched.value = new Set(touched.value).add(memberId);
}
/** 화면에 오류로 보일 칸. 형식이 틀렸고, 칸을 떠났거나 저장을 시도한 경우. */
function showInvalid(r: Row): boolean {
  return isInvalid(r) && (saveAttempted.value || touched.value.has(r.member_id));
}
const invalidRows = computed(() => sorted.value.filter(isInvalid));
const hasInvalid = computed(() => invalidRows.value.length > 0);
const shownInvalidRows = computed(() => sorted.value.filter(showInvalid));
const changed = computed(() =>
  rows.value.filter((r) => {
    const d = draft.value[r.member_id];
    return d !== undefined && !Number.isNaN(parseHumanity(d)) && parseHumanity(d) !== (r.humanity ?? null);
  }),
);

function focusInput(memberId: number): void {
  void nextTick(() => {
    document.querySelector<HTMLInputElement>(`#hum-${memberId}`)?.focus();
  });
}
function focusEditButton(): void {
  void nextTick(() => {
    document.getElementById(EDIT_BUTTON_ID)?.focus();
  });
}

function startEdit(focusId?: number): void {
  // 인간미를 못 읽은 상태에서 빈 칸을 보고 입력하면 저장된 값을 덮어쓴다. 다시 불러올 때까지 막는다.
  if (humBlocked.value) return;
  draft.value = Object.fromEntries(rows.value.map((r) => [r.member_id, r.humanity == null ? '' : String(r.humanity)]));
  touched.value = new Set();
  saveAttempted.value = false;
  saveError.value = null;
  editing.value = true;
  // 셀을 직접 눌러 들어온 경우 해당 입력창에 바로 커서를 둔다.
  if (focusId !== undefined) focusInput(focusId);
}
function endEdit(): void {
  editing.value = false;
  draft.value = {};
  touched.value = new Set();
  saveAttempted.value = false;
  saveError.value = null;
}
/** 저장된 값과 다른 칸이 하나라도 있는지 (형식이 틀린 입력도 포함). 취소 확인 여부를 정한다. */
const dirtyRows = computed(() =>
  rows.value.filter((r) => {
    const d = draft.value[r.member_id];
    return d !== undefined && d.trim() !== (r.humanity == null ? '' : String(r.humanity));
  }),
);
const dirty = computed(() => dirtyRows.value.length > 0);
// 취소 : 바뀐 칸이 있으면 확인 창을 먼저 띄운다 (저장 버튼 옆이라 잘못 누르기 쉽다).
const discardOpen = ref(false);
/** 화면 이동 중 띄운 확인 창이면 답을 기다리는 라우터 가드의 resolve. 창 문구·버튼 이름도 이동용으로 바꾼다. */
let leaveResolve: ((ok: boolean) => void) | null = null;
const leavePending = ref(false);
function settleLeave(ok: boolean): void {
  const resolve = leaveResolve;
  leaveResolve = null;
  leavePending.value = false;
  resolve?.(ok);
}
// 창을 "계속 수정"·Esc·바깥 클릭으로 닫으면 이동을 취소한다.
watch(discardOpen, (open) => {
  if (open) leavePending.value = leaveResolve !== null;
  else settleLeave(false);
});
function cancelEdit(): void {
  if (saving.value) return;
  if (dirty.value) {
    discardOpen.value = true;
    return;
  }
  endEdit();
  focusEditButton();
}
function discardEdit(): void {
  const leaving = leaveResolve !== null;
  // 이동 허락을 창 닫힘(watch 의 취소 처리)보다 먼저 보낸다.
  settleLeave(true);
  discardOpen.value = false;
  endEdit();
  if (!leaving) focusEditButton();
}
const refreshRetrying = ref(false);
async function retryRefresh(): Promise<void> {
  if (refreshRetrying.value) return;
  refreshRetrying.value = true;
  humStatus.value = '';
  const ok = await load({ silent: true });
  refreshRetrying.value = false;
  if (ok) {
    refreshFailed.value = false;
    humStatus.value = '다시 불러오기 완료 · 서버 값으로 표시';
    void nextTick(() => {
      const target = document.getElementById(EDIT_BUTTON_ID) ?? tableEl.value;
      target?.focus({ preventScroll: true });
    });
  } else if (!humError.value) {
    humStatus.value = '다시 불러오기 실패 · 잠시 뒤 다시 시도';
  }
}
// 저장 버튼은 바로 보내지 않고 변경 건수와 이름을 보여 주는 확인 창을 먼저 연다.
// 인간미는 27년 기준에 바로 더해지므로 잘못 누른 저장을 한 번 걸러 준다.
// 형식이 틀린 칸이 있으면 창을 열지 않고 첫 오류 칸으로 포커스를 옮긴다 (Enter 저장 경로).
const confirmOpen = ref(false);
/** 변경 없이 Enter·저장을 누른 직후 저장 줄에 "바뀐 값 없음"을 보인다. 입력이 바뀌거나 수정을 다시 시작하면 거둔다. */
const noChangeNotice = ref(false);
/** 저장 줄 live 영역 문구. 행동이 필요한 상태만 읽고, 건수·기본 안내는 비워 입력 중 반복 낭독을 막는다. */
const saveLiveMsg = computed(() => {
  if (saving.value) return '저장 중…';
  if (shownInvalidRows.value.length) {
    return `인간미는 −5 ~ +5 사이 정수만 입력 가능 · 확인 필요 : ${shownInvalidRows.value.map((r) => r.member_name).join(' · ')}`;
  }
  if (saveError.value && changed.value.length) return `저장 실패 : ${saveError.value} · 입력값 ${changed.value.length}건 유지, 다시 저장 가능`;
  if (noChangeNotice.value) return '바뀐 값 없음 · 인간미 칸 값을 바꾼 뒤 저장';
  return '';
});
watch(draft, () => (noChangeNotice.value = false), { deep: true });
function requestSave(): void {
  if (saving.value) return;
  if (hasInvalid.value) {
    saveAttempted.value = true;
    focusInput(invalidRows.value[0].member_id);
    return;
  }
  // 바뀐 값이 없으면 조용히 넘기지 않고 저장 줄 문구로 알린다 (저장 버튼은 aria-disabled 라 눌러도 이 경로로 온다).
  if (changed.value.length === 0) {
    noChangeNotice.value = true;
    return;
  }
  confirmOpen.value = true;
}
/** 확인 창 목록 : 이름, 인간미 기존 값 → 새 값, 그 결과인 27년 기준 변화와 26년 대비 증감.
 *  27년 기준은 표와 같은 식(27년 제안 + 인간미)이다. 저장 뒤에는 서버 값으로 다시 표시한다. */
// 인간미 저장 확인 창의 변경 목록 : 실제로 세로로 넘칠 때만 키보드 초점·이름을 붙인다.
// 1~2건이라 다 보이면 Tab 정지점이 하나 더 생기지 않게 한다 (정책 화면 v-scroll-region 의 세로판).
function syncScrollList(el: HTMLElement): void {
  if (el.scrollHeight > el.clientHeight + 1) {
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', '인간미 변경 목록');
  } else {
    el.removeAttribute('tabindex');
    el.removeAttribute('aria-label');
  }
}
const vScrollList: Directive<HTMLElement> = {
  mounted(el) {
    // 대화상자가 그려진 뒤 크기가 정해지므로 다음 틱에 한 번 더 본다.
    syncScrollList(el);
    void nextTick(() => syncScrollList(el));
  },
  updated(el) {
    syncScrollList(el);
  },
};
const confirmItems = computed(() =>
  changed.value.map((r) => {
    const next = parseHumanity(draft.value[r.member_id] ?? '');
    const finalTo = r.std_hc + (next ?? 0);
    const change = r.prev_std_hc === null ? null : finalTo - r.prev_std_hc;
    return {
      id: r.member_id,
      name: r.member_name,
      from: r.humanity == null ? '미입력' : fmtSignedInt(r.humanity),
      to: next === null ? '지움' : fmtSignedInt(next),
      finalFrom: savedFinalOf(r),
      finalTo,
      change,
    };
  }),
);
// 저장이 끝날 때까지 확인 창을 띄워 두고(busy : 닫기 막음) 끝나면 닫는다.
// 성공하면 "인간미 수정" 버튼으로 포커스를 돌려준다. 실패하면 창이 닫히며 저장 버튼으로 돌아간다.
async function confirmSave(): Promise<void> {
  const ok = await saveEdit();
  confirmOpen.value = false;
  if (ok) focusEditButton();
}
async function saveEdit(): Promise<boolean> {
  if (hasInvalid.value || changed.value.length === 0 || saving.value || humBlocked.value) return false;
  saving.value = true;
  saveError.value = null;
  try {
    const items = changed.value.map((r) => ({ member_id: r.member_id, adj: parseHumanity(draft.value[r.member_id] ?? '') }));
    const { data, error: err } = await supabase.rpc('save_handicap_humanity', { p_year: YEAR, p_items: items });
    if (err) throw err;
    const res = data as { ok: boolean; message?: string; saved?: number };
    if (!res.ok) throw new Error(res.message ?? '');
    // 저장이 끝난 값은 먼저 표에 반영한다. 재조회가 실패해도 표가 저장 전 값으로 남아
    // 관리자가 저장이 안 된 줄 알고 다시 입력하지 않게 한다.
    const savedMap = new Map(items.map((it) => [it.member_id, it.adj]));
    rows.value = rows.value.map((r) => (savedMap.has(r.member_id) ? { ...r, humanity: savedMap.get(r.member_id) ?? null } : r));
    // 서버가 받은 값을 다시 읽어 화면과 DB 가 어긋나지 않게 한다. 표는 그대로 둔 채 값만 바꾼다.
    const reloaded = await load({ silent: true });
    // 인간미만 못 읽은 경우(humError)는 산정결과를 새로 받았고 자체 경고 상자가 따로 뜬다.
    refreshFailed.value = !reloaded && !humError.value;
    endEdit();
    toast({
      title: '인간미 저장 완료',
      description: reloaded ? `${res.saved ?? items.length}건 반영` : `${res.saved ?? items.length}건 반영 · 화면 갱신 실패, 새로고침 필요`,
    });
    return true;
  } catch (e) {
    // 제목·접두("인간미 저장 실패", "저장 실패 : ")가 이미 실패를 말하므로 원인·조치만 남긴다.
    // fallback 을 "…못했음" 형으로 줘야 errorCause 가 접두를 뗀다(영문 원문 오류 때 "서버 오류 · 서버 오류" 반복 방지).
    saveError.value = errorCause(describeError(e, '인간미를 저장하지 못했음'));
    toast({
      title: '인간미 저장 실패',
      description: `${saveError.value} · 입력값은 그대로 유지, 다시 저장 가능`,
      variant: 'destructive',
    });
    return false;
  } finally {
    saving.value = false;
  }
}

// 하단 저장 줄 높이를 재서 부모에 알린다. 문구가 두 줄이 되거나 글자를 키워도 실제 높이를 따른다.
// 저장 줄은 결과 섹션 상자 안에서만 sticky 라서, 참조 버튼으로 다른 섹션에 가면 화면에서 사라진다.
// 그때는 0 을 알려 "읽던 곳으로" 알약이 빈 간격 없이 바닥으로 내려오게 한다.
const saveBarEl = ref<HTMLElement | null>(null);
let saveBarObserver: ResizeObserver | null = null;
let saveBarVisibility: IntersectionObserver | null = null;
let saveBarVisible = true;
function emitSaveBarHeight(el: HTMLElement): void {
  emit('save-bar-resize', saveBarVisible ? el.offsetHeight : 0);
}
function stopSaveBarObservers(): void {
  saveBarObserver?.disconnect();
  saveBarObserver = null;
  saveBarVisibility?.disconnect();
  saveBarVisibility = null;
}
watch(saveBarEl, (el) => {
  stopSaveBarObservers();
  saveBarVisible = true;
  if (!el) {
    emit('save-bar-resize', 0);
    return;
  }
  emitSaveBarHeight(el);
  if (typeof ResizeObserver !== 'undefined') {
    saveBarObserver = new ResizeObserver(() => emitSaveBarHeight(el));
    saveBarObserver.observe(el);
  }
  if (typeof IntersectionObserver !== 'undefined') {
    saveBarVisibility = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      saveBarVisible = entry.isIntersecting;
      emitSaveBarHeight(el);
    });
    saveBarVisibility.observe(el);
  }
});
onBeforeUnmount(() => {
  stopSaveBarObservers();
  emit('save-bar-resize', 0);
});

// 저장된 값과 다른 칸이 있으면(형식이 틀린 입력 포함) 이탈 경고를 건다. 취소 확인(dirty)과 같은 기준이다.
const hasUnsaved = computed(() => editing.value && dirty.value);
watch(hasUnsaved, (on) => {
  if (on) window.addEventListener('beforeunload', warnBeforeUnload);
  else window.removeEventListener('beforeunload', warnBeforeUnload);
});
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload));

// 앱 안에서 다른 화면으로 옮길 때도 미저장 입력을 확인한다 (beforeunload 는 새로고침·탭 닫기만 잡는다).
// 라우터 밖(단위 테스트 렌더 등)에서는 가드를 걸 곳이 없으므로 건너뛴다.
if (inject(matchedRouteKey, null)?.value) {
  // 브라우저 기본 confirm 대신 취소 확인과 같은 앱 안 창을 띄우고, 고른 답으로 이동을 정한다.
  onBeforeRouteLeave(() => {
    if (!hasUnsaved.value) return true;
    settleLeave(false);
    return new Promise<boolean>((resolve) => {
      leaveResolve = resolve;
      discardOpen.value = true;
    });
  });
}

// 열 단계 : 375px 4열(성명·27년 제안·인간미·27년 기준) → 640px 6열(+26년 기준·26년 대비) → 1024px 9열.
// '26년 대비'(인간미 포함 최종 변동)는 6번·상세 ⑦⑧ 의 '산정 증감'(한도 대상)과 다른 값이라 열 이름을 '증감'으로 두지 않는다.
// 가로 스크롤 없이 폭 안에 들어가야 열 제목 sticky 가 main 기준으로 걸린다. 숨은 값은 성명을 눌러 상세 창에서 본다.
const COLS: { key: SortKey; label: string; cls: string }[] = [
  { key: 'member_name', label: '성명', cls: 'pp-col-name' },
  { key: 'std_hc_2025', label: '25년 기준', cls: 'num pp-hide-md' },
  { key: 'prev_std_hc', label: '26년 기준', cls: 'num pp-hide-sm' },
  { key: 'std_hc', label: '27년 제안', cls: 'num pp-col-proposal' },
  { key: 'humanity', label: '인간미', cls: 'num pp-col-hum' },
  { key: 'final', label: '27년 기준', cls: 'num pp-col-final' },
  { key: 'final_change', label: '26년 대비', cls: 'num pp-hide-sm' },
  { key: 'w_avg', label: '가중평균 오버파', cls: 'num pp-hide-md' },
  { key: 'attend_rate', label: '26년 참석률', cls: 'num pp-hide-md' },
];
</script>

<template>
  <div>
    <!-- 불러오는 중·실패·빈 상태는 다른 화면과 같은 AsyncState 로 그린다 (골격 · 다시 시도). -->
    <AsyncState
      :loading="loading"
      :error="error"
      :empty="rows.length === 0"
      label="산정결과"
      :skeleton-rows="8"
      empty-title="표시할 산정결과 없음"
      empty-hint="27년 산정결과가 등록되면 표시 · 관리자에게 문의"
      @retry="load()"
    >
      <!-- 인간미 조회 실패 : 빈 값으로 삼키지 않고 표 위에 사유·영향·다시 시도를 둔다.
           27년 기준·증감·총합은 '—' 로 막고 인간미 수정은 잠근다. 다시 시도 결과는 아래 상시 live 영역이 읽는다. -->
      <Alert v-if="humError" variant="warning" class="pp-hum-alert">
        <div class="pp-hum-alert-body">
          <p :id="HUM_ERROR_ID" class="m-0">
            <strong>인간미 불러오기 실패</strong> : {{ humError }}
            <br />27년 기준·증감·총합 표시 중지 (인간미 미반영 값) · 27년 제안만 표시<template v-if="isAdmin"> · 인간미 수정 잠금</template>
          </p>
          <Button
            variant="outline"
            size="bar"
            class="gap-1.5 shrink-0 sm:pointer-coarse:h-11"
            :aria-disabled="humRetrying || undefined"
            @click="retryHumanity"
          >
            <RefreshCw class="h-4 w-4" aria-hidden="true" />
            {{ humRetrying ? '다시 불러오는 중…' : '다시 시도' }}
          </Button>
        </div>
      </Alert>
      <!-- 저장 성공 뒤 재조회 실패 : 표는 저장한 값으로 바꿔 두고, 서버 값 확인 수단을 표 위에 남긴다. -->
      <Alert v-if="refreshFailed && !humError" variant="warning" class="pp-hum-alert">
        <div class="pp-hum-alert-body">
          <p class="m-0">
            <strong>인간미 저장 완료</strong> : 화면 갱신 실패
            <br />표는 저장한 값으로 표시 · 서버 값 확인은 다시 불러오기
          </p>
          <Button
            variant="outline"
            size="bar"
            class="gap-1.5 shrink-0 sm:pointer-coarse:h-11"
            :aria-disabled="refreshRetrying || undefined"
            @click="retryRefresh"
          >
            <RefreshCw class="h-4 w-4" aria-hidden="true" />
            {{ refreshRetrying ? '다시 불러오는 중…' : '다시 불러오기' }}
          </Button>
        </div>
      </Alert>
      <p class="sr-only" role="status" aria-live="polite">{{ humStatus }}</p>
      <!-- 로그인 회원 본인 결과 한 줄. 17행 표에서 자기 행을 찾기 전에 결론(27년 기준 · 26년 대비)을 먼저 보인다.
           바탕은 표의 본인 행과 같은 --row-self 라 아래 표의 "나" 행과 같은 대상임을 잇는다. -->
      <div v-if="selfSummary" class="pp-self-sum">
        <p class="pp-self-sum-text">
          <strong>내 27년 기준</strong>
          <span class="pp-std pp-self-sum-num">{{ selfSummary.final ?? '—' }}</span>
          <template v-if="selfSummary.final === null"> · 인간미 조회 실패로 표시 중지</template>
          <template v-else-if="selfSummary.change !== null"> · 26년 대비
            <span :class="deltaClass(selfSummary.change)">{{ fmtChange(selfSummary.change) }} {{ deltaLabel(selfSummary.change) }}</span></template>
          <template v-if="selfSummary.dormant"> · 휴면 중 참고값</template>
          <template v-if="selfSummary.edited"> · 확정 후 수정<template v-if="selfSummary.edited.on"> {{ selfSummary.edited.on }}</template></template>
        </p>
        <div class="pp-self-sum-actions">
          <Button variant="outline" size="bar" class="sm:pointer-coarse:h-11" @click="selectedId = selfSummary.id">산정 근거 보기</Button>
          <!-- 로그인 회원 본인 행 바로 가기. 본인 행이 표에 있을 때만 보인다. -->
          <Button v-if="selfRow" variant="outline" size="bar" class="sm:pointer-coarse:h-11" @click="goSelfRow">내 줄 보기</Button>
        </div>
      </div>
      <!-- 표 앞에는 핵심 한 줄만 둔다(21차 : 375px 한 줄에 들도록 축약, 산식 ①~⑨ 안내는 상세 창 머리가 맡는다).
           증감·배지 뜻은 표 아래 "표 읽는 법"에 있다. 관리자 버튼은 같은 줄 오른쪽 끝. -->
      <div class="pp-head-row">
        <p class="pp-legend-lead">
          <strong>27년 기준</strong> = 27년 제안 + <span class="pp-hum-legend">인간미</span> · 성명 눌러 근거
        </p>
        <div class="pp-head-actions">
          <div v-if="isAdmin" class="pp-edit-bar">
            <Button
              v-if="!editing"
              :id="EDIT_BUTTON_ID"
              variant="outline"
              size="bar"
              class="aria-disabled:opacity-50 aria-disabled:cursor-not-allowed sm:pointer-coarse:h-11"
              :aria-disabled="humBlocked || undefined"
              :aria-describedby="humBlocked ? HUM_ERROR_ID : undefined"
              @click="startEdit()"
            >인간미 수정</Button>
          </div>
        </div>
      </div>
      <div class="policy-table-wrap pp-results-wrap">
        <table ref="tableEl" tabindex="-1" class="policy-table pp-results" :aria-busy="saving || undefined">
          <caption class="sr-only">회원별 27년 기준핸디 산정결과 · 열 머리글을 누르면 정렬</caption>
          <thead>
            <tr>
              <th
                v-for="c in COLS"
                :key="c.key"
                scope="col"
                :class="c.cls"
                :aria-sort="ariaSort(c.key)"
              >
                <button type="button" class="pp-sort" @click="setSort(c.key)">
                  <span>{{ c.label }}</span>
                  <!-- 정렬 상태는 aria-sort 가 알리고 아이콘은 화면용 보조다 (연간 랭킹과 같은 아이콘). -->
                  <component
                    :is="sortIcon(c.key)"
                    class="pp-sort-icon"
                    :class="{ 'pp-sort-active': sortKey === c.key }"
                    aria-hidden="true"
                  />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-for="r in sorted" :key="r.member_id">
              <tr class="pp-row" :class="{ 'pp-row-self': isSelf(r), 'pp-row-invalid': editing && showInvalid(r), 'pp-row-flash': flashId === r.member_id }">
                <th scope="row">
                  <button :id="`pp-name-${r.member_id}`" type="button" class="pp-expand" @click="selectedId = r.member_id">
                    {{ r.member_name }}
                  </button>
                  <!-- 로그인한 회원 본인 행. 배경색과 함께 글자 단서("나")를 붙인다. -->
                  <span v-if="isSelf(r)" class="policy-flag pp-flag-self">나</span>
                  <span
                    v-if="r.dormant_from"
                    class="policy-flag pp-flag-dormant"
                  >휴면</span>
                  <!-- 휴면 회원은 휴면만 표시한다. 한도·부족은 휴면에 포함되므로 따로 보이지 않는다. -->
                  <span v-if="r.capped && !r.dormant_from" class="policy-flag pp-flag-cap">한도 적용</span>
                  <span v-if="r.low_sample && !r.dormant_from" class="policy-flag pp-flag-low">표본 부족</span>
                  <!-- 2026-12-05 확정 뒤 인간미를 바꾼 행. 1월 월간 핸디와 값이 다를 수 있어 회원에게도 밝힌다. -->
                  <span v-if="confirmEditOf(r)" class="policy-flag pp-flag-edited">확정 후 수정</span>
                </th>
                <td class="num pp-hide-md">{{ r.std_hc_2025 ?? '—' }}</td>
                <td class="num pp-hide-sm">{{ r.prev_std_hc ?? '—' }}</td>
                <td class="num pp-proposal">{{ r.std_hc }}</td>
                <!-- 칸을 떠나면(focusout 은 안쪽 입력에서 올라온다) 그 칸의 형식 오류를 보인다. -->
                <td class="num pp-hum" :class="humClass(r)" @focusout="editing && markTouched(r.member_id)">
                  <!-- 글자 입력 칸 : number 입력은 "+2" 같은 부호 입력을 빈 값으로 넘겨 조용히 '지움'이 되므로 text 로 받는다.
                       범위·정수 검증은 parseHumanity 가 맡고, 오류 표시는 칸을 떠날 때·저장할 때 한다. -->
                  <Input
                    v-if="editing"
                    v-model="draft[r.member_id]"
                    type="text"
                    autocomplete="off"
                    :maxlength="3"
                    :id="`hum-${r.member_id}`"
                    size="cell"
                    :class="cn('mx-auto sm:pointer-coarse:h-11 w-12 sm:w-14 text-center font-bold', humClass(r), showInvalid(r) && 'bg-destructive/10')"
                    :ariaLabel="`${r.member_name} 인간미 (${fmtSignedInt(HUMANITY_MIN)} ~ ${fmtSignedInt(HUMANITY_MAX)} 정수)`"
                    :ariaInvalid="showInvalid(r)"
                    :ariaDescribedby="showInvalid(r) ? ERROR_ID : undefined"
                    @keydown.enter.prevent="requestSave"
                  />
                  <!-- 버튼 이름은 보이는 값으로 시작한다(WCAG 2.5.3). 누구의 무슨 칸인지는 sr-only 로 덧붙인다. -->
                  <!-- 인간미 조회 실패 : 빈 칸을 보고 입력해 저장된 값을 덮어쓰지 않게 칸 버튼도 거둔다. -->
                  <template v-else-if="humBlocked">—<span class="sr-only"> 조회 실패</span></template>
                  <button
                    v-else-if="isAdmin"
                    type="button"
                    class="pp-hum-cell"
                    @click="startEdit(r.member_id)"
                  >{{ r.humanity == null ? '—' : fmtSignedInt(r.humanity) }}<span class="sr-only"> {{ r.member_name }} 인간미, 눌러 입력</span></button>
                  <template v-else>{{ r.humanity == null ? '—' : fmtSignedInt(r.humanity) }}</template>
                </td>
                <td class="num pp-std pp-final">
                  {{ fmtFinal(r) }}<span v-if="humBlocked" class="sr-only"> 인간미 조회 실패로 표시 중지</span>
                  <!-- 좁은 화면은 숨은 증감 열(26년 기준 대비 최종 변동)을 이 칸 아래 캡션으로 합친다. -->
                  <!-- 비교 기준("26년 대비")을 값 앞에 붙인다. 바로 왼쪽 인간미 열도 ±정수라 기준 없이는 인간미로 읽힌다.
                       폭이 모자라면 기준과 값이 각자 한 덩어리로 두 줄이 된다. -->
                  <small v-if="finalChange(r) !== null" class="pp-sm-cap">
                    <span class="pp-sm-cap-base">26년 대비</span>
                    <span class="pp-sm-cap-val" :class="deltaClass(finalChange(r))">{{ fmtChange(finalChange(r)) }} {{ deltaLabel(finalChange(r)) }}</span>
                  </small>
                </td>
                <td class="num pp-hide-sm" :class="deltaClass(finalChange(r))">
                  {{ fmtChange(finalChange(r)) }}
                </td>
                <td class="num pp-hide-md">{{ fmt(r.w_avg) }}</td>
                <td class="num pp-hide-md">{{ fmtPct(r.attend_rate) }}</td>
              </tr>
            </template>
          </tbody>
          <tfoot>
            <tr>
              <!-- 보이는 열 수(4·6·9)에 맞는 칸을 따로 둔다. 숨은 열까지 colspan 으로 잡으면 빈 열이 폭을 나눠 가진다. -->
              <td colspan="4" class="pp-foot-sm">
                <strong>핸디 총합</strong>
                <span class="pp-foot-step">26년 기준 {{ totalPrev }}</span>
                <span class="pp-foot-step">27년 제안 {{ totalProposal }}</span>
                <span class="pp-foot-step"><strong>27년 기준 {{ totalFinalText }}</strong>
                  <template v-if="!humBlocked">(<span :class="deltaClass(totalChange)">{{ fmtSignedInt(totalChange) }} {{ deltaLabel(totalChange) }}</span>)</template></span>
              </td>
              <td colspan="6" class="pp-foot-md">
                <strong>핸디 총합</strong> : 26년 기준 {{ totalPrev }} → 27년 제안 {{ totalProposal }} →
                <strong>27년 기준 {{ totalFinalText }}</strong>
                <template v-if="!humBlocked">(<span :class="deltaClass(totalChange)">{{ fmtSignedInt(totalChange) }} {{ deltaLabel(totalChange) }}</span>)</template>
              </td>
              <td colspan="9" class="pp-foot-lg">
                <strong>핸디 총합</strong> : 26년 기준 {{ totalPrev }} → 27년 제안 {{ totalProposal }} →
                <strong>27년 기준 {{ totalFinalText }}</strong>
                <template v-if="!humBlocked">(<span :class="deltaClass(totalChange)">{{ fmtSignedInt(totalChange) }} {{ deltaLabel(totalChange) }}</span>)</template>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- 수정 중 하단 고정 저장 줄. 긴 표 아래쪽 회원을 고친 뒤에도 저장·취소가 엄지 닿는 곳에 남는다.
           main 이 스크롤을 맡고 섹션 상자는 overflow: clip 이라 sticky bottom-0 이 하단 탭 바로 위에 붙는다.
           상태 문구는 오류 칸·저장 버튼의 aria-describedby 가 가리키는 설명문이다. 칸 값이 바뀔 때마다 건수를 읽지 않도록
           live 영역은 따로 두고, 행동이 필요한 상태(저장 중·형식 오류·저장 실패·바뀐 값 없음)만 읽는다. -->
      <div v-if="editing" ref="saveBarEl" class="pp-save-bar">
        <p
          :id="ERROR_ID"
          class="pp-save-msg"
          :class="(shownInvalidRows.length || saveError) && !saving ? 'text-destructive' : 'text-muted-foreground'"
        >
          <template v-if="saving">저장 중…</template>
          <template v-else-if="shownInvalidRows.length">
            인간미는 −5 ~ +5 사이 정수만 입력 가능 · 확인 필요 : {{ shownInvalidRows.map((r) => r.member_name).join(' · ') }}
          </template>
          <!-- 저장 실패는 토스트와 함께 이 줄에 남긴다. 입력값은 그대로 두고 같은 버튼으로 다시 저장한다. -->
          <template v-else-if="saveError && changed.length">
            저장 실패 : {{ saveError }} · 입력값 {{ changed.length }}건 유지, 다시 저장 가능
          </template>
          <template v-else-if="changed.length">저장하지 않은 변경 {{ changed.length }}건</template>
          <template v-else-if="noChangeNotice">바뀐 값 없음 · 인간미 칸 값을 바꾼 뒤 저장</template>
          <template v-else>인간미 칸에 −5 ~ +5 정수 입력 · 비우면 지움</template>
        </p>
        <p class="sr-only" role="status" aria-live="polite">{{ saveLiveMsg }}</p>
        <div class="pp-save-actions">
          <Button variant="outline" size="bar" class="sm:pointer-coarse:h-11" :disabled="saving" @click="cancelEdit">취소</Button>
          <!-- 바뀐 값이 없을 때는 disabled 대신 aria-disabled : 탭 순서에 남아 사유(저장 줄 문구)를 읽고, 누르면 "바뀐 값 없음"을 알린다. -->
          <Button
            size="bar"
            class="aria-disabled:opacity-50 aria-disabled:cursor-not-allowed sm:pointer-coarse:h-11"
            :disabled="saving"
            :aria-disabled="(changed.length === 0 && !hasInvalid) || undefined"
            :aria-describedby="ERROR_ID"
            @click="requestSave"
          >
            {{ saving ? '저장 중…' : `${saveError ? '다시 저장' : '저장'}${changed.length ? ` (${changed.length}건)` : ''}` }}
          </Button>
        </div>
      </div>

      <!-- 표 읽는 법 : 배지는 해당 행이 보일 때 뜻이 생기므로 표 앞이 아니라 표 바로 아래에 둔다. -->
      <ul class="pp-legend pp-legend-after" aria-label="표 읽는 법">
        <li>인간미는 관리자가 −5 ~ +5 정수로 가감하는 보정값 (<span class="pp-hum-legend">청록 글자</span>) · — : 미입력(0으로 계산)</li>
        <li><strong>26년 대비</strong> : 27년 기준 − 26년 기준 (인간미 포함) · 좁은 화면은 27년 기준 칸 아래 표시</li>
        <li>한도(−2 ~ +3, 표본 부족 ±1)는 ⑦ → ⑧ 산정 증감에만 적용 · 인간미는 한도 적용 후 더해 26년 대비가 한도를 넘을 수 있음</li>
        <li class="pp-legend-flags">
          <span class="pp-legend-item"><span class="policy-flag pp-flag-cap">한도 적용</span>산정 증감(⑦)이 한도 초과</span>
          <span class="pp-legend-item"><span class="policy-flag pp-flag-low">표본 부족</span>가중 라운드 3.00 미만</span>
          <span class="pp-legend-item"><span class="policy-flag pp-flag-dormant">휴면</span>복귀 전 참고값</span>
          <span class="pp-legend-item"><span class="policy-flag pp-flag-edited">확정 후 수정</span>2026-12-05 확정 뒤 인간미 변경 · 1월 월간 핸디 자동 변경 안 됨</span>
        </li>
      </ul>

      <!-- 인쇄 전용: 성명을 눌러야 보이는 모달 상세는 종이에 나오지 않으므로, 같은 근거를 표 한 장으로 따로 낸다.
           열 순서와 번호는 산식 ①~⑨ 와 같다. 화면에서는 숨김. -->
      <div class="pp-print-only" aria-hidden="true">
        <p class="policy-note">산정 근거 (회원별 상세) · 번호는 산식 단계 · W = Winner, M = Medalist, H = Host</p>
        <table class="policy-table pp-detail-print">
          <thead>
            <tr>
              <th scope="col">성명</th>
              <th scope="col">① A 평균</th>
              <th scope="col">① B 평균</th>
              <th scope="col">① C 평균</th>
              <th scope="col">② 가중 라운드</th>
              <th scope="col">③ 가중평균 오버파</th>
              <th scope="col">④ 가중 시상 W/M/H</th>
              <th scope="col">④ 시상 원점수</th>
              <th scope="col">⑤ 시상보정</th>
              <th scope="col">⑥ 산출핸디</th>
              <th scope="col">⑦ 반영률</th>
              <th scope="col">⑦ 한도 적용 전 산정 증감</th>
              <th scope="col">⑧ 한도 적용 후 산정 증감</th>
              <th scope="col">비고</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in sorted" :key="r.member_id">
              <th scope="row">{{ r.member_name }}</th>
              <td class="num">{{ fmt(r.avg_a) }}</td>
              <td class="num">{{ fmt(r.avg_b) }}</td>
              <td class="num">{{ fmt(r.avg_c) }}</td>
              <td class="num">{{ fmt(r.w_sum, 2) }}</td>
              <td class="num">{{ fmt(r.w_avg) }}</td>
              <td class="num">{{ fmtAwardCounts(r) }}</td>
              <td class="num">{{ fmtSigned3(r.award_raw) }}</td>
              <td class="num">{{ fmtSigned2(r.award_adj) }}</td>
              <td class="num">{{ fmt(r.calc_hc) }}</td>
              <td class="num">{{ r.apply_rate === null ? '—' : (r.apply_rate * 100).toFixed(1) + '%' }}</td>
              <td class="num">{{ fmtSigned2(r.raw_delta) }}</td>
              <td class="num">{{ fmtSigned2(r.final_delta) }}</td>
              <td class="pp-left">{{ printNote(r) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </AsyncState>

    <Dialog v-model:open="confirmOpen" label="인간미 저장 확인" content-class="sm:max-w-sm" :busy="saving">
      <div class="space-y-3 px-1 pt-1">
        <h2 class="text-base font-bold m-0">인간미 {{ confirmItems.length }}건 저장</h2>
        <!-- 27년 기준은 2026-12-05 연말모임에서 확정돼 2027-01 월간 핸디로 이미 옮겨졌다(p18).
             save_handicap_humanity 는 인간미만 바꾸고 월간 핸디는 다시 계산하지 않으므로, 확정값 변경이라는 점과 함께 알린다. -->
        <p role="note" class="m-0 rounded-md border border-warning-border bg-warning-surface px-3 py-2 text-sm text-foreground">
          <strong>확정값 변경</strong> : 2026-12-05 연말모임 확정 27년 기준 수정 · 이미 적용된 1월 월간 핸디는 자동 변경 안 됨
        </p>
        <p class="text-sm text-muted-foreground m-0">아래 값으로 27년 기준 변경 · 저장 후 서버 값으로 다시 표시</p>
        <!-- 변경이 많으면 목록이 스크롤된다. 안에 초점 갈 곳이 없어 목록 자체를 초점 가능한 영역으로 둔다(키보드로 끝까지 확인). -->
        <ul v-scroll-list class="m-0 max-h-72 list-none overflow-y-auto p-0 text-sm">
          <li v-for="it in confirmItems" :key="it.id" class="space-y-0.5 border-b border-border py-2">
            <div class="flex items-baseline justify-between gap-3">
              <span class="font-bold">{{ it.name }}</span>
              <span><span class="text-muted-foreground">인간미</span> <span class="font-mono">{{ it.from }} → {{ it.to }}</span></span>
            </div>
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-muted-foreground">27년 기준</span>
              <span>
                <span class="font-mono font-bold">{{ it.finalFrom }} → {{ it.finalTo }}</span>
                <span v-if="it.change !== null" :class="deltaClass(it.change)"> (26년 대비 {{ fmtChange(it.change) }} {{ deltaLabel(it.change) }})</span>
              </span>
            </div>
          </li>
        </ul>
        <div class="flex justify-end gap-2 pt-1">
          <!-- 저장 줄 "취소"(수정 종료)와 뜻이 달라 버리기 창과 같은 "계속 수정"으로 부른다. -->
          <Button variant="outline" :disabled="saving" @click="confirmOpen = false">계속 수정</Button>
          <!-- 주의 상자(확정값 변경)와 같은 말로 행동을 부른다. -->
          <Button :disabled="saving" @click="confirmSave">{{ saving ? '저장 중…' : '확정값 변경 저장' }}</Button>
        </div>
      </div>
    </Dialog>

    <!-- 변경이 있는 상태의 취소. 저장 버튼 옆이라 잘못 누르면 입력이 전부 사라진다. -->
    <Dialog v-model:open="discardOpen" label="인간미 변경 취소 확인" content-class="sm:max-w-sm">
      <div class="space-y-3 px-1 pt-1">
        <h2 class="text-base font-bold m-0">저장하지 않은 변경 {{ dirtyRows.length }}건 버리기</h2>
        <p class="text-sm text-muted-foreground m-0">
          {{ dirtyRows.map((r) => r.member_name).join(' · ') }} 입력 삭제 · 저장된 값으로 되돌림<template v-if="leavePending"> · 다른 화면으로 이동</template>
        </p>
        <div class="flex justify-end gap-2 pt-1">
          <Button variant="outline" @click="discardOpen = false">계속 수정</Button>
          <Button variant="destructive" @click="discardEdit">{{ leavePending ? '변경 버리고 이동' : '변경 버리기' }}</Button>
        </div>
      </div>
    </Dialog>

    <!-- 상세 창은 산식 ①~⑨ 순서 그대로다. 단계마다 본문 산식 원문을 한 줄로 병기해 창 안에서 값과 산식을 대조한다.
         번호를 누르면 창을 닫고 2번 섹션의 같은 단계로 간다("읽던 곳으로"가 창을 같은 단계 위치로 다시 연다). -->
    <RowDetailDialog v-model:open="dialogOpen" :title="selected?.member_name ?? ''" subtitle="27년 기준핸디 산정 근거 · 번호 누르면 산식 설명">
      <template v-if="selected">
        <HandicapDetailStep label="26년 기준 → 27년 기준" strong>
          <span>{{ selected.prev_std_hc ?? '—' }} → <span class="pp-std">{{ fmtFinal(selected) }}</span></span>
          <template #sub>
            <template v-if="humBlocked">인간미 조회 실패 · 표 위 다시 시도</template>
            <template v-else><span :class="deltaClass(finalChange(selected))">{{ fmtChange(finalChange(selected)) }} {{ deltaLabel(finalChange(selected)) }}</span> · 인간미 포함</template>
          </template>
        </HandicapDetailStep>
        <HandicapDetailStep no="①" :step="1" label="보정 오버파 구간 평균" :formula="formulaOf(1)" @jump="goFormulaStep">
          <span>A {{ fmt(selected.avg_a) }}</span>
          <span>B {{ fmt(selected.avg_b) }}</span>
          <span>C {{ fmt(selected.avg_c) }}</span>
        </HandicapDetailStep>
        <HandicapDetailStep no="②" :step="2" label="가중 라운드" :formula="formulaOf(2)" @jump="goFormulaStep">
          {{ fmt(selected.w_sum, 2) }}
          <template v-if="selected.low_sample" #sub><span class="pp-flag-low-text">3.00 미만 · 표본 부족</span></template>
        </HandicapDetailStep>
        <HandicapDetailStep no="③" :step="3" label="가중평균 오버파" :formula="formulaOf(3)" @jump="goFormulaStep">
          {{ fmt(selected.w_avg) }}
        </HandicapDetailStep>
        <HandicapDetailStep no="④" :step="4" label="시상 원점수" :formula="formulaOf(4)" @jump="goFormulaStep">
          <span :class="deltaClass(selected.award_raw ?? null)">{{ fmtSigned3(selected.award_raw) }}</span>
          <template #sub>가중 시상 W {{ fmt(selected.w_win ?? null, 2) }} · M {{ fmt(selected.w_med ?? null, 2) }} · H {{ fmt(selected.w_host ?? null, 2) }}</template>
        </HandicapDetailStep>
        <HandicapDetailStep no="⑤" :step="5" label="시상보정" :formula="formulaOf(5)" @jump="goFormulaStep">
          <span :class="deltaClass(selected.award_adj)">{{ fmtSigned2(selected.award_adj) }}</span>
        </HandicapDetailStep>
        <HandicapDetailStep no="⑥" :step="6" label="산출핸디" :formula="formulaOf(6)" @jump="goFormulaStep">
          {{ fmt(selected.calc_hc) }}
        </HandicapDetailStep>
        <HandicapDetailStep no="⑦" :step="7" label="산정 증감 (한도 적용 전)" :formula="formulaOf(7)" @jump="goFormulaStep">
          <span :class="deltaClass(selected.raw_delta)">{{ fmtSigned2(selected.raw_delta) }}</span>
          <template #sub>
            26년 기준 {{ selected.prev_std_hc ?? '—' }} · 참석률 {{ fmtPct(selected.attend_rate) }} → 반영률
            {{ selected.apply_rate === null ? '—' : (selected.apply_rate * 100).toFixed(1) + '%' }}
          </template>
        </HandicapDetailStep>
        <HandicapDetailStep no="⑧" :step="8" label="27년 제안" :formula="formulaOf(8)" @jump="goFormulaStep">
          {{ selected.std_hc }}
          <template #sub>
            한도 적용 후 산정 증감 <span :class="deltaClass(selected.final_delta)">{{ fmtSigned2(selected.final_delta) }}</span>
            <!-- 표본 부족 회원은 연 한도(−2 ~ +3)가 아니라 ±1 한도를 받는다 (6번 섹션 표와 같은 규칙). -->
            <span v-if="selected.capped" class="pp-up"> · {{ selected.low_sample ? '표본 부족 ±1 한도 적용' : '한도 적용' }}</span>
            <span v-else-if="selected.low_sample" class="pp-flag-low-text"> · 표본 부족 ±1 한도 이내</span>
          </template>
        </HandicapDetailStep>
        <!-- 수정 중이면 값·인간미 모두 입력 중인 값(humanityOf)이고, 이름도 "(입력 중)"으로 바꿔 확정값으로 읽히지 않게 한다. -->
        <!-- 확정 뒤 수정한 행은 "(확정)" 대신 "(확정 후 수정)"으로 적고, 보조 줄에 날짜·확정 시점 값·1월 월간 핸디 안내를 붙인다. -->
        <HandicapDetailStep no="⑨" :step="9" :label="humBlocked ? '27년 기준 (표시 중지)' : editing ? '27년 기준 (입력 중)' : confirmEditOf(selected) ? '27년 기준 (확정 후 수정)' : '27년 기준 (확정)'" :formula="formulaOf(9)" @jump="goFormulaStep">
          <span class="pp-std">{{ fmtFinal(selected) }}</span>
          <template v-if="humBlocked" #sub>인간미 조회 실패 · 27년 제안 {{ selected.std_hc }} 에 인간미 미반영</template>
          <template v-else #sub>인간미 <span class="pp-hum-legend">{{ fmtHumanity(humanityOf(selected)) }}</span></template>
          <!-- 확정 후 수정 안내는 여러 낱말이라 값 아래 오른쪽 정렬(sub)로 접지 않고 줄 전체 폭 왼쪽 정렬(note)로 둔다. -->
          <template v-if="!humBlocked && confirmEditOf(selected)" #note>확정 후 수정<template v-if="confirmEditOf(selected)?.on"> {{ confirmEditOf(selected)?.on }}</template><template v-if="confirmedFinalOf(selected) !== null"> · 확정 시점 {{ confirmedFinalOf(selected) }}</template></template>
        </HandicapDetailStep>
        <HandicapDetailStep label="비교 : 25년 기준">{{ selected.std_hc_2025 ?? '—' }}</HandicapDetailStep>
        <HandicapDetailStep v-if="selected.dormant_from" label="휴면">
          <span class="pp-note-text">{{ DORMANT_TIP }} (<button type="button" class="policy-ref" @click="goDormantSection">9번 섹션 안내문</button> 참조)</span>
        </HandicapDetailStep>
        <HandicapDetailStep v-if="selected.note" label="비고">
          <span class="pp-note-text"><span v-if="selected.low_sample" class="pp-flag-low-text">표본 부족 · </span>{{ selected.note }}</span>
        </HandicapDetailStep>
      </template>
    </RowDetailDialog>
  </div>
</template>

<style scoped>
/* 산정결과 표 전용 규칙. 정책 화면과 함께 쓰는 표·배지는 components/handicap/policy.css.
   @layer components 안에 두어 Tailwind 유틸리티(@layer utilities)가 이 규칙보다 우선한다.
   상세·확인 창은 body 로 옮겨지지만 이 파일 템플릿의 요소라 scoped 규칙이 그대로 걸린다. 변수는 :root 토큰만 쓴다. */
@layer components {
  .pp-legend {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--muted-foreground);
  }
  .pp-legend li + li {
    margin-top: 0.125rem;
  }
  .pp-legend strong {
    color: var(--foreground);
  }
  /* 배지 뜻은 배지 견본과 짧은 설명으로 보인다. 견본 하나와 설명이 줄바꿈으로 떨어지지 않게 묶는다. */
  .pp-legend-flags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.875rem;
    padding-top: 0.125rem;
  }
  .pp-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
  }
  .pp-legend-item .policy-flag {
    margin: 0;
    padding: 0 0.25rem;
    font-size: 0.8125rem;
    line-height: 1.35;
  }
  .pp-hum-legend {
    color: var(--humanity);
    font-weight: 600;
  }

  .pp-hum-alert {
    margin-bottom: 0.625rem;
    padding: 0.625rem 0.75rem;
  }
  .pp-hum-alert-body {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 0.75rem;
    font-size: 0.875rem;
    line-height: 1.5;
  }
  .pp-hum-alert-body > p {
    flex: 1 1 14rem;
    min-width: 0;
  }
  .pp-head-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.625rem;
    /* 글(범례)은 섹션 번호 원의 가로 중심(0.75rem)에서 시작한다. 표는 원래 위치. */
    margin-left: 0.75rem;
  }
  .pp-head-row .pp-legend-lead {
    flex: 1 1 16rem;
    min-width: 0;
  }
  /* 표 앞 핵심 한 줄. 범례와 같은 14px 흐린 잉크, 정의어만 본문 잉크. */
  .pp-legend-lead {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--muted-foreground);
  }
  .pp-legend-lead strong {
    color: var(--foreground);
  }
  /* 표 아래 "표 읽는 법". 글은 섹션 번호 원 중심(0.75rem)에서 시작한다. */
  .pp-legend-after {
    margin: 0.75rem 0 0 0.75rem;
  }
  /* 본인 결과 한 줄 : 표의 본인 행과 같은 바탕(--row-self, 의미색 글자 4.5:1 이상). 큰 숫자 장식 없이 문장 한 줄. */
  .pp-self-sum {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 0.75rem;
    margin-bottom: 0.75rem;
    padding: 0.5rem 0.75rem;
    border-radius: calc(var(--radius) - 2px);
    background: var(--row-self);
  }
  .pp-self-sum-text {
    flex: 1 1 14rem;
    min-width: 0;
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--foreground);
  }
  .pp-self-sum-num {
    font-family: var(--font-mono);
    font-size: 1.125rem;
    font-variant-numeric: tabular-nums;
  }
  .pp-self-sum-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .pp-head-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-left: auto;
  }
  .pp-edit-bar {
    display: flex;
    align-items: center;
  }

  /* 확정값은 27년 기준 하나다. 그 열만 보라 굵은 글씨(.pp-std)로 강조하고, 중간값인 27년 제안은 본문 글씨로 둔다.
     배경 칠은 하지 않는다 : 칸 아래 증감 캡션(빨강·파랑)의 대비가 4.5:1 아래로 떨어진다. */
  .pp-results td.pp-proposal {
    color: var(--foreground);
    font-weight: 400;
  }
  .pp-std {
    color: var(--std-accent);
    font-weight: 700;
  }
  /* 증감 부호색(.pp-up · .pp-down)은 정책 본문과 같은 뜻이라 handicap/policy.css 한 곳에 둔다. */
  /* 모바일 전용 캡션 : 숨은 증감 열을 27년 기준 칸에 합쳐 보여 준다. 640px 이상은 열이 보이므로 숨긴다. */
  .pp-sm-cap {
    display: block;
    margin-top: 0.125rem;
    font-family: var(--font-sans);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.25;
    color: var(--muted-foreground);
    /* 부모 td.num(policy.css)의 nowrap 을 끊는다. 그래야 360px 이하에서 기준·값 사이 공백에서 두 줄로 접힌다. */
    white-space: normal;
  }
  /* 기준과 값은 각자 한 덩어리로 줄바꿈한다. 기준은 흐린 400, 값은 부호색 600. */
  .pp-sm-cap-base,
  .pp-sm-cap-val {
    white-space: nowrap;
  }
  .pp-sm-cap-base {
    font-weight: 400;
  }

  /* ── 결과 표 ── */
  /* 가로 스크롤을 두지 않는다. 래퍼가 스크롤 상자가 되면 열 제목 sticky 가 main 이 아니라 래퍼에 걸려 죽는다. */
  .pp-results-wrap {
    overflow: clip;
  }
  .pp-results {
    table-layout: fixed;
  }
  .pp-results th,
  .pp-results td {
    padding: 0.4rem 0.5rem;
  }
  /* 열 제목은 main 스크롤 상자 맨 위에 붙는다. 붙은 동안 아래 행이 비치지 않게 바탕을 채우고,
     collapse 표에서는 테두리가 따라오지 않으므로 아래 선을 1px 안쪽 선으로 그린다. */
  .pp-results thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--muted);
    box-shadow: inset 0 -1px 0 var(--border);
    white-space: normal;
    vertical-align: bottom;
    line-height: 1.3;
  }
  /* 숫자 열 머리글 본문 글꼴은 policy.css(.policy-table thead th.num)가 공용으로 맡는다. */
  /* 본문 행은 모든 칸을 세로 가운데로 맞춘다. 입력 상자가 있어도 성명·숫자가 같은 줄에 놓인다. */
  .pp-results tbody th,
  .pp-results tbody td {
    vertical-align: middle;
  }
  .pp-results tbody th {
    font-weight: 600;
  }
  /* 성명 칸의 배지는 작게 줄이고 줄바꿈 때 여백을 최소로 둔다. */
  .pp-results .policy-flag {
    margin: 0.125rem 0.125rem 0.125rem 0;
    padding: 0 0.25rem;
    border-radius: calc(var(--radius) - 4px);
    font-size: 0.8125rem;
    line-height: 1.25;
  }
  /* 열 폭 배분(좁은 화면 4열) : 성명 80px · 27년 제안 56px · 인간미 64px 로 고정하고, 나머지는 증감 캡션을 품은 27년 기준이 쓴다. */
  .pp-results thead th.pp-col-name,
  .pp-results tbody th {
    width: 80px;
    text-align: left;
  }
  .pp-results thead th.pp-col-proposal {
    width: 56px;
  }
  .pp-results thead th.pp-col-hum {
    width: 64px;
  }

  .pp-sort,
  .pp-expand {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    font: inherit;
    color: inherit;
    cursor: pointer;
    text-align: inherit;
  }
  /* 640~1023px 태블릿 터치 폭도 44px 를 채운다. */
  /* 칸 폭 전체가 눌리게 한다(글자 폭만 눌리면 375px 좁은 열에서 터치 폭 44px 미달). */
  .pp-sort {
    flex-wrap: wrap;
    justify-content: center;
    width: 100%;
    min-height: 2.75rem;
  }
  .pp-col-name .pp-sort {
    justify-content: flex-start;
  }
  .pp-sort:hover {
    color: var(--primary-strong);
  }
  .pp-sort-icon {
    flex: none;
    width: 0.875rem;
    height: 0.875rem;
    color: var(--muted-foreground);
  }
  .pp-sort-icon.pp-sort-active {
    color: var(--primary-strong);
  }
  .pp-expand {
    text-decoration: underline;
    text-decoration-style: dotted;
    text-underline-offset: 3px;
  }
  .pp-sort:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }
  /* 표 이름 칸 글자 버튼은 DESIGN.md 초점 예외(offset 0)를 따른다. 좁은 성명 칸에서 바깥 링이 옆 칸에 잘리지 않게. */
  .pp-expand:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 0;
  }

  /* ── 인간미 칸 ── */
  /* 관리자용 칸 버튼. 값이 없을 때 테두리가 눌러 입력하는 칸이라는 유일한 단서라 --input(3:1) 점선으로 둔다. */
  .pp-hum-cell {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 2.75rem;
    min-height: 2rem;
    padding: 0.1rem 0.3rem;
    border: 1px dashed var(--input);
    border-radius: calc(var(--radius) - 4px);
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  /* 인간미 색 : 값이 있으면(±) 청록, 없음·0 은 흐린 회색. 증감 열의 빨강·파랑과 겹치지 않는다. 부호 글자가 본체이고 색은 보조다. */
  /* 인간미 전용 클래스(pp-hum-set)만 쓴다. 증감 클래스(pp-up/pp-down)를 빌리면 선택자 순서가 바뀔 때 빨강·파랑이 샌다. */
  .pp-hum:not(.pp-hum-set) .pp-hum-cell {
    color: var(--muted-foreground);
  }
  .pp-hum.pp-hum-set {
    color: var(--humanity);
  }
  .pp-hum.pp-hum-set .pp-hum-cell {
    border-style: solid;
    border-color: currentColor;
    background: color-mix(in oklch, currentColor 10%, transparent);
    font-weight: 700;
  }
  /* 입력 칸 글자만 청록. 테두리는 공유 --input(3:1) 그대로 둔다. */
  .pp-hum input.pp-hum-set {
    color: var(--humanity);
  }
  .pp-hum-cell:hover,
  .pp-hum-cell:focus-visible {
    border-style: solid;
    border-color: var(--primary);
  }

  /* 라벨마다 색을 달리한다 : 한도 빨강 · 부족 주황 · 휴면 회색. 글자가 본체이므로 색은 보조다. */
  .pp-flag-cap {
    border-color: var(--delta-up);
    color: var(--delta-up);
  }
  /* 표본 부족 : 테두리는 원색(비텍스트 3:1), 글자는 표 안 주의 글자 토큰(--warning-text, 모든 바탕 5.2:1 이상). */
  .pp-flag-low {
    border-color: var(--warning);
    color: var(--warning-text);
  }
  .pp-flag-dormant {
    border-color: var(--muted-foreground);
    color: var(--muted-foreground);
  }
  /* 확정 후 수정 : 바뀐 것이 인간미라 인간미 청록(--humanity, 흰 바탕·본인 행 바탕 4.5:1 이상)을 쓴다. */
  .pp-flag-edited {
    border-color: var(--humanity);
    color: var(--humanity);
  }
  .pp-flag-low-text {
    color: var(--warning-text);
    font-weight: 700;
  }

  /* 로그인 회원 본인 행. --row-self 는 의미색 글자가 모두 4.5:1 이상 나오는 명도다.
     색만으로 표시하지 않도록 성명 옆에 "나" 배지를 함께 둔다. */
  .pp-results tr.pp-row-self > th,
  .pp-results tr.pp-row-self > td {
    background: var(--row-self);
  }
  .pp-results .pp-flag-self {
    /* 연간 랭킹의 "나" 표시와 같은 테두리형 : 시상·한도 같은 상태 배지와 구분 */
    border-color: var(--primary);
    background: transparent;
    color: var(--primary-strong);
    font-weight: 700;
  }
  /* 본인 행 안의 상태 배지는 카드 바탕을 채워 글자 대비를 지킨다. */
  .pp-results tr.pp-row-self .policy-flag:not(.pp-flag-self) {
    background: var(--card);
  }
  /* "내 줄 보기"로 도착한 행을 1초 바탕 펄스로 짚는다. 끝나면 본인 행 바탕(--row-self)으로 돌아간다. */
  .pp-results tr.pp-row-flash > th,
  .pp-results tr.pp-row-flash > td {
    animation: pp-row-flash 1s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @media (prefers-reduced-motion: reduce) {
    .pp-results tr.pp-row-flash > th,
    .pp-results tr.pp-row-flash > td {
      animation: none;
    }
  }
  /* 형식이 틀린 입력이 있는 행은 성명도 오류색으로 지목한다 (저장 줄 문구에도 이름을 나열한다). */
  .pp-results tr.pp-row-invalid > th {
    color: var(--destructive);
  }

  /* 합계 줄 바탕은 머리글과 같은 --muted. 증감 빨강·파랑이 이 바탕에서 4.5:1 이상이다 (--secondary 는 미달). */
  .pp-results tfoot td {
    background: var(--muted);
    border-top: 1px solid var(--border);
    text-align: right;
  }
  .pp-foot-sm .pp-foot-step {
    display: block;
  }

  /* 열 단계 : <640 4열, 640~1023 6열, 1024 이상 9열. */
  .pp-hide-sm,
  .pp-hide-md,
  .pp-foot-md,
  .pp-foot-lg {
    display: none;
  }
  @media (max-width: 639px) {
    .pp-results th,
    .pp-results td {
      padding-left: 0.25rem;
      padding-right: 0.25rem;
    }
    /* 좁은 화면 머리글은 13px. "27년 제안"처럼 긴 머리글은 두 줄로 접는다. */
    .pp-results thead th {
      font-size: 0.8125rem;
    }
    .pp-sort,
    .pp-expand,
    .pp-hum-cell {
      min-height: 2.75rem;
    }
    /* 성명 칸(내용 폭 약 72px)에서 "확정 후 수정"(약 81px)이 옆 27년 제안 칸으로 넘치지 않게 배지 안에서 줄을 바꾼다.
       inline-block 이라 테두리 상자가 두 줄을 함께 감싼다. */
    .pp-results tbody th .pp-flag-edited {
      max-width: 100%;
      white-space: normal;
      word-break: keep-all;
    }
  }
  /* 640px 이상이라도 터치 기기(가로 모드 휴대폰·태블릿)는 성명 버튼·인간미 칸을 44px 로 키운다.
     마우스·트랙패드 포인터의 데스크톱 배치는 그대로 둔다. 입력 칸은 sm:pointer-coarse:h-11 유틸리티가 맡는다. */
  @media (min-width: 640px) and (pointer: coarse) {
    .pp-expand,
    .pp-hum-cell {
      min-height: 2.75rem;
    }
  }
  @media (min-width: 640px) {
    .pp-sm-cap,
    .pp-foot-sm {
      display: none;
    }
    .pp-hide-sm,
    .pp-foot-md {
      display: table-cell;
    }
    .pp-results {
      table-layout: auto;
    }
    .pp-results thead th.pp-col-name,
    .pp-results tbody th,
    .pp-results thead th.pp-col-proposal,
    .pp-results thead th.pp-col-hum {
      width: auto;
    }
    .pp-results thead th {
      word-break: keep-all;
    }
    .pp-results td {
      white-space: nowrap;
    }
  }
  @media (min-width: 1024px) {
    .pp-hide-md,
    .pp-foot-lg {
      display: table-cell;
    }
    .pp-foot-md {
      display: none;
    }
  }

  /* ── 수정 중 하단 고정 저장 줄 ── 그림자 대신 --input 테두리로 표와 구분한다. */
  .pp-save-bar {
    position: sticky;
    bottom: 0;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    margin-top: 0.5rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--input);
    border-radius: calc(var(--radius) - 2px);
    background: var(--card);
  }
  .pp-save-msg {
    flex: 1 1 12rem;
    min-width: 0;
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.4;
  }
  .pp-save-msg.text-destructive {
    font-weight: 600;
  }
  .pp-save-actions {
    display: flex;
    gap: 0.5rem;
    margin-left: auto;
  }

  /* 상세 창의 긴 문장(휴면·비고)은 줄 시작을 맞추려고 왼쪽 정렬하고 본문 글꼴로 쓴다. */
  .pp-note-text {
    display: block;
    font-family: var(--font-sans);
    font-weight: 500;
    text-align: left;
  }

  .pp-print-only {
    display: none;
  }
}

@keyframes pp-row-flash {
  from {
    background-color: color-mix(in oklch, var(--primary) 22%, var(--row-self));
  }
}

/* 근거 표(14열)는 11px 글자로 세로 용지에 들어가지 않아 그 쪽만 가로 방향으로 낸다.
   이름 있는 쪽(@page 이름)이라 본문 쪽과 다른 화면의 인쇄 방향은 바뀌지 않는다. */
@page pp-detail-landscape {
  size: landscape;
}

/* 인쇄 : 화면 폭과 상관없이 9열을 모두 내고, 성명을 눌러야 보이는 상세는 별도 표로 낸다. */
@media print {
  .pp-print-only {
    display: block;
    break-before: page;
    page: pp-detail-landscape;
  }
  .pp-hide-sm,
  .pp-hide-md,
  .pp-foot-lg {
    display: table-cell !important;
  }
  .pp-sm-cap,
  .pp-foot-sm,
  .pp-foot-md,
  .pp-sort-icon,
  .pp-save-bar {
    display: none !important;
  }
  .pp-results thead th {
    position: static;
  }
  .pp-detail-print {
    font-size: 0.6875rem;
  }
  .pp-detail-print th,
  .pp-detail-print td {
    padding: 0.15rem 0.2rem;
    text-align: center;
  }
  .pp-detail-print td.pp-left {
    text-align: left;
  }
  .pp-detail-print tr {
    break-inside: avoid;
  }
}
</style>
