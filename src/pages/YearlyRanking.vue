<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowUp, ArrowDown, ChevronRight, ChevronsUpDown, Download, Info, ListOrdered, RefreshCw } from 'lucide-vue-next';
import {
  getYearlySummary,
  hasYearlySummary,
  loadYearlySummary,
  isYearlySummaryLoading,
  getYearlySummaryError,
  yearlyRankingVersion,
  dataInitialized,
  MEETINGS,
  MEETING_RESULTS,
  getDefaultRankingYear,
  isRankingBasisAvailable,
  isInRecordsWindow,
  isRankingBasisPending,
  isRankingBasisLoading,
  getRankingBasisError,
  loadRankingBasis,
  rankingResultsFor,
  MONTHLY_HANDICAPS,
  setting,
} from '@/data';
import type { YearlySummary } from '@/lib';
import { cn } from '@/lib/utils';
import { errorCause } from '@/lib/errors';
import { ROUTE_PATHS } from '@/lib';
import { RANK_STYLE, podiumCardClass } from '@/lib/rank';
import {
  DEFAULT_RANK_BASIS,
  RANK_BASIS_LABEL,
  assignRanks,
  countPlayedMeetings,
  lastPlayedMonthOf,
  finiteOrNull,
  minRoundsFor,
  type RankBasis,
} from '@/lib/ranking';
import { useRecordExport } from '@/composables/useRecordExport';
import { useCompactTable } from '@/composables/useCompactTable';
import AsyncState from '@/components/ui/AsyncState.vue';
import RowDetailDialog from '@/components/ui/RowDetailDialog.vue';
import RowDetailButton from '@/components/ui/RowDetailButton.vue';
import DetailItem from '@/components/ui/DetailItem.vue';
import Button from '@/components/ui/Button.vue';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import RankBadge from '@/components/ui/RankBadge.vue';
import Select from '@/components/ui/Select.vue';
import Table from '@/components/ui/Table.vue';
import TableHeader from '@/components/ui/TableHeader.vue';
import TableBody from '@/components/ui/TableBody.vue';
import TableRow from '@/components/ui/TableRow.vue';
import TableHead from '@/components/ui/TableHead.vue';
import TableCell from '@/components/ui/TableCell.vue';
import { setPageTitle } from '@/lib/title';
import { useAuth } from '@/composables/useAuth';

const { currentMember } = useAuth();
const route = useRoute();
const router = useRouter();

const availableYears = computed(() =>
  [...new Set(MEETINGS.map((m) => m.year_month.substring(0, 4)))].sort(
    (a, b) => Number(b) - Number(a)
  )
);

const yearOptions = computed(() => availableYears.value.map((y) => ({ value: y, label: `${y}년` })));

const selectedYear = ref<string>('');

// 문서 제목에 보고 있는 연도를 붙인다.
watch(selectedYear, (y) => setPageTitle(y ? `연간 랭킹 ${y}` : '연간 랭킹'), { immediate: true });

// 주소의 ?year=YYYY. 나의 기록 "랭킹 보기"가 보던 연도를 넘긴다.
// 고를 수 있는 연도 목록에 있을 때만 쓴다 (없는 해를 주소로 열면 기본 연도).
// 목록에 없는 값은 주소에서도 지운다. 남겨 두면 공유·북마크한 주소와 화면 연도가 어긋난다.
const queryYear = computed<string | null>(() => {
  const raw = route.query.year;
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === 'string' && /^\d{4}$/.test(v) ? v : null;
});

// 기본은 올해 이하에서 스코어가 있는 가장 최근 해 (getDefaultRankingYear).
// 사용자가 연도를 직접 고르기 전까지는 모임·결과가 늦게 도착해도 기본값을 다시 맞춘다.
const userPickedYear = ref(false);
watch(
  () => [availableYears.value, MEETING_RESULTS.length, queryYear.value, dataInitialized.value] as const,
  ([years, , q, loaded]) => {
    if (years.length === 0) return;
    if (q && years.includes(q)) {
      selectedYear.value = q;
      return;
    }
    // 모임 목록을 다 받은 뒤에만 지운다. 받는 중에는 맞는 해도 아직 목록에 없다.
    if (loaded && route.query.year !== undefined) {
      const rest = { ...route.query };
      delete rest.year;
      void router.replace({ query: rest });
    }
    if (!userPickedYear.value || !years.includes(selectedYear.value)) {
      selectedYear.value = getDefaultRankingYear();
    }
  },
  { immediate: true }
);
// 고른 연도를 주소에 남긴다. 새로고침·뒤로 가기에도 같은 해가 열린다.
function pickYear(y: string): void {
  userPickedYear.value = true;
  selectedYear.value = y;
  void router.replace({ query: { ...route.query, year: y } });
}

// 집계는 서버(yearly_ranking RPC)가 한다. 연도를 바꿀 때마다 그 연도를
// 받아 오되, 한 번 받은 연도는 캐시에서 바로 나온다.
const summary = computed(() => getYearlySummary(selectedYear.value));

// 기록을 고치고 저장하면 원본을 다시 받으면서 버전이 오른다. 그때도 다시
// 부르지 않으면 랭킹만 고치기 전 숫자로 남는다.
watch(
  [selectedYear, yearlyRankingVersion],
  ([year]) => void loadYearlySummary(year),
  { immediate: true }
);

function retryRanking(): void {
  void loadYearlySummary(selectedYear.value, true);
}

// 0회 해 안내 상자에서 다시 시도를 누른 경우. 버튼을 없애면 키보드 초점이 body 로
// 떨어지므로 버튼은 그 자리에 두고 aria-disabled 로 막는다 (disabled 는 초점을 잃는다).
// 오류 문장 자리에는 "다시 불러오는 중"을 상시 있는 상태 영역으로 알린다. 연도를 바꾸면 풀린다.
const noGamesRetrying = ref(false);
const noGamesMessageEl = ref<HTMLElement | null>(null);
function retryNoGames(): void {
  if (noGamesRetrying.value) return;
  noGamesRetrying.value = true;
  retryRanking();
}
watch(selectedYear, () => { noGamesRetrying.value = false; });

// 아직 한 번도 못 받은 연도는 "기록 없음"이 아니라 "불러오는 중"이다.
// 단 받기에 실패했으면 불러오는 중이 아니다. 실패한 해는 캐시가 비어 있어
// 오류 조건이 없으면 골격만 영구히 남고 오류·다시 시도에 닿지 못한다.
// 로딩·오류는 고른 해의 것만 읽는다 (늦게 실패한 다른 해 요청이 섞이지 않게).
const rankingPending = computed(
  () =>
    isYearlySummaryLoading(selectedYear.value) ||
    (!!selectedYear.value && !hasYearlySummary(selectedYear.value) && !getYearlySummaryError(selectedYear.value))
);
// 오류는 고른 해를 아직 못 받았을 때만 띄운다. 이미 받아 둔 해는 다시 받기가
// 실패해도 받아 둔 표를 그대로 보인다.
// 받아 둔 해를 다시 받는 중이면 표를 골격으로 갈아엎지 않는다 (DESIGN.md 재조회 규칙).
// 골격은 첫 로드(받아 둔 표 없음)만, 다시 받는 동안은 표 유지 + aria-busy.
const tableFirstLoading = computed(
  () =>
    (rankingPending.value && !(!!selectedYear.value && hasYearlySummary(selectedYear.value))) ||
    basisPending.value
);
const tableRefreshing = computed(() => rankingPending.value && !tableFirstLoading.value);
// 받아 둔 표가 있는데 다시 받기(기록 저장 뒤 재조회·다시 시도)가 실패한 경우.
// 표는 남기되 최신이 아님을 알리고 다시 시도를 둔다. 지난 표가 최신처럼 보이지 않게.
const refreshFailed = computed(
  () =>
    !!selectedYear.value &&
    hasYearlySummary(selectedYear.value) &&
    !!getYearlySummaryError(selectedYear.value) &&
    !isYearlySummaryLoading(selectedYear.value)
);
const rankingError = computed(() =>
  selectedYear.value && hasYearlySummary(selectedYear.value) ? null : getYearlySummaryError(selectedYear.value)
);
// 받아 둔 표 위 다시 받기 실패 상자의 다시 시도. 누르면 LOADING 이 켜져 refreshFailed 가
// 거짓이 되므로, 상자와 버튼이 같은 틱에 사라져 초점이 body 로 떨어졌다. 0회 해 다시 시도와
// 같은 규칙 : 다시 받는 동안 상자·버튼 유지(aria-disabled) + 상시 상태 영역에 "다시 불러오는 중".
// 재실패면 같은 버튼이 남아 초점 그대로, 성공하면 버튼에 초점이 있었을 때만 표 제목으로 옮긴다.
const refreshRetrying = ref(false);
const tableTitleEl = ref<HTMLElement | null>(null);
function retryRefresh(): void {
  if (refreshRetrying.value) return;
  refreshRetrying.value = true;
  retryRanking();
}
watch(selectedYear, () => { refreshRetrying.value = false; });
const refreshBoxShown = computed(() => refreshFailed.value || refreshRetrying.value);

// ── 순위를 매길 수 있는 해 ─────────────────────────────────────────────────────
// 경기별 기록(MEETING_RESULTS·MONTHLY_HANDICAPS)은 최근 2년만 내려온다. 그보다
// 앞선 해는 고를 때 그해 경기별 참석·스코어만 따로 받아(loadRankingBasis) 같은 규칙으로
// 참석 기준을 센다 (21차 : 해가 바뀌어도 지난 시즌 순위가 미산정으로 넘어가지 않게).
// 근거 받기에 실패한 해만 순위·참석 기준 구분을 매기지 않고 서버가 준 성적 요약만 보인다.
// 기준핸디 열은 월별 핸디 기록이 있어야 해서 조회 창 안의 해만 보인다 (hcShown).
const rankable = computed(() => !!selectedYear.value && isRankingBasisAvailable(selectedYear.value));
const hcShown = computed(() => !!selectedYear.value && isInRecordsWindow(selectedYear.value));
watch(selectedYear, (y) => void loadRankingBasis(y), { immediate: true });
// 근거를 받는 중인 창 밖 해. 표는 골격으로 두어 순위 없는 표가 먼저 보였다가 순위가 끼어들지 않게 한다.
const basisPending = computed(() => isRankingBasisPending(selectedYear.value));
const basisError = computed(() => getRankingBasisError(selectedYear.value));
// 근거 받기 실패 상자의 다시 시도. 다른 다시 시도와 같은 규칙 : 받는 동안 버튼 유지(aria-disabled),
// 재실패면 초점 그대로, 성공하면 버튼에 초점이 있었을 때만 표 제목으로 옮긴다.
const basisRetrying = ref(false);
function retryBasis(): void {
  if (basisRetrying.value || !selectedYear.value) return;
  basisRetrying.value = true;
  void loadRankingBasis(selectedYear.value, true);
}
watch(selectedYear, () => { basisRetrying.value = false; });
watch(
  () => isRankingBasisLoading(selectedYear.value),
  (loading) => {
    if (loading || !basisRetrying.value) return;
    basisRetrying.value = false;
    const hadFocus = document.activeElement?.id === 'basis-retry';
    if (hadFocus && !basisError.value) void nextTick(() => tableTitleEl.value?.focus());
  }
);

// ── 최소 참석 기준 ───────────────────────────────────────────────────────────
// 3회 참석자가 8회 참석자와 같은 표에서 나란히 순위를 받던 문제. 기준 미달
// 회원도 화면에서 사라지지 않고 별도 구역에 남되, 순위는 받지 않는다.
// 기준은 그 해 치른 경기의 절반이다. 횟수로 못박아 두면 해가 갈수록 기준이
// 헐거워진다 — 8경기 시점의 4회는 절반이지만 12경기가 되면 3분의 1이다.
// 홀수면 올림한다 (7경기의 50% 는 3.5 회, 4회부터 절반을 넘는다).
//
// 분모는 "그 해 잡힌 경기"가 아니라 "이미 치른 경기"다. 다음 달 경기가
// 일정으로 먼저 등록되면, 아직 아무도 칠 수 없었던 경기까지 세는 바람에
// 기준이 한 단계 올라가 한 번도 빠지지 않은 회원이 미달로 밀린다.
// (2026-08 말 기준 미팅 행은 9개지만 9월 경기는 스코어가 없어 8경기다)
// "치렀다"의 판정은 서버 yearly_ranking 의 집계 대상 라운드와 같다 —
// 참석했고 스코어가 0 보다 큰 기록이 하나라도 있는 경기.
// 판정 규칙은 lib/ranking.ts (나의 기록과 같은 함수).
const yearMeetingCount = computed(() =>
  countPlayedMeetings(selectedYear.value, MEETINGS, rankingResultsFor(selectedYear.value))
);
const minRoundsNum = computed(() => minRoundsFor(yearMeetingCount.value));
// 순위가 몇 월 경기까지 반영됐는지. 라운드 직후 접속한 회원이 입력 전 순위를 최신으로 오인하지 않게.
// "치렀다"의 판정은 위 countPlayedMeetings 를 그대로 쓴다 (경기 하나씩 넣어 센다).
const lastPlayedMonth = computed<number | null>(() =>
  lastPlayedMonthOf(selectedYear.value, MEETINGS, rankingResultsFor(selectedYear.value))
);

// 새해 첫 경기 전처럼 치른 경기가 0회인 해. 분모가 0 이라 기준도 0회가 되어
// 누구나 순위를 받게 되므로 순위를 매기지 않는다 (분모 0 연도 순위 차단).
const noGamesYet = computed(() => rankable.value && yearMeetingCount.value === 0);
// 실제로 순위를 매기는 해 : 참석 기준을 셀 수 있고 치른 경기가 있는 해.
const ranksOn = computed(() => rankable.value && !noGamesYet.value);
// 치른 경기가 없는 해는 위 안내 상자 하나로 알린다. 표에 보일 줄이 없으면 표 카드의
// 빈 상태("기록 없음")까지 같은 사실을 두 번 말하므로 표 카드를 그리지 않는다.
// 받는 중·받기 실패도 마찬가지다. 실패했다고 숨었던 표 카드가 갑자기 나타나면
// 화면이 튀므로, 오류와 다시 시도는 안내 상자 안에 둔다.
const hideEmptyTable = computed(() => noGamesYet.value && summary.value.length === 0);
// 안내 상자의 오류 제목이 이미 "연간 랭킹 불러오기 실패"라서 보조 줄에는 원인·조치만 남긴다.
// 다시 받기가 끝나면 풀린다. 재실패면 같은 버튼이 남아 초점도 그대로다. 성공하면 오류 줄과
// 버튼이 사라지므로, 버튼에 초점이 있었을 때만 안내 문장으로 옮겨 결과를 읽게 한다.
watch(rankingPending, (p) => {
  if (p || !refreshRetrying.value) return;
  refreshRetrying.value = false;
  const hadFocus = document.activeElement?.id === 'refresh-retry';
  if (hadFocus && !refreshFailed.value) void nextTick(() => tableTitleEl.value?.focus());
});
watch(rankingPending, (p) => {
  if (p || !noGamesRetrying.value) return;
  noGamesRetrying.value = false;
  const hadFocus = document.activeElement?.id === 'no-games-retry';
  if (hadFocus && !rankingError.value) void nextTick(() => noGamesMessageEl.value?.focus());
});
const noGamesErrorCause = computed(
  () => errorCause(rankingError.value ?? '')
);

// 순위를 매기지 않는 해는 모두 한 구역(기준 미달 구분 없음)에 둔다.
const qualified = computed(() =>
  ranksOn.value ? summary.value.filter((r) => r.attended_count >= minRoundsNum.value) : []
);
const unqualified = computed(() =>
  ranksOn.value ? summary.value.filter((r) => r.attended_count < minRoundsNum.value) : []
);
const unrankedAll = computed(() => (ranksOn.value ? [] : summary.value));

// ── 순위 기준 ────────────────────────────────────────────────────────────────
// 평균 Net 과 평균 스코어는 서로 다른 이야기를 한다. 핸디를 뺀 실력 대비
// 성적이 평균 Net, 친 그대로가 평균 스코어다. 순위 기준은 표 위 2단 토글로만
// 바꾼다. 예전에는 열 제목을 누르면 정렬과 함께 기준이 바뀌어, 정렬만 하려던
// 회원이 메달 주인이 바뀌는 것을 보고 "공식 순위가 바뀌었다"고 오인했다.
// 기본값은 서버 yearly_ranking·나의 기록과 같은 평균 스코어.
// 기본이 아닌 기준은 주소(?basis=avg_net_score)에 남긴다. 연도(?year=)처럼 새로고침·공유에도 같은 기준이 열린다.
// 모르는 값은 기본 기준으로 읽는다.
function basisFromQuery(): RankBasis {
  const raw = route.query.basis;
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === 'avg_net_score' ? 'avg_net_score' : DEFAULT_RANK_BASIS;
}
const rankBasis = ref<RankBasis>(basisFromQuery());
// 뒤로 가기·같은 화면 안 링크로 ?basis= 만 바뀌어도 토글이 주소를 따라간다.
// 주소는 이미 바뀌었으므로 다시 쓰지 않고 기준·정렬만 맞춘다.
watch(
  () => route.query.basis,
  () => {
    const basis = basisFromQuery();
    if (basis === rankBasis.value) return;
    rankBasis.value = basis;
    sortKey.value = basis;
    sortAsc.value = true;
  }
);
// 순위 규칙 자세히 (펼침 버튼). 처음엔 접어 둔다.
const ruleOpen = ref(false);
const rankBasisLabel = computed(() => RANK_BASIS_LABEL[rankBasis.value]);
const rankBasisOptions: { value: RankBasis; label: string }[] = [
  { value: 'avg_score', label: '평균 스코어' },
  { value: 'avg_net_score', label: '평균 Net' },
];

const tableCaption = computed(() => {
  if (noGamesYet.value) return `${selectedYear.value}년 연간 성적 · 아직 치른 경기 없음`;
  return rankable.value
    ? `${selectedYear.value}년 연간 랭킹 · ${lastPlayedMonth.value ? `${lastPlayedMonth.value}월 경기까지 반영 · ` : ''}순위는 ${rankBasisLabel.value} 낮은 순, 치른 ${yearMeetingCount.value}회 모임 중 50% 이상(${minRoundsNum.value}회) 참석자 대상 · 열 정렬은 보기 순서만 바꿈`
    : `${selectedYear.value}년 연간 성적 · 순위 미산정(참석 기준 계산용 경기 기록 불러오기 실패)`;
});

// 기준 지표를 카드 위쪽에 놓아 "무엇으로 매긴 순위인지"가 먼저 읽히게 한다.
const metricOrder = computed<RankBasis[]>(() =>
  rankBasis.value === 'avg_net_score'
    ? ['avg_net_score', 'avg_score']
    : ['avg_score', 'avg_net_score']
);

function formatNet(v: number): string {
  return Number.isFinite(v) ? `${v >= 0 ? '+' : ''}${v.toFixed(2)}` : '-';
}
function netColorClass(v: number): string {
  if (!Number.isFinite(v)) return 'text-muted-foreground';
  // DESIGN.md 열 색 약속 : `+` 는 파랑·굵게 (나의 기록 표와 같음).
  return v >= 0 ? 'text-net-plus font-semibold' : 'text-net-minus';
}

// 순위는 표 정렬과 분리돼 있다. 어느 열로 정렬해도 순위는 그대로고,
// 표 위 토글로 기준을 바꿀 때만 달라진다. 동순위는 같은 등수(1, 1, 3).
const rankInfo = computed(() => assignRanks(qualified.value, minRoundsNum.value, rankBasis.value));
const rankedQualified = computed(() => rankInfo.value.ordered);
const rankByMember = computed(() => rankInfo.value.ranks);

function isTied(memberId: string): boolean {
  return rankInfo.value.tied.has(memberId);
}
function rankAria(memberId: string, rank: number): string {
  return `${isTied(memberId) ? '공동 ' : ''}${rank}위`;
}

// ── 정렬 ─────────────────────────────────────────────────────────────────────
type SortKey = 'attended_count' | 'std_hc' | 'avg_net_score' | 'avg_score';
// 첫 화면은 랭킹 기준과 같은 열로 정렬해 둔다. 순위 열이 1,2,3… 으로
// 내려가야 "이 기준으로 매긴 순위"가 한눈에 읽힌다.
const sortKey = ref<SortKey>(rankBasis.value);
const sortAsc = ref(true);

function setSort(key: SortKey): void {
  if (sortKey.value === key) sortAsc.value = !sortAsc.value;
  else {
    sortKey.value = key;
    // 새 열은 좋은 쪽부터. 스코어·Net·기준핸디는 낮을수록, 참석 횟수는 많을수록 좋다.
    sortAsc.value = key !== 'attended_count';
  }
  // 정렬은 보기 순서만 바꾼다. 순위 기준(rankBasis)은 건드리지 않는다.
}

// 기준을 바꾸면 표도 그 기준 순서로 돌려 순위 열이 1, 2, 3… 으로 읽히게 한다.
function setRankBasis(basis: RankBasis): void {
  rankBasis.value = basis;
  sortKey.value = basis;
  sortAsc.value = true;
  const rest = { ...route.query };
  if (basis === DEFAULT_RANK_BASIS) delete rest.basis;
  else rest.basis = basis;
  void router.replace({ query: rest });
}

// 라디오 그룹 키보드 : 화살표로 고르면 포커스도 고른 칸으로 옮긴다.
async function moveBasis(e: KeyboardEvent, index: 0 | 1): Promise<void> {
  const group = (e.currentTarget as HTMLElement | null)?.parentElement;
  setRankBasis(rankBasisOptions[index].value);
  await nextTick();
  group?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus();
}

// 표가 순위 순서가 아닐 때만 "순위 순으로 보기"를 띄운다.
const inRankOrder = computed(() => sortKey.value === rankBasis.value && sortAsc.value);
const sortKeyLabel = computed(() => sortColumns.value.find((c) => c.key === sortKey.value)?.label ?? '');
// 누른 버튼이 든 안내줄이 v-if 로 사라지므로 포커스가 body 로 빠진다.
// 바로 아래 표의 기준 열 정렬 버튼(이제 순위 순, 오름차순)으로 옮겨 자리를 잇는다.
// 되돌린 뒤 알림 영역에 완료 문구를 잠시 남긴다. 포커스가 간 정렬 버튼 이름만으로는
// 화면 낭독기 사용자가 결과를 알 수 없다. 화면에는 표 순서가 바로 보여 낭독용으로만 둔다.
const RANK_ORDER_NOTICE_MS = 4000;
const rankOrderNotice = ref('');
let rankOrderNoticeTimer: ReturnType<typeof setTimeout> | undefined;
function clearRankOrderNotice(): void {
  clearTimeout(rankOrderNoticeTimer);
  rankOrderNotice.value = '';
}
watch(inRankOrder, (ok) => { if (!ok) clearRankOrderNotice(); });
onBeforeUnmount(() => clearTimeout(rankOrderNoticeTimer));
async function resetToRankOrder(): Promise<void> {
  sortKey.value = rankBasis.value;
  sortAsc.value = true;
  clearTimeout(rankOrderNoticeTimer);
  rankOrderNotice.value = `순위 순으로 되돌림 · ${rankBasisLabel.value} 낮은 순`;
  rankOrderNoticeTimer = setTimeout(clearRankOrderNotice, RANK_ORDER_NOTICE_MS);
  await nextTick();
  document.getElementById(`ranking-sort-${rankBasis.value}`)?.focus({ preventScroll: true });
}

function sortAriaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
  if (sortKey.value !== key) return 'none';
  return sortAsc.value ? 'ascending' : 'descending';
}

const stdHcMap = computed(() => {
  const map = new Map<string, number>();
  // 조회 창 밖의 해는 핸디 기록이 없어 창 안의 다른 해 값이 섞여 들 수 있다.
  if (!hcShown.value) return map;
  // 기준핸디의 출처는 핸디캡 레코드이므로, 미팅뿐 아니라 핸디캡 레코드의 월까지
  // 포함해 최신 월을 잡는다. (예: 미팅 없는 7월에 새 기준핸디가 들어와도 반영)
  const latestMonth = [
    ...MEETINGS.filter((m) => m.year_month.startsWith(selectedYear.value)).map((m) => m.year_month),
    ...MONTHLY_HANDICAPS.filter((h) => h.year_month.startsWith(selectedYear.value)).map((h) => h.year_month),
  ].reduce((max, ym) => (ym > max ? ym : max), '');
  if (!latestMonth) return map;
  // 회원별로 latestMonth 이하의 가장 최근 std_hc 레코드 선택
  const latestByMember = new Map<string, { year_month: string; std_hc: number }>();
  for (const h of MONTHLY_HANDICAPS) {
    // 그해 기록만 본다. 그해 기록이 없는 회원은 전년 값이 그해 값처럼 보이지 않게 빈칸.
    if (!h.year_month.startsWith(selectedYear.value) || h.year_month > latestMonth) continue;
    const cur = latestByMember.get(h.member_id);
    if (!cur || h.year_month > cur.year_month) {
      latestByMember.set(h.member_id, { year_month: h.year_month, std_hc: h.std_hc });
    }
  }
  for (const [memberId, { std_hc }] of latestByMember) {
    map.set(memberId, std_hc);
  }
  return map;
});

function sortValue(row: YearlySummary, key: SortKey): number | null {
  // 기준핸디는 summary가 아닌 stdHcMap에서 값을 가져온다
  if (key === 'std_hc') return stdHcMap.value.get(row.member_id) ?? null;
  return finiteOrNull(row[key]);
}

function sortRows(rows: YearlySummary[]): YearlySummary[] {
  const key = sortKey.value;
  return [...rows].sort((a, b) => {
    const av = sortValue(a, key);
    const bv = sortValue(b, key);
    // 값이 없는 회원은 정렬 방향과 무관하게 항상 마지막
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return sortAsc.value ? av - bv : bv - av;
  });
}

const sortedQualified = computed(() => sortRows(qualified.value));
const sortedUnqualified = computed(() => sortRows(unqualified.value));

// 순위권 → 구분선 → 기준 미달. 한 표 안에 두되 셀 마크업은 한 번만 쓴다.
interface TableEntry {
  divider: boolean;
  row: YearlySummary | null;
  rank: number | null;
}

const tableRows = computed<TableEntry[]>(() => {
  const out: TableEntry[] = sortedQualified.value.map((row) => ({
    divider: false,
    row,
    rank: rankByMember.value.get(row.member_id) ?? null,
  }));
  if (sortedUnqualified.value.length > 0) {
    out.push({ divider: true, row: null, rank: null });
    out.push(...sortedUnqualified.value.map((row) => ({ divider: false, row, rank: null })));
  }
  out.push(...sortRows(unrankedAll.value).map((row) => ({ divider: false, row, rank: null })));
  return out;
});

// 로그인한 본인 줄. 20여 명 중 자기 이름을 눈으로 찾지 않게 강조한다.
function isSelf(row: YearlySummary): boolean {
  const id = currentMember.value?.id;
  return id !== undefined && id !== null && String(id) === String(row.member_id);
}

// 표 위 한 줄 요약 : 20여 줄을 스크롤해 "나" 배지를 찾지 않아도 되게 한다.
const myRow = computed(() => summary.value.find((r) => isSelf(r)) ?? null);
// 로그인 회원의 줄이 곧 올 자리. 받는 중이고 아직 받은 표가 없을 때만 자리를 잡는다
// (이미 받아 둔 해를 다시 받는 중이면 기존 줄을 그대로 둔다).
const myRowPending = computed(
  () => rankingPending.value && summary.value.length === 0 && currentMember.value?.id != null
);
const myRank = computed(() => (myRow.value ? rankByMember.value.get(String(myRow.value.member_id)) ?? null : null));

// 기준 미달 회원에게 판정만 두지 않고 지금 기준까지 남은 참석 횟수를 보인다.
// 기준은 치른 경기 수에 따라 오르므로(minRoundsFor) "현재 기준" 으로 적는다.
function roundsShort(attended: number): number {
  return Math.max(0, minRoundsNum.value - attended);
}
const rankedTotal = computed(() => rankedQualified.value.length);

function rowDomId(memberId: string): string {
  return `ranking-row-${memberId}`;
}
// 내 줄로 이동. 가운데로 스크롤하고 이름 칸에 포커스를 옮겨 화면 낭독기도 따라간다.
async function scrollToMe(): Promise<void> {
  if (!myRow.value) return;
  await nextTick();
  const el = document.getElementById(rowDomId(String(myRow.value.member_id)));
  if (!el) return;
  // 움직임 줄이기 설정이면 바로 이동한다 (behavior 가 CSS scroll-behavior 보다 우선한다).
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  el.focus({ preventScroll: true });
}

// 상위 4명 카드. 공동 4위가 여럿이어도 카드와 표 강조가 같은 사람을 가리키게
// 순위 4 이내인 회원만 싣는다 (인원으로 자르지 않는다).
const podium = computed(() =>
  rankedQualified.value.filter((r) => (rankByMember.value.get(r.member_id) ?? Infinity) <= 4)
);
// 카드 수에 맞춘 배치. grid-cols-4 고정이면 시즌 초 2~3명은 오른쪽이 빈 칸으로, 공동 4위로
// 5장 이상이면 마지막 카드가 둘째 줄 왼쪽에 홀로 놓여 "5위"처럼 읽혔다.
// 1~4장은 장수만큼 열을 나눠 폭을 채우고, 5장 이상은 한 줄 4장 폭 그대로 줄바꿈하되 가운데 맞춤.
// (Tailwind 가 읽도록 클래스는 문자열 그대로 둔다)
const PODIUM_GRID: Record<number, string> = {
  1: 'grid grid-cols-1',
  2: 'grid grid-cols-2',
  3: 'grid grid-cols-3',
  4: 'grid grid-cols-4',
};
const podiumWraps = computed(() => podium.value.length > 4);
const podiumLayoutClass = computed(() => PODIUM_GRID[podium.value.length] ?? 'flex flex-wrap justify-center');

// ── 줄 상세 (디스클로저) ─────────────────────────────────────────────────────
// 좁은 화면에서는 기준핸디와 Winner/Medalist/Host 열이 숨는다. 회원 이름을
// 누르면 그 회원의 한 해 성적을 숨은 것까지 모아 보여 준다.
// md 부터는 열이 전부 보여 창을 열어도 표와 같은 내용이라 아예 열지 않는다.
const compact = useCompactTable('md');
const detailEntry = ref<TableEntry | null>(null);
const detailOpen = ref(false);

function openDetail(entry: TableEntry): void {
  detailEntry.value = entry;
  detailOpen.value = true;
}

// 창을 열어 둔 채 화면을 넓히면(회전·창 크기 조절) 뒤의 표에 같은 값이
// 드러난다 — 그때는 창을 닫는다.
watch(compact, (isCompact) => {
  if (!isCompact) detailOpen.value = false;
});

// ── 엑셀(CSV) 다운로드 ────────────────────────────────────────────────────────
// 파일에는 화면에 보이는 그대로를 담는다 — 선택한 연도·최소 참석 기준·정렬 순서.
// 여기서 다시 집계하면 화면과 파일이 어긋나 어느 쪽이 맞는지 알 수 없게 된다.
const { exportYearlyRanking } = useRecordExport();

// 내보낼 줄이 없으면 머리줄뿐인 파일이 내려간다. 그럴 때는 버튼을 막고 이유를 붙인다.
// 받아 둔 표가 있으면 다시 받는 중이어도 화면에 보이는 그대로 내보낸다.
// 이유는 본문(골격·오류 상자·0회 해 안내·빈 표)이 이미 보이는 사실이라 낭독용으로만 둔다.
// 어휘는 본문 오류 제목과 같은 "연간 랭킹"으로 맞춘다.
const csvBlockedReason = computed(() => {
  // 지난 해 순위 근거를 받는 중이면 순위 없는 파일이 나가지 않게 막는다.
  if (basisPending.value) return '순위 계산 중 · 끝난 뒤 CSV 가능';
  if (summary.value.length > 0) return '';
  if (rankingPending.value) return '연간 랭킹 받는 중 · 받은 뒤 CSV 가능';
  if (rankingError.value) return '연간 랭킹 불러오기 실패 · CSV 불가';
  return '내려받을 기록 없음 · CSV 불가';
});

function handleExport(): void {
  if (csvBlockedReason.value) return;
  const rows = tableRows.value
    .filter((e) => e.row !== null)
    .map((e) => ({
      rank: rankable.value ? e.rank : null,
      member_name: e.row!.member_name,
      attended_count: e.row!.attended_count,
      std_hc: stdHcMap.value.get(e.row!.member_id) ?? null,
      avg_net_score: e.row!.avg_net_score,
      avg_score: e.row!.avg_score,
      winner_count: e.row!.winner_count,
      medalist_count: e.row!.medalist_count,
      host_count: e.row!.host_count,
    }));
  // 기본이 아닌 기준으로 매긴 순위는 파일에도 기준을 남긴다 (상위 카드·내 순위 줄 꼬리표와 같은 이유).
  const basisNote = ranksOn.value && rankBasis.value !== DEFAULT_RANK_BASIS ? rankBasisLabel.value : null;
  exportYearlyRanking(selectedYear.value, rows, ranksOn.value ? minRoundsNum.value : null, basisNote);
}

// 1~4위는 메달 그림에 숫자를 붙인다. 그림 모양은 기기마다 달라 숫자가 뜻을 맡는다.
function rankMedal(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  if (rank === 4) return '🏅';
  return '';
}

// 금·은·동 다음은 '쇠'다. 쇠 색 메달 이모지는 없으므로 메달의 색을 빼고
// 한 톤 어둡게 눌러 무광 금속으로 보이게 한다 (그냥 회색으로만 두면 은과
// 구분이 안 된다). 이모지는 글자라 색만 바꿀 수 없어 필터를 쓴다.
function rankIconClass(rank: number): string {
  return rank === 4 ? 'inline-block grayscale brightness-90 contrast-125' : '';
}

// 고정(sticky) 열은 밑으로 지나가는 셀을 가려야 하므로 불투명한 bg-card 를 깐다.
// 그러면 tr 에 걸린 반투명 강조·hover 틴트가 이 두 열에서만 사라져 왼쪽에 흰
// 홈이 생긴다. isolate + 음수 z-index ::before 로 셀 배경 위·글자 아래에 같은
// 틴트를 다시 얹어 맞춘다. (tr 쪽 클래스와 색을 함께 유지할 것)
// relative 는 넣지 말 것 — cn(tailwind-merge)이 sticky 와 같은 그룹으로 보고
// 뒤엣것만 남겨 고정이 통째로 풀린다. isolate 만으로 ::before 의 -z-10 이 먹는다.
const STICKY_BASE = 'sticky z-10 bg-card isolate before:absolute before:inset-0 before:-z-10 before:transition-colors';
function stickyTint(rank: number | null, self: boolean): string {
  if (self) return 'before:bg-row-self';
  if (rank === null) return 'group-hover:before:bg-muted/50';
  // 상위 4명은 호버에도 틴트를 짙게 하지 않는다. /10 이면 Net 글자가 4.36:1 로 떨어진다.
  if (rank <= 4) return 'before:bg-primary/5';
  return 'group-hover:before:bg-muted/50';
}
function rowClass(rank: number | null, self: boolean): string {
  // 본인 줄은 순위가 없어도 흐리게 두지 않는다 (row-self 바탕 위 muted 글자는 대비가 모자람).
  if (self) return cn('bg-row-self transition-colors', rank !== null && rank <= 4 ? 'font-semibold' : '');
  // 흐린 글자는 "기준 미달 구역" 표시다. 순위를 매기지 않는 해(조회 창 밖·0회)는 모든 줄이
  // rank null 이라 표 전체가 비활성처럼 흐려지므로, 그때는 기본 글자색으로 둔다.
  if (rank === null && ranksOn.value) return 'text-muted-foreground hover:bg-muted/50 transition-colors';
  if (rank === null) return 'hover:bg-muted/50 transition-colors';
  if (rank <= 4) return 'bg-primary/5 font-semibold';
  return 'hover:bg-muted/50 transition-colors';
}

// 정렬 가능한 열. 머리글 버튼 마크업은 한 벌만 쓰고 이 목록으로 돌린다.
// 기준핸디는 순위를 매기지 않는 해에는 값이 없어 숨긴다.
// 순위 기준 지표 열을 회원 바로 옆(앞)에 두고 머리에 '기준' 꼬리표를 단다. 상위 카드(metricOrder)와
// 같은 규칙이다. 예전에는 늘 평균 Net → 평균 스코어 순서라 375px 에서 순위 옆 첫 숫자(파랑·굵은 Net)를
// 순위 근거로 읽었다. 기준을 바꾸면 열 순서도 따라 바뀐다.
// short : 375px 머리글. '평균 스코어'·'평균 Net' 전체 이름이면 본인 줄("나" 배지)이 가로로 넘친다.
// 접근 이름(aria-label)은 전체 이름을 담아 보이는 글자를 포함한다(label-in-name).
interface SortColumn {
  key: SortKey;
  label: string;
  short: string;
  cls: string;
}
const METRIC_COLUMN: Record<RankBasis, SortColumn> = {
  avg_score: { key: 'avg_score', label: '평균 스코어', short: '스코어', cls: '' },
  avg_net_score: { key: 'avg_net_score', label: '평균 Net', short: 'Net', cls: '' },
};
const sortColumns = computed<SortColumn[]>(() => [
  ...metricOrder.value.map((k) => METRIC_COLUMN[k]),
  { key: 'attended_count', label: '참석 횟수', short: '참석 횟수', cls: 'hidden sm:table-cell' },
  ...(hcShown.value ? [{ key: 'std_hc' as const, label: `${selectedYear.value.slice(2)}년 기준핸디`, short: `${selectedYear.value.slice(2)}년 기준핸디`, cls: 'hidden sm:table-cell' }] : []),
]);
// 순위 기준 열인지. 순위를 매기는 해에만 '기준'이 뜻이 있다.
function isBasisColumn(key: SortKey): boolean {
  return ranksOn.value && key === rankBasis.value;
}
// 정렬 버튼 이름은 보이는 열 이름(+ '기준')까지만. th 의 이름이 이 버튼 이름으로 계산되어
// 표 칸을 옮길 때마다 열 제목으로 읽힌다. 조작 안내('정렬·순위는 그대로')는 칸마다 되풀이되지 않게
// 공용 문장 하나(SORT_HINT_ID)를 aria-describedby 로 잇는다. 이름은 보이는 글자를 품는다(label-in-name).
const SORT_HINT_ID = 'ranking-sort-hint';
function sortButtonLabel(col: SortColumn): string {
  return `${col.label}${isBasisColumn(col.key) ? ' 기준' : ''}`;
}

// 시상 횟수. 0회는 표처럼 '-'(흐린 보통 굵기)로 두어 실제 수상과 모양이 갈린다.
// Medalist 수상색(흐린 잉크, rank.ts)이 0회의 흐린 글자와 같아 색으로는 갈리지 않았다.
function awardClass(rank: 'Winner' | 'Medalist' | 'Host'): string {
  return cn(RANK_STYLE[rank].text, 'font-mono font-bold');
}
const columnCount = computed(() => 2 + sortColumns.value.length + 3);
// 기준핸디 열이 없는 해로 바뀌면 정렬을 순위 기준 열로 되돌린다.
// 평균 스코어로 고정해 두면 평균 Net 기준일 때 기준과 다른 열로 정렬되고
// '순위 순으로 보기' 안내가 사용자 조작 없이 뜬다.
watch(hcShown, (ok) => {
  if (!ok && sortKey.value === 'std_hc') {
    sortKey.value = rankBasis.value;
    sortAsc.value = true;
  }
});
</script>

<template>
  <div class="w-full bg-background">
    <div class="container mx-auto px-4 py-2 max-w-5xl space-y-3">
      <!-- 연도·기준 선택 -->
      <div class="flex flex-wrap items-center gap-2">
        <!-- 순위가 몇 월 경기까지 반영됐는지 제목 아래 한 줄로 밝힌다 ("이번 달 결과 들어갔나"). -->
        <div class="mr-auto min-w-0">
          <!-- 다시 받는 동안 표는 그대로 두므로(재조회 규칙) 옛 값으로 오인하지 않게 제목 옆에 회전 표시.
               낭독은 표의 aria-busy 가 맡아 여기는 숨긴다. 움직임 줄이기에서는 멈춘 아이콘 + 글자. -->
          <div class="flex items-center gap-1.5">
            <h1 class="m-0 text-lg font-bold text-foreground">연간 랭킹</h1>
            <span
              v-if="tableRefreshing"
              class="inline-flex items-center gap-1 text-[13px] text-muted-foreground"
              aria-hidden="true"
            >
              <RefreshCw class="size-3.5 animate-spin motion-reduce:animate-none" />
              불러오는 중
            </span>
          </div>
          <p v-if="ranksOn && lastPlayedMonth" class="m-0 text-[13px] leading-tight text-muted-foreground">{{ lastPlayedMonth }}월 경기까지 반영</p>
        </div>
        <!-- 고를 연도가 하나뿐이면 드롭다운이 아니라 그냥 그 연도다.
             기록이 다음 해로 넘어가면 자동으로 선택 상자가 나타난다. -->
        <template v-if="yearOptions.length > 1">
          <label for="ranking-year" class="sr-only">연도 선택</label>
          <Select
            id="ranking-year"
            :model-value="selectedYear"
            @update:model-value="(v: string) => pickYear(v)"
            :options="yearOptions"
            placeholder=""
            size="xs"
            class="w-28 sm:w-24 shrink-0"
          />
        </template>
        <span v-else-if="selectedYear" class="text-sm font-semibold text-foreground shrink-0">
          {{ selectedYear }}년
        </span>
        <!-- 좁은 화면에서는 글자가 숨겨져 아이콘만 남으므로 이름을 따로 준다.
             막혀도 disabled 로 두지 않는다. disabled 는 Tab 순서에서 빠져 막힌 이유(describedby)를
             키보드·낭독기 사용자가 만나지 못한다. 같은 화면 다시 시도 버튼처럼 aria-disabled 로 알리고
             누름은 handleExport 첫 줄에서 막는다. -->
        <Button
          variant="outline"
          size="xs"
          class="shrink-0 gap-1 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-background aria-disabled:hover:text-foreground"
          :title="`${selectedYear ? `${selectedYear}년 ` : ''}연간 랭킹 CSV 다운로드(엑셀용)${csvBlockedReason ? ` · ${csvBlockedReason}` : ''}`"
          :aria-label="`${selectedYear ? `${selectedYear}년 ` : ''}연간 랭킹 CSV 다운로드(엑셀용)`"
          :aria-describedby="csvBlockedReason ? 'ranking-csv-reason' : undefined"
          :aria-disabled="csvBlockedReason ? 'true' : undefined"
          @click="handleExport"
        >
          <Download class="w-3.5 h-3.5" aria-hidden="true" />
          <span class="hidden sm:inline">CSV</span>
        </Button>
        <!-- 막힌 이유는 낭독용. 받는 중·실패·빈 해 모두 아래 본문이 같은 사실을 보이므로
             머리줄에 한 줄 더 붙이지 않는다 (375px 에서 연도마다 튀지 않게). -->
        <span v-if="csvBlockedReason" id="ranking-csv-reason" class="sr-only">{{ csvBlockedReason }}</span>
      </div>

      <!-- 상위 4명 하이라이트 카드. 모바일에서는 한 줄 4칸에 이름과 기준 지표만 둔다.
           나머지(다른 지표·참석·시상)는 표와 줄 상세 창에 있고, sm 이상에서만 카드에 보인다.
           모바일에서도 숫자 위에 지표 이름(스코어·Net)을 짧게 붙인다. -->
      <!-- 기본이 아닌 기준으로 매긴 메달은 카드만 잘라 공유해도 공식 순위로 읽히지 않게 꼬리표를 단다. -->
      <p v-if="podium.length > 0 && rankBasis !== DEFAULT_RANK_BASIS" class="m-0 text-[13px] text-muted-foreground">
        {{ rankBasisLabel }} 기준 순위
      </p>
      <div v-if="podium.length > 0" :class="[podiumLayoutClass, 'gap-2 sm:gap-3']">
        <Card
          v-for="(row, idx) in podium"
          :key="row.member_id"
          :class="cn(
            podiumCardClass((rankByMember.get(row.member_id) ?? idx + 1) - 1),
            podiumWraps && 'min-w-0 basis-[calc((100%-1.5rem)/4)] sm:basis-[calc((100%-2.25rem)/4)]',
          )"
        >
          <CardContent class="px-1 pt-2 pb-2 sm:px-3 sm:pb-3 text-center space-y-0.5">
            <p class="flex items-center justify-center gap-0.5 leading-none" :aria-label="rankAria(row.member_id, rankByMember.get(row.member_id) ?? idx + 1)" role="img">
              <span class="text-xl" :class="rankIconClass(rankByMember.get(row.member_id) ?? idx + 1)" aria-hidden="true">{{ rankMedal(rankByMember.get(row.member_id) ?? idx + 1) }}</span>
              <span class="font-mono text-base font-bold text-foreground" aria-hidden="true">{{ rankByMember.get(row.member_id) ?? idx + 1 }}</span>
              <span v-if="isTied(row.member_id)" class="ml-0.5 text-[13px] font-semibold text-muted-foreground" aria-hidden="true">공동</span>
            </p>
            <!-- 375px 4칸(약 80px)에서 긴 이름은 잘리지 않고 두 줄로. sm 이상은 폭이 넉넉해 한 줄 말줄임. -->
            <p class="font-bold text-sm sm:text-base leading-tight break-keep wrap-break-word sm:truncate" :title="row.member_name">{{ row.member_name }}</p>
            <!-- 두 지표를 모두 보이되 순위 기준인 쪽을 위에 두고 진하게 쓴다.
                 카드에 한 지표만 있으면 "이 숫자가 낮은데 왜 아래 등수냐"가 된다.
                 모바일에서는 기준 지표 하나만 보이고, 이름은 숫자 윗줄에 둔다. -->
            <p
              v-for="(key, keyIdx) in metricOrder"
              :key="key"
              class="text-sm"
              :class="[key === rankBasis ? 'text-foreground' : 'text-muted-foreground', keyIdx > 0 ? 'hidden sm:block' : '']"
            >
              <template v-if="key === 'avg_score'">
                <span class="block text-[13px] sm:inline sm:text-sm"><span class="sm:hidden">스코어</span><span class="hidden sm:inline">평균 스코어</span></span>
                <span class="font-mono font-semibold sm:ml-1 text-avg-score">
                  <template v-if="row.avg_score !== null">{{ row.avg_score.toFixed(1) }}</template>
                  <span v-else class="text-muted-foreground">-</span>
                </span>
              </template>
              <template v-else>
                <span class="block text-[13px] sm:inline sm:text-sm"><span class="sm:hidden">Net</span><span class="hidden sm:inline">평균 Net</span></span>
                <span
                  class="font-mono font-semibold sm:ml-1"
                  :class="netColorClass(row.avg_net_score)"
                >
                  {{ formatNet(row.avg_net_score) }}
                </span>
              </template>
            </p>
            <p class="hidden sm:block text-sm text-muted-foreground">{{ row.attended_count }}회 참석</p>
            <div class="hidden sm:flex justify-center gap-1 flex-wrap pt-1.5">
              <RankBadge v-if="row.winner_count" rank="Winner" :count="row.winner_count" class="text-[13px]" />
              <RankBadge v-if="row.medalist_count" rank="Medalist" :count="row.medalist_count" class="text-[13px]" />
              <RankBadge v-if="row.host_count" rank="Host" :count="row.host_count" class="text-[13px]" />
            </div>
          </CardContent>
        </Card>
      </div>
      <!-- 상위 4명 자리 골격. 순위 기준 구역은 클라이언트 데이터로 먼저 그려지는데, 서버 집계가
           도착한 뒤 카드가 그 위에 끼어들면 기준 토글·규칙 보기가 손가락 아래에서 밀린다.
           받는 중에는 카드와 같은 줄 구성(메달 줄·이름·지표, sm 이상은 둘째 지표·참석 줄)으로
           자리를 잡아 둔다. 낭독은 표의 aria-busy·상태 문구가 맡으므로 골격은 숨긴다. -->
      <div
        v-else-if="rankingPending && ranksOn && summary.length === 0"
        class="grid grid-cols-4 gap-2 sm:gap-3"
        aria-hidden="true"
      >
        <Card v-for="i in 4" :key="i">
          <CardContent class="px-1 pt-2 pb-2 sm:px-3 sm:pb-3 text-center space-y-0.5">
            <p class="flex justify-center leading-none"><span class="text-xl inline-block w-8 rounded bg-muted animate-pulse motion-reduce:animate-none">&nbsp;</span></p>
            <p class="text-sm sm:text-base"><span class="inline-block w-10 sm:w-16 rounded bg-muted animate-pulse motion-reduce:animate-none">&nbsp;</span></p>
            <p class="text-sm">
              <span class="block text-[13px] sm:hidden">&nbsp;</span>
              <span class="inline-block w-8 sm:w-24 rounded bg-muted/60 animate-pulse motion-reduce:animate-none">&nbsp;</span>
            </p>
            <p class="hidden sm:block text-sm"><span class="inline-block w-24 rounded bg-muted/60 animate-pulse motion-reduce:animate-none">&nbsp;</span></p>
            <p class="hidden sm:block text-sm"><span class="inline-block w-14 rounded bg-muted/60 animate-pulse motion-reduce:animate-none">&nbsp;</span></p>
          </CardContent>
        </Card>
      </div>

      <!-- 순위 기준·부여 조건. 표를 읽기 전에 기준부터 보이도록 표 위에 둔다.
           순위 기준은 이 토글로만 바뀌고, 열 제목은 보기 순서만 바꾼다. -->
      <section v-if="ranksOn && selectedYear" aria-label="순위 기준" class="space-y-2">
        <!-- 기준 토글 · 참석 기준 · 규칙 접기를 한 줄에 둔다. 좁으면 묶음 단위로 줄바꿈된다.
             참석 기준은 순위 제외를 가르므로 접지 않고 늘 보인다.
             규칙 목록은 줄 아래 전체 폭으로 펼쳐야 해서 details 대신 펼침 버튼을 쓴다
             (details 는 요약과 내용이 한 상자라 요약만 줄에 두고 내용을 줄 아래로 뺄 수 없다).
             375px 에서는 표 머리가 첫 화면에 닿도록 한 줄(토글 + 규칙 보기)로 줄인다.
             - '순위 기준' 글자는 낭독용으로만 둔다(토글 두 칸 이름이 기준을 말한다).
             - 참석 기준 문장은 내 순위 줄이 "참석 N회(기준 M회)"로 같은 내용을 말하므로 숨기고,
               규칙 목록 첫 줄로 옮긴다. 내 순위 줄이 없으면(명단에 없는 계정) 그대로 보인다. -->
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <!-- '순위 기준' 이름과 두 칸 토글을 한 상자로 묶는다(sm 이상 : 왼쪽 이름 칸 + 세로 구분선).
               375px 은 이름이 낭독용이라 상자에 토글만 남는다. -->
          <div class="inline-flex items-stretch rounded-md border border-input bg-background">
            <span id="rank-basis-label" class="sr-only text-sm font-semibold text-foreground sm:not-sr-only sm:flex sm:items-center sm:rounded-l-[calc(var(--radius)-1px)] sm:border-r sm:border-input sm:bg-muted/50 sm:px-3">순위 기준</span>
            <div
              role="radiogroup"
              aria-labelledby="rank-basis-label"
              class="inline-flex p-0.5"
            >
              <button
                v-for="opt in rankBasisOptions"
                :key="opt.value"
                type="button"
                role="radio"
                :aria-checked="rankBasis === opt.value"
                :tabindex="rankBasis === opt.value ? 0 : -1"
                :class="cn(
                  'min-h-11 sm:min-h-8 sm:pointer-coarse:min-h-11 rounded-[calc(var(--radius)-4px)] px-3 text-sm font-medium transition-colors',
                  rankBasis === opt.value
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )"
                @click="setRankBasis(opt.value)"
                @keydown.left.prevent="moveBasis($event, 0)"
                @keydown.up.prevent="moveBasis($event, 0)"
                @keydown.right.prevent="moveBasis($event, 1)"
                @keydown.down.prevent="moveBasis($event, 1)"
                @keydown.home.prevent="moveBasis($event, 0)"
                @keydown.end.prevent="moveBasis($event, 1)"
              >
                {{ opt.label }}<span v-if="opt.value === DEFAULT_RANK_BASIS" class="font-normal">(기본)</span>
              </button>
            </div>
          </div>
          <p class="m-0 text-sm text-muted-foreground" :class="myRow || myRowPending ? 'hidden sm:block' : ''">
            치른 {{ yearMeetingCount }}회 중
            <strong class="text-foreground">{{ minRoundsNum }}회(50%) 이상</strong> 참석 회원에게만 순위
          </p>
          <button
            type="button"
            class="inline-flex min-h-11 sm:min-h-8 sm:pointer-coarse:min-h-11 cursor-pointer select-none items-center gap-1 rounded-md -mx-1 px-1 text-sm font-medium text-foreground hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-ring"
            :aria-expanded="ruleOpen"
            aria-controls="rank-rule-list"
            @click="ruleOpen = !ruleOpen"
          >
            <ChevronRight
              class="size-4 transition-transform motion-reduce:transition-none"
              :class="ruleOpen ? 'rotate-90' : ''"
              aria-hidden="true"
            />
            <span class="sm:hidden">규칙 보기</span><span class="hidden sm:inline">순위 규칙 자세히</span>
          </button>
          <!-- 순위 규칙과 용어를 따로 묶는다(21차). 한 목록에 섞이면 낭독기가 항목 수를 틀리게 읽고
               '참석 횟수' 정의가 순위 규칙 연장으로 들린다. 두 소제목은 화면·낭독 모두에 보인다.
               정렬 안내는 표 캡션 낭독·정렬 상태 줄이 맡아 여기서 뺀다. -->
          <div
            v-show="ruleOpen"
            id="rank-rule-list"
            class="basis-full space-y-1.5 text-sm text-muted-foreground"
          >
            <p id="rank-rule-heading" class="m-0 text-[13px] font-medium text-foreground">순위 규칙</p>
            <ul aria-labelledby="rank-rule-heading" class="m-0 list-disc space-y-0.5 pl-6">
              <li v-if="myRow || myRowPending" class="sm:hidden">치른 {{ yearMeetingCount }}회 중 {{ minRoundsNum }}회(50%) 이상 참석 회원에게만 순위</li>
              <li><strong class="text-foreground">{{ rankBasisLabel }}</strong> 낮은 순</li>
              <li>같으면 {{ rankBasis === 'avg_score' ? '평균 Net으로' : '평균 스코어로' }} 가림 · 둘 다 같으면 공동 순위</li>
              <!-- 판정은 반올림 전 평균으로 한다(lib/ranking.ts). 화면 숫자가 같아도 순위가 갈리는 이유를 밝힌다. -->
              <li>평균 비교 : 반올림 전 값 기준 · 화면 표시(평균 스코어 소수 1자리, 평균 Net 소수 2자리)가 같아도 순위가 다를 수 있음</li>
            </ul>
            <p id="rank-term-heading" class="m-0 pt-1 text-[13px] font-medium text-foreground">용어</p>
            <dl aria-labelledby="rank-term-heading" class="m-0 space-y-0.5">
              <div class="flex flex-wrap gap-x-1"><dt class="font-medium text-foreground">참석 횟수:</dt><dd class="m-0">스코어·당월 핸디가 모두 있는 라운드만</dd></div>
              <div class="flex flex-wrap gap-x-1"><dt class="font-medium text-foreground">스코어:</dt><dd class="m-0">파 대비 오버 타수</dd></div>
              <div class="flex flex-wrap gap-x-1"><dt class="font-medium text-foreground">Net:</dt><dd class="m-0">스코어 − 당월 핸디 · 낮을수록 좋음</dd></div>
              <!-- 기준핸디 산정 근거로 가는 길. 표의 기준핸디 열을 보고 메뉴를 뒤지지 않게 한다. -->
              <div class="flex flex-wrap items-center gap-x-1">
                <dt class="font-medium text-foreground">기준핸디 산정:</dt>
                <dd class="m-0">
                  <RouterLink
                    :to="ROUTE_PATHS.HANDICAP_POLICY"
                    class="inline-flex min-h-11 sm:min-h-8 sm:pointer-coarse:min-h-11 items-center rounded-md px-1 font-medium text-primary-strong underline underline-offset-2 hover:bg-accent hover:text-accent-foreground"
                  >핸디 정책</RouterLink>
                </dd>
              </div>
            </dl>
          </div>
        </div>
        <!-- 내 순위 한 줄. 표에서 내 줄을 찾지 않아도 된다. -->
        <!-- 받는 중에는 같은 높이(버튼 줄)로 자리만 잡아 둔다. 도착 순간 표 머리가 밀리지 않게. -->
        <div
          v-if="myRowPending"
          class="flex items-center gap-x-3 rounded-lg border border-border bg-row-self px-3 py-1.5 text-sm"
          aria-hidden="true"
        >
          <span class="inline-block w-40 rounded bg-muted animate-pulse motion-reduce:animate-none">&nbsp;</span>
          <span class="ml-auto -mr-2 inline-block h-11 w-20 sm:h-9 sm:pointer-coarse:h-11" />
        </div>
        <div
          v-else-if="myRow"
          class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-row-self px-3 py-1.5 text-sm text-foreground"
        >
          <p class="m-0">
            <template v-if="myRank !== null">
              내 순위 <strong class="font-mono text-base">{{ isTied(String(myRow.member_id)) ? '공동 ' : '' }}{{ myRank }}위</strong>
              <span class="text-muted-foreground"> / {{ rankedTotal }}명</span>
            </template>
            <template v-else>
              <strong>순위 제외</strong><span class="text-muted-foreground">(참석 기준 미달)</span>
            </template>
            <span class="text-muted-foreground"> · </span>
            참석 <span class="font-mono font-semibold">{{ myRow.attended_count }}</span>회(기준 {{ minRoundsNum }}회)
            <!-- 기본이 아닌 기준으로 본 순위는 캡처해 돌려도 공식 순위로 읽히지 않게 꼬리표를 단다. -->
            <span v-if="myRank !== null && rankBasis !== DEFAULT_RANK_BASIS" class="text-[13px] text-muted-foreground"> · {{ rankBasisLabel }} 기준</span>
          </p>
          <Button variant="ghost" size="sm" class="ml-auto -mr-2 text-primary-strong" @click="scrollToMe">
            내 줄 보기
          </Button>
          <!-- 줄바꿈해 버튼은 첫 줄 오른쪽에 남긴다. -->
          <p v-if="myRank === null && ranksOn" class="m-0 basis-full text-[13px] text-muted-foreground">
            현재 기준까지 참석 <span class="font-mono font-semibold text-foreground">{{ roundsShort(myRow.attended_count) }}</span>회 부족 · 치른 경기 늘면 기준도 상승
          </p>
        </div>
        <!-- 그해 참석 0회 : 표에 내 줄이 없으므로 이유를 한 줄로 알린다 (나의 기록과 같은 문구). -->
        <p
          v-else-if="currentMember && !rankingPending && !rankingError"
          class="m-0 rounded-lg border border-border bg-row-self px-3 py-2 text-sm text-foreground"
        >
          <template v-if="ranksOn">
            <strong>순위 제외</strong><span class="text-muted-foreground">(참석 기준 미달)</span>
            <span class="text-muted-foreground"> · </span>
            참석 <span class="font-mono font-semibold">0</span>회(기준 {{ minRoundsNum }}회)
            <span class="block text-[13px] text-muted-foreground">
              현재 기준까지 참석 <span class="font-mono font-semibold text-foreground">{{ roundsShort(0) }}</span>회 부족 · 치른 경기 늘면 기준도 상승
            </span>
          </template>
          <template v-else>
            <strong>순위 제외</strong><span class="text-muted-foreground"> · {{ selectedYear }}년 참석 0회</span>
          </template>
        </p>
      </section>
      <!-- 치른 경기가 아직 없는 해 : 기준이 0회가 되므로 순위를 매기지 않는다 -->
      <div
        v-else-if="noGamesYet"
        class="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground"
      >
        <Info class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="min-w-0 space-y-2">
          <!-- 다시 받기에 성공하면 초점이 여기로 온다 (사라진 버튼 대신). -->
          <p ref="noGamesMessageEl" tabindex="-1" class="m-0 leading-relaxed">
            <strong>{{ selectedYear }}년은 아직 치른 경기 없음</strong><br />
            첫 경기 스코어 저장 후 참석 기준·순위 표시
          </p>
          <!-- 표 카드가 숨은 해라 받기 실패도 이 상자 안에서 알린다 (표 카드가 갑자기 나타나지 않게).
               다시 받는 동안에도 이 묶음과 버튼을 남겨 초점을 지키고, 문장만 바꾼다. -->
          <div
            v-if="hideEmptyTable && (rankingError || noGamesRetrying)"
            class="flex flex-wrap items-center gap-x-2 gap-y-1"
          >
            <div class="min-w-0">
              <!-- 상태 영역은 묶음과 함께 먼저 있어야 바뀐 문장을 읽는다. 비었을 때는 자리를 차지하지 않는다. -->
              <p role="status" :class="noGamesRetrying ? 'm-0 text-[13px] text-muted-foreground' : 'sr-only'">{{ noGamesRetrying ? '연간 랭킹 다시 불러오는 중' : '' }}</p>
              <div role="alert">
                <template v-if="!noGamesRetrying && rankingError">
                  <p class="m-0 text-destructive">연간 랭킹 불러오기 실패</p>
                  <p class="m-0 text-[13px] text-muted-foreground wrap-break-word">{{ noGamesErrorCause }}</p>
                </template>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              class="gap-1.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              id="no-games-retry"
              :aria-disabled="noGamesRetrying || undefined"
              @click="retryNoGames"
            >
              <RefreshCw class="w-4 h-4" aria-hidden="true" />
              다시 시도
            </Button>
          </div>
        </div>
      </div>
      <!-- 조회 창 밖의 해 : 참석 기준 계산용 경기 기록을 못 받았을 때만 순위를 매기지 않는다.
           받는 중에는 표 골격이 자리를 맡으므로 이 상자를 그리지 않는다. -->
      <div
        v-else-if="selectedYear && (basisError || basisRetrying)"
        class="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground"
      >
        <Info class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="min-w-0 space-y-2">
          <p class="m-0 leading-relaxed">
            <strong>{{ selectedYear }}년 순위 미산정</strong><br />
            참석 기준 계산용 경기 기록 불러오기 실패 · 회원별 성적 요약만 표시
          </p>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <div class="min-w-0">
              <p role="status" :class="basisRetrying ? 'm-0 text-[13px] text-muted-foreground' : 'sr-only'">{{ basisRetrying ? '경기 기록 다시 불러오는 중' : '' }}</p>
              <p role="alert" :class="!basisRetrying && basisError ? 'm-0 text-[13px] text-muted-foreground wrap-break-word' : 'sr-only'">
                <template v-if="!basisRetrying && basisError">{{ errorCause(basisError) }}</template>
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              class="gap-1.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              id="basis-retry"
              :aria-disabled="basisRetrying || undefined"
              @click="retryBasis"
            >
              <RefreshCw class="w-4 h-4" aria-hidden="true" />
              다시 시도
            </Button>
          </div>
        </div>
      </div>

      <!-- 전체 랭킹 테이블 -->
      <!-- 카드가 표를 감싼다: 표는 좁은 화면에서 줄일 수 없는 최소 폭이 있고
           가로 스크롤은 main 이 맡는다. 카드 폭을 그 최소 폭(w-min)에 맞춰야
           테두리·배경이 표 오른쪽 끝까지 따라간다. 넓은 화면에서는
           min-w-full 이 이겨서 예전과 똑같이 폭을 가득 채운다. -->
      <Card v-if="!hideEmptyTable" class="w-min min-w-full">
        <CardContent class="px-2 sm:px-6">
          <!-- 제목 이동(H 키)으로 표 구역에 닿게 한다. 화면에는 위 머리줄이 같은 말을 한다. -->
          <!-- 다시 받기 실패 상자의 다시 시도가 성공하면 초점이 여기로 온다 (사라진 버튼 대신). -->
          <h2 id="ranking-table-title" ref="tableTitleEl" tabindex="-1" class="sr-only">{{ selectedYear ? `${selectedYear}년 ` : '' }}연간 랭킹 표</h2>
          <!-- 기록이 하나도 없으면 연도 목록 자체가 비어 selectedYear 도 빈 값이다.
               그대로 끼우면 "년 기록이 없습니다" 가 된다. -->
          <AsyncState
            label="연간 랭킹"
            :loading="tableFirstLoading"
            :skeleton-rows="8"
            :error="rankingError"
            :empty="summary.length === 0"
            :empty-title="selectedYear ? `${selectedYear}년 기록 없음` : '기록 없음'"
            empty-hint="모임 결과 저장 후 이 표에 순위 표시"
            container-class="mt-4"
            @retry="retryRanking"
          >
          <div class="pt-4" :aria-busy="tableRefreshing ? 'true' : undefined">
            <!-- 다시 받기 실패 : 알림·상태 틀은 늘 두고 내용만 바꾼다. 버튼은 틀 밖 형제로.
                 다시 받는 동안에도 상자와 버튼을 남겨(aria-disabled) 초점을 지키고 문장만 바꾼다. -->
            <div :class="refreshBoxShown ? ['mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3 py-2 text-sm', refreshRetrying ? 'border-border' : 'border-destructive/50'] : ''">
              <div :class="refreshBoxShown ? 'mr-auto min-w-0' : ''">
                <p role="status" :class="refreshRetrying ? 'm-0 text-muted-foreground' : 'sr-only'">{{ refreshRetrying ? '연간 랭킹 다시 불러오는 중' : '' }}</p>
                <p role="alert" aria-atomic="true" :class="refreshFailed && !refreshRetrying ? 'm-0 text-destructive' : 'sr-only'">
                  <template v-if="refreshFailed && !refreshRetrying">최신 순위 불러오기 실패 · 아래 표는 직전 기록 기준<span class="block text-[13px] text-muted-foreground">{{ errorCause(getYearlySummaryError(selectedYear) ?? '') }}</span></template>
                </p>
              </div>
              <Button
                v-if="refreshBoxShown"
                id="refresh-retry"
                variant="outline"
                size="sm"
                class="gap-1.5 text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                :aria-disabled="refreshRetrying || undefined"
                @click="retryRefresh"
              >
                <RefreshCw class="w-4 h-4" aria-hidden="true" />
                다시 시도
              </Button>
            </div>
            <!-- 열 정렬 버튼 공용 설명. 버튼마다 붙이면 칸 이동마다 되풀이되어 한 곳에만 둔다. -->
            <span :id="SORT_HINT_ID" class="sr-only">누르면 이 열 순으로 정렬 · 순위는 그대로</span>
            <!-- 순위가 아닌 열로 정렬했을 때 : 순위는 그대로라는 것과 되돌릴 길을 보인다 -->
            <!-- 알림 영역(role=status)은 항상 두고 내용만 바꾼다. 영역이 함께 생기면
                 화면 낭독기가 첫 안내를 놓칠 수 있다. 알림 영역에는 안내 문장만 두고
                 버튼은 형제로 뺀다 (안내가 생길 때 버튼 이름까지 읽히지 않게). -->
            <div
              :class="ranksOn && !inRankOrder ? 'mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-2 text-sm text-muted-foreground' : ''"
            >
              <p role="status" class="m-0">
                <template v-if="ranksOn && !inRankOrder">{{ sortKeyLabel }} {{ sortAsc ? '낮은' : '높은' }} 순 보기 · 순위는 {{ rankBasisLabel }} 기준 그대로</template>
                <span v-else-if="rankOrderNotice" class="sr-only">{{ rankOrderNotice }}</span>
              </p>
              <Button v-if="ranksOn && !inRankOrder" variant="outline" size="sm" class="gap-1.5" @click="resetToRankOrder">
                <ListOrdered class="w-3.5 h-3.5" aria-hidden="true" />
                순위 순으로 보기
              </Button>
            </div>
            <!-- scroll=false: 스크롤은 페이지가 한다. 그래야 위쪽 카드가 함께
                 밀려 올라가고, 열 제목만 화면 맨 위에 남는다. -->
            <Table
              :scroll="false"
              class="text-sm [&_thead_th]:bg-muted [&_thead_th]:text-foreground"
              :caption="tableCaption">
              <TableHeader>
                <TableRow>
                  <!-- 가로 스크롤에도 순위·회원은 남는다.
                       순위 열 폭은 내부 w-10 + 좌우 px-2 로 정확히 56px 고정이고,
                       회원 열의 left-14(=56px)가 거기에 맞춰져 있다. 표 셀의
                       width/min-width 는 auto 레이아웃에서 무시될 수 있어(실측 45px)
                       내용 폭으로 못박았다. 셋 중 하나를 바꾸면 나머지도 바꿀 것. -->
                  <TableHead class="font-bold text-foreground whitespace-nowrap sticky left-0 z-30 bg-card px-2" scope="col">
                    <div class="w-10">순위</div>
                  </TableHead>
                  <TableHead class="font-bold text-foreground whitespace-nowrap sticky left-14 z-30 bg-card" scope="col">회원</TableHead>
                  <!-- 정렬은 버튼이어야 한다. th 에 @click 만 달면 마우스로만 쓸 수 있고
                       Tab 으로는 닿지도 않는다. 상태는 aria-sort 가 알리고 아이콘은 보조다. -->
                  <TableHead
                    v-for="col in sortColumns"
                    :key="col.key"
                    :class="cn('font-bold text-center whitespace-nowrap p-0', col.cls)"
                    scope="col"
                    :aria-sort="sortAriaSort(col.key)"
                  >
                    <button
                      type="button"
                      class="w-full h-full min-h-11 sm:min-h-0 sm:pointer-coarse:min-h-11 px-1.5 sm:px-2 py-2.5 inline-flex items-center justify-center gap-1 select-none hover:text-primary-strong focus-visible:-outline-offset-2"
                      :aria-label="sortButtonLabel(col)"
                      :aria-describedby="SORT_HINT_ID"
                      :id="`ranking-sort-${col.key}`"
                      @click="setSort(col.key)"
                    >
                      <span class="sm:hidden">{{ col.short }}</span><span class="hidden sm:inline">{{ col.label }}</span>
                      <!-- 순위 기준 열 표시. 정렬 화살표 색만으로는 어느 열이 순위 근거인지 읽히지 않는다. -->
                      <span
                        v-if="isBasisColumn(col.key)"
                        class="rounded-sm bg-primary/10 px-1 text-[13px] font-semibold leading-5 text-primary-strong"
                      >기준</span>
                      <component
                        :is="sortKey !== col.key ? ChevronsUpDown : sortAsc ? ArrowUp : ArrowDown"
                        class="w-3.5 h-3.5"
                        :class="sortKey === col.key ? 'text-primary' : 'text-muted-foreground'"
                        aria-hidden="true"
                      />
                    </button>
                  </TableHead>
                  <TableHead class="font-bold text-center whitespace-nowrap hidden md:table-cell" scope="col">Winner</TableHead>
                  <TableHead class="font-bold text-center whitespace-nowrap hidden md:table-cell" scope="col">Medalist</TableHead>
                  <TableHead class="font-bold text-center whitespace-nowrap hidden md:table-cell" scope="col">Host</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <template v-for="entry in tableRows" :key="entry.row?.member_id ?? '__divider'">
                  <!-- 기준 미달 구역 시작 -->
                  <TableRow v-if="entry.divider" class="bg-muted/50 hover:bg-muted/50">
                    <TableCell :colspan="columnCount" class="text-sm text-muted-foreground py-1.5">
                      아래는 참석 {{ minRoundsNum }}회 미만(50% 미만)으로 순위에서 제외된 회원
                    </TableCell>
                  </TableRow>
                  <TableRow
                    v-else-if="entry.row"
                    :class="cn('group', rowClass(entry.rank, isSelf(entry.row)))"
                  >
                    <TableCell :class="cn('font-medium whitespace-nowrap px-2 left-0', STICKY_BASE, stickyTint(entry.rank, isSelf(entry.row)))">
                      <!-- w-10 + 좌우 px-2 = 56px. 회원 열의 left-14 가 여기에 맞춰져 있다. -->
                      <div class="w-10">
                        <span
                          v-if="entry.rank !== null"
                          role="img"
                          class="inline-flex items-center gap-0.5 whitespace-nowrap"
                          :aria-label="rankAria(entry.row.member_id, entry.rank)"
                        ><span v-if="entry.rank <= 4" :class="rankIconClass(entry.rank)" aria-hidden="true">{{ rankMedal(entry.rank) }}</span><span class="font-mono" aria-hidden="true">{{ entry.rank }}</span></span>
                        <span v-if="entry.rank !== null && isTied(entry.row.member_id)" class="block text-[13px] font-semibold leading-none text-muted-foreground" aria-hidden="true">공동</span>
                        <template v-if="entry.rank === null"><span aria-hidden="true">-</span><span class="sr-only">{{ ranksOn ? '순위 제외' : '순위 미산정' }}</span></template>
                      </div>
                    </TableCell>
                    <TableCell
                      row-header
                      :id="isSelf(entry.row) ? rowDomId(String(entry.row.member_id)) : undefined"
                      :tabindex="isSelf(entry.row) ? -1 : undefined"
                      :class="cn('font-medium whitespace-nowrap left-14 scroll-mt-24', STICKY_BASE, stickyTint(entry.rank, isSelf(entry.row)))"
                    >
                      <RowDetailButton :label="entry.row.member_name" :enabled="compact" compact-below="md" @click="openDetail(entry)">{{ entry.row.member_name }}</RowDetailButton>
                      <!-- 본인 줄 : 바탕색 말고도 글자로 알린다 -->
                      <span
                        v-if="isSelf(entry.row)"
                        class="ml-1.5 inline-flex items-center rounded-sm border border-primary-strong px-1 text-[13px] font-bold leading-5 text-primary-strong"
                      >나</span>
                      <!-- 모바일은 참석 열이 숨는다. 순위 제외의 유일한 기준이라 이름 아래에 남긴다. -->
                      <!-- 기준 미달 줄은 '참석 N회 · 기준 M회'가 이름보다 길어 375px 에서 표를 넓힌다.
                           구분점에서만 줄을 바꿀 수 있게 묶음마다 nowrap 을 둔다. -->
                      <span class="block sm:hidden whitespace-normal text-[13px] font-normal leading-tight text-muted-foreground">
                        <span class="whitespace-nowrap">참석 <span class="font-mono">{{ entry.row.attended_count }}</span>회</span><template v-if="ranksOn && entry.rank === null"> · <span class="whitespace-nowrap">기준 <span class="font-mono">{{ minRoundsNum }}</span>회</span></template>
                      </span>
                    </TableCell>
                    <!-- 숫자 칸은 머리글(sortColumns)과 같은 순서로 그린다. 순위 기준 열은 한 단계 큰 굵은 글자. -->
                    <TableCell
                      v-for="col in sortColumns"
                      :key="col.key"
                      :class="cn('text-center font-mono whitespace-nowrap', col.cls, isBasisColumn(col.key) ? 'text-base font-bold' : '')"
                    >
                      <template v-if="col.key === 'attended_count'">{{ entry.row.attended_count }}회</template>
                      <template v-else-if="col.key === 'std_hc'">{{ stdHcMap.get(entry.row.member_id) ?? '-' }}</template>
                      <span v-else-if="col.key === 'avg_net_score'" :class="cn(netColorClass(entry.row.avg_net_score), isBasisColumn(col.key) ? 'font-bold' : '')">{{ formatNet(entry.row.avg_net_score) }}</span>
                      <template v-else>
                        <span v-if="entry.row.avg_score !== null" :class="cn('text-avg-score', isBasisColumn(col.key) ? 'font-bold' : 'font-semibold')">{{ entry.row.avg_score.toFixed(1) }}</span>
                        <span v-else class="text-muted-foreground">-</span>
                      </template>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden md:table-cell">
                      <span v-if="entry.row.winner_count" :class="awardClass('Winner')">{{ entry.row.winner_count }}회</span>
                      <template v-else><span class="text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></template>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden md:table-cell">
                      <span v-if="entry.row.medalist_count" :class="awardClass('Medalist')">{{ entry.row.medalist_count }}회</span>
                      <template v-else><span class="text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></template>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden md:table-cell">
                      <span v-if="entry.row.host_count" :class="awardClass('Host')">{{ entry.row.host_count }}회</span>
                      <template v-else><span class="text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></template>
                    </TableCell>
                  </TableRow>
                </template>
              </TableBody>
            </Table>
            <p v-if="setting('handicap_notice')" class="text-[13px] text-muted-foreground mt-2 px-4">
              {{ setting('handicap_notice') }}
            </p>
          </div>
          </AsyncState>
        </CardContent>
      </Card>

      <!-- 회원 한 명의 그해 성적 전부 -->
      <RowDetailDialog
        v-model:open="detailOpen"
        :title="detailEntry?.row?.member_name ?? ''"
        :subtitle="`${selectedYear}년${detailEntry?.row && isSelf(detailEntry.row) ? ' · 나' : ''}`"
      >
        <template v-if="detailEntry?.row">
          <DetailItem label="순위">
            <span v-if="detailEntry.rank !== null">{{ rankAria(detailEntry.row.member_id, detailEntry.rank) }}</span>
            <span v-else-if="ranksOn" class="text-muted-foreground text-sm">순위 제외(참석 기준 미달) · 기준 {{ minRoundsNum }}회 · 현재 기준까지 {{ roundsShort(detailEntry.row.attended_count) }}회 부족</span>
            <span v-else-if="noGamesYet" class="text-muted-foreground text-sm">순위 미산정 · 아직 치른 경기 없음</span>
            <span v-else class="text-muted-foreground text-sm">순위 미산정 · 참석 기준 계산용 경기 기록 불러오기 실패</span>
          </DetailItem>
          <DetailItem label="참석 횟수"><span class="font-mono">{{ detailEntry.row.attended_count }}</span>회</DetailItem>
          <DetailItem v-if="hcShown" :label="`${selectedYear.slice(2)}년 기준핸디`">
            <span class="font-mono">{{ stdHcMap.get(detailEntry.row.member_id) ?? '-' }}</span>
          </DetailItem>
          <!-- 표·상위 카드와 같은 순서(metricOrder) : 순위를 정한 지표가 먼저, 이름에 '· 기준'. -->
          <template v-for="key in metricOrder" :key="key">
            <DetailItem v-if="key === 'avg_net_score'" :label="rankBasis === key ? '평균 Net · 기준' : '평균 Net'">
              <span :class="cn('font-mono', rankBasis === key && 'font-semibold', netColorClass(detailEntry.row.avg_net_score))">
                {{ formatNet(detailEntry.row.avg_net_score) }}
              </span>
            </DetailItem>
            <DetailItem v-else :label="rankBasis === key ? '평균 스코어 · 기준' : '평균 스코어'">
              <span v-if="detailEntry.row.avg_score !== null" class="font-mono text-avg-score font-semibold">
                {{ detailEntry.row.avg_score.toFixed(1) }}
              </span>
              <span v-else class="text-muted-foreground">-</span>
            </DetailItem>
          </template>
          <DetailItem label="Winner">
            <span v-if="detailEntry.row.winner_count" :class="awardClass('Winner')">{{ detailEntry.row.winner_count }}회</span>
            <template v-else><span class="text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></template>
          </DetailItem>
          <DetailItem label="Medalist">
            <span v-if="detailEntry.row.medalist_count" :class="awardClass('Medalist')">{{ detailEntry.row.medalist_count }}회</span>
            <template v-else><span class="text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></template>
          </DetailItem>
          <DetailItem label="Host">
            <span v-if="detailEntry.row.host_count" :class="awardClass('Host')">{{ detailEntry.row.host_count }}회</span>
            <template v-else><span class="text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></template>
          </DetailItem>
        </template>
      </RowDetailDialog>

    </div>
  </div>
</template>
