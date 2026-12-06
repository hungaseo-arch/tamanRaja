<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowUp, ArrowDown, ChevronsUpDown, Download } from 'lucide-vue-next';
import {
  getYearlySummary,
  hasYearlySummary,
  loadYearlySummary,
  yearlyRankingLoading,
  yearlyRankingError,
  yearlyRankingVersion,
  MEETINGS,
  MEETING_RESULTS,
  getDefaultRankingYear,
  MONTHLY_HANDICAPS,
  setting,
} from '@/data';
import type { YearlySummary } from '@/lib';
import { cn } from '@/lib/utils';
import { RANK_STYLE, podiumCardClass } from '@/lib/rank';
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

const availableYears = computed(() =>
  [...new Set(MEETINGS.map((m) => m.year_month.substring(0, 4)))].sort(
    (a, b) => Number(b) - Number(a)
  )
);

const yearOptions = computed(() => availableYears.value.map((y) => ({ value: y, label: `${y}년` })));

const selectedYear = ref<string>('');

// 문서 제목에 보고 있는 연도를 붙인다 (4-5). 연도는 주소에 없어 라우터가 모른다.
watch(selectedYear, (y) => setPageTitle(y ? `연간 랭킹 ${y}` : '연간 랭킹'), { immediate: true });

// 기본은 올해 이하에서 스코어가 있는 가장 최근 해 (getDefaultRankingYear).
// 사용자가 연도를 직접 고르기 전까지는 모임·결과가 늦게 도착해도 기본값을 다시 맞춘다.
const userPickedYear = ref(false);
watch(
  () => [availableYears.value, MEETING_RESULTS.length] as const,
  ([years]) => {
    if (years.length === 0) return;
    if (!userPickedYear.value || !years.includes(selectedYear.value)) {
      selectedYear.value = getDefaultRankingYear();
    }
  },
  { immediate: true }
);
function pickYear(y: string): void {
  userPickedYear.value = true;
  selectedYear.value = y;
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

// 아직 한 번도 못 받은 연도는 "기록 없음"이 아니라 "불러오는 중"이다.
const rankingPending = computed(
  () => yearlyRankingLoading.value || (!!selectedYear.value && !hasYearlySummary(selectedYear.value))
);

// ── 최소 참석 기준 (P1-3) ────────────────────────────────────────────────────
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
const playedMeetingIds = computed(() => {
  const ids = new Set<string>();
  for (const r of MEETING_RESULTS) {
    if (r.attended && r.score !== null && r.score > 0) ids.add(r.meeting_id);
  }
  return ids;
});

const yearMeetingCount = computed(
  () =>
    MEETINGS.filter(
      (m) => m.year_month.startsWith(selectedYear.value) && playedMeetingIds.value.has(m.id)
    ).length
);
const minRoundsNum = computed(() => Math.ceil(yearMeetingCount.value / 2));

const qualified = computed(() =>
  summary.value.filter((r) => r.attended_count >= minRoundsNum.value)
);
const unqualified = computed(() =>
  summary.value.filter((r) => r.attended_count < minRoundsNum.value)
);

// ── 랭킹 기준 ────────────────────────────────────────────────────────────────
// 평균 Net 과 평균 스코어는 서로 다른 이야기를 한다. 핸디를 뺀 실력 대비
// 성적이 평균 Net, 친 그대로가 평균 스코어다. 어느 쪽으로 볼지는 보는
// 사람이 정하게 하고, 그 열 제목을 누르면 그 지표가 순위 기준이 된다.
// 기본값은 서버 yearly_ranking 이 매기는 기준(평균 스코어)과 맞춘다.
type RankBasis = 'avg_net_score' | 'avg_score';
const rankBasis = ref<RankBasis>('avg_score');

const rankBasisLabel = computed(() =>
  rankBasis.value === 'avg_score' ? '평균 스코어' : '평균 Net'
);

// 기준 지표를 카드 위쪽에 놓아 "무엇으로 매긴 순위인지"가 먼저 읽히게 한다.
const metricOrder = computed<RankBasis[]>(() =>
  rankBasis.value === 'avg_net_score'
    ? ['avg_net_score', 'avg_score']
    : ['avg_score', 'avg_net_score']
);

// 서버가 평균 Net 을 못 내려 주면 NaN 이 들어온다(data/index.ts). 0 으로 보이지
// 않도록 여기서 "값 없음"으로 되돌린다.
function finiteOrNull(v: number | null): number | null {
  return v !== null && Number.isFinite(v) ? v : null;
}

function metric(row: YearlySummary, key: RankBasis): number | null {
  return finiteOrNull(key === 'avg_score' ? row.avg_score : row.avg_net_score);
}

function formatNet(v: number): string {
  return Number.isFinite(v) ? `${v >= 0 ? '+' : ''}${v.toFixed(2)}` : '-';
}
function netColorClass(v: number): string {
  if (!Number.isFinite(v)) return 'text-muted-foreground';
  return v >= 0 ? 'text-net-plus' : 'text-net-minus';
}

// 순위는 표 정렬과 분리돼 있다. 참석·기준핸디로 정렬해도 순위는 그대로고,
// 평균 Net / 평균 스코어를 누를 때만 기준이 바뀐다.
// 기준 지표가 같으면 나머지 지표로 가린다. 둘 다 같으면 동순위(공동 N위)다.
function byRankingRule(a: YearlySummary, b: YearlySummary): number {
  const primary = rankBasis.value;
  const secondary: RankBasis = primary === 'avg_score' ? 'avg_net_score' : 'avg_score';

  for (const key of [primary, secondary]) {
    const av = metric(a, key);
    const bv = metric(b, key);
    if (av === null && bv === null) continue; // 둘 다 없으면 다음 지표로
    if (av === null) return 1; // 값 없는 회원은 항상 뒤로
    if (bv === null) return -1;
    if (av !== bv) return av - bv;
  }
  return 0;
}

const rankedQualified = computed(() => [...qualified.value].sort(byRankingRule));

// 동순위는 같은 등수를 받고 다음 등수는 건너뛴다(1, 1, 3). 정렬 안정성에 기대
// 임의 순서로 한 명을 억울하게 밀어내지 않는다.
const rankInfo = computed(() => {
  const ranks = new Map<string, number>();
  const tied = new Set<string>();
  const sorted = rankedQualified.value;
  sorted.forEach((r, i) => {
    if (i > 0 && byRankingRule(sorted[i - 1], r) === 0) {
      const prev = sorted[i - 1];
      ranks.set(r.member_id, ranks.get(prev.member_id)!);
      tied.add(r.member_id);
      tied.add(prev.member_id);
    } else {
      ranks.set(r.member_id, i + 1);
    }
  });
  return { ranks, tied };
});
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
const sortKey = ref<SortKey>('avg_score');
const sortAsc = ref(true);

function setSort(key: SortKey): void {
  if (sortKey.value === key) sortAsc.value = !sortAsc.value;
  else {
    sortKey.value = key;
    sortAsc.value = true; // 새 열은 항상 오름차순부터 (모든 지표가 낮을수록 좋다)
  }
  // 순위를 매길 수 있는 두 지표는 누르는 순간 랭킹 기준이 된다.
  // 참석·기준핸디는 순위 기준이 될 수 없으므로 직전 기준을 유지한다.
  if (key === 'avg_net_score' || key === 'avg_score') rankBasis.value = key;
}

function sortAriaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
  if (sortKey.value !== key) return 'none';
  return sortAsc.value ? 'ascending' : 'descending';
}

const stdHcMap = computed(() => {
  const map = new Map<string, number>();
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
    if (h.year_month > latestMonth) continue;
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
  return out;
});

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

function handleExport(): void {
  const rows = tableRows.value
    .filter((e) => e.row !== null)
    .map((e) => ({
      rank: e.rank,
      member_name: e.row!.member_name,
      attended_count: e.row!.attended_count,
      std_hc: stdHcMap.value.get(e.row!.member_id) ?? null,
      avg_net_score: e.row!.avg_net_score,
      avg_score: e.row!.avg_score,
      winner_count: e.row!.winner_count,
      medalist_count: e.row!.medalist_count,
      host_count: e.row!.host_count,
    }));
  exportYearlyRanking(selectedYear.value, rows, minRoundsNum.value);
}

function rankLabel(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  if (rank === 4) return '🏅';
  return `${rank}위`;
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
function stickyTint(rank: number | null): string {
  if (rank === null) return 'group-hover:before:bg-muted/50';
  if (rank <= 4) return 'before:bg-primary/5 group-hover:before:bg-primary/10';
  return 'group-hover:before:bg-muted/50';
}
</script>

<template>
  <div class="w-full bg-background">
    <div class="container mx-auto px-4 py-2 max-w-5xl space-y-3">
      <!-- 연도·기준 선택 -->
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="text-lg font-bold text-foreground mr-auto">연간 랭킹</h1>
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
        <!-- 좁은 화면에서는 글자가 숨겨져 아이콘만 남으므로 이름을 따로 준다. -->
        <Button
          variant="outline"
          size="xs"
          class="shrink-0 gap-1"
          :title="`${selectedYear}년 연간 랭킹 CSV 다운로드(엑셀용)`"
          :aria-label="`${selectedYear}년 연간 랭킹 CSV 다운로드(엑셀용)`"
          @click="handleExport"
        >
          <Download class="w-3.5 h-3.5" aria-hidden="true" />
          <span class="hidden sm:inline">CSV</span>
        </Button>
      </div>

      <!-- 상위 4명 하이라이트 카드. 모바일에서는 한 줄 4칸에 이름과 기준 지표만 둔다.
           나머지(다른 지표·참석·시상)는 표와 줄 상세 창에 있고, sm 이상에서만 카드에 보인다.
           모바일에서도 숫자 위에 지표 이름(스코어·Net)을 짧게 붙인다. -->
      <div v-if="rankedQualified.length > 0" class="grid grid-cols-4 gap-2 sm:gap-3">
        <Card
          v-for="(row, idx) in rankedQualified.slice(0, 4)"
          :key="row.member_id"
          :class="podiumCardClass((rankByMember.get(row.member_id) ?? idx + 1) - 1)"
        >
          <CardContent class="px-1 pt-2 pb-2 sm:px-3 sm:pb-3 text-center space-y-0.5">
            <p class="text-xl">
              <span role="img" :aria-label="rankAria(row.member_id, rankByMember.get(row.member_id) ?? idx + 1)" :class="rankIconClass(rankByMember.get(row.member_id) ?? idx + 1)">{{ rankLabel(rankByMember.get(row.member_id) ?? idx + 1) }}</span><span v-if="isTied(row.member_id)" class="ml-0.5 text-xs font-semibold text-muted-foreground" aria-hidden="true">공동</span>
            </p>
            <p class="font-bold text-sm sm:text-base truncate">{{ row.member_name }}</p>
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
                <span class="block text-xs sm:inline sm:text-sm"><span class="sm:hidden">스코어</span><span class="hidden sm:inline">평균 스코어</span></span>
                <span class="font-mono font-semibold sm:ml-1 text-avg-score">
                  <template v-if="row.avg_score !== null">{{ row.avg_score.toFixed(1) }}</template>
                  <span v-else class="text-muted-foreground">-</span>
                </span>
              </template>
              <template v-else>
                <span class="block text-xs sm:inline sm:text-sm"><span class="sm:hidden">Net</span><span class="hidden sm:inline">평균 Net</span></span>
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
              <RankBadge v-if="row.winner_count" rank="Winner" :count="row.winner_count" class="text-xs" />
              <RankBadge v-if="row.medalist_count" rank="Medalist" :count="row.medalist_count" class="text-xs" />
              <RankBadge v-if="row.host_count" rank="Host" :count="row.host_count" class="text-xs" />
            </div>
          </CardContent>
        </Card>
      </div>

      <!-- 전체 랭킹 테이블 -->
      <!-- 카드가 표를 감싼다: 표는 좁은 화면에서 줄일 수 없는 최소 폭이 있고
           가로 스크롤은 main 이 맡는다. 카드 폭을 그 최소 폭(w-min)에 맞춰야
           테두리·배경이 표 오른쪽 끝까지 따라간다. 넓은 화면에서는
           min-w-full 이 이겨서 예전과 똑같이 폭을 가득 채운다. -->
      <Card class="w-min min-w-full">
        <CardContent class="px-2 sm:px-6">
          <!-- 기록이 하나도 없으면 연도 목록 자체가 비어 selectedYear 도 빈 값이다.
               그대로 끼우면 "년 기록이 없습니다" 가 된다. -->
          <AsyncState
            label="연간 랭킹"
            :loading="rankingPending"
            :skeleton-rows="8"
            :error="yearlyRankingError"
            :empty="summary.length === 0"
            :empty-title="selectedYear ? `${selectedYear}년 기록 없음` : '기록 없음'"
            empty-hint="모임 결과 저장 후 이 표에 순위 표시"
            container-class="mt-4"
            @retry="retryRanking"
          >
          <div class="pt-4">
            <!-- scroll=false: 스크롤은 페이지가 한다. 그래야 위쪽 카드가 함께
                 밀려 올라가고, 열 제목만 화면 맨 위에 남는다. -->
            <Table
              :scroll="false"
              class="text-sm [&_thead_th]:bg-muted [&_thead_th]:text-foreground"
              :caption="`${selectedYear}년 연간 랭킹 — ${rankBasisLabel} 낮은 순, 치른 ${yearMeetingCount}회 모임 중 50% 이상(${minRoundsNum}회) 참석자 대상`">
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
                  <TableHead
                    class="font-bold text-center whitespace-nowrap hidden sm:table-cell p-0"
                    scope="col"
                    :aria-sort="sortAriaSort('attended_count')"
                  >
                    <!-- 정렬은 버튼이어야 한다. th 에 @click 만 달면 마우스로만
                         쓸 수 있고 Tab 으로는 닿지도 않는다. 아래 세 열도 같다. -->
                    <button
                      type="button"
                      class="w-full h-full min-h-11 sm:min-h-0 px-1.5 sm:px-2 py-2.5 inline-flex items-center justify-center gap-1 select-none hover:text-primary"
                      :aria-label="`참석 횟수 기준으로 정렬`"
                      @click="setSort('attended_count')"
                    >
                      참석 횟수
                      <component
                        :is="sortKey !== 'attended_count' ? ChevronsUpDown : sortAsc ? ArrowUp : ArrowDown"
                        class="w-3 h-3"
                        :class="sortKey === 'attended_count' ? 'text-primary' : 'opacity-30'"
                        aria-hidden="true"
                      />
                    </button>
                  </TableHead>
                  <TableHead
                    class="font-bold text-center whitespace-nowrap hidden sm:table-cell p-0"
                    scope="col"
                    :aria-sort="sortAriaSort('std_hc')"
                  >
                    <button
                      type="button"
                      class="w-full h-full min-h-11 sm:min-h-0 px-1.5 sm:px-2 py-2.5 inline-flex items-center justify-center gap-1 select-none hover:text-primary"
                      :aria-label="`기준핸디 기준으로 정렬`"
                      @click="setSort('std_hc')"
                    >
                      기준핸디
                      <component
                        :is="sortKey !== 'std_hc' ? ChevronsUpDown : sortAsc ? ArrowUp : ArrowDown"
                        class="w-3 h-3"
                        :class="sortKey === 'std_hc' ? 'text-primary' : 'opacity-30'"
                        aria-hidden="true"
                      />
                    </button>
                  </TableHead>
                  <TableHead
                    class="font-bold text-center whitespace-nowrap p-0"
                    scope="col"
                    :aria-sort="sortAriaSort('avg_net_score')"
                  >
                    <button
                      type="button"
                      class="w-full h-full min-h-11 sm:min-h-0 px-1.5 sm:px-2 py-2.5 inline-flex items-center justify-center gap-1 select-none hover:text-primary"
                      :aria-label="`평균 Net 기준으로 정렬`"
                      @click="setSort('avg_net_score')"
                    >
                      평균 Net
                      <component
                        :is="sortKey !== 'avg_net_score' ? ChevronsUpDown : sortAsc ? ArrowUp : ArrowDown"
                        class="w-3 h-3"
                        :class="sortKey === 'avg_net_score' ? 'text-primary' : 'opacity-30'"
                        aria-hidden="true"
                      />
                    </button>
                  </TableHead>
                  <TableHead
                    class="font-bold text-center whitespace-nowrap p-0"
                    scope="col"
                    :aria-sort="sortAriaSort('avg_score')"
                  >
                    <button
                      type="button"
                      class="w-full h-full min-h-11 sm:min-h-0 px-1.5 sm:px-2 py-2.5 inline-flex items-center justify-center gap-1 select-none hover:text-primary"
                      :aria-label="`평균 스코어 기준으로 정렬`"
                      @click="setSort('avg_score')"
                    >
                      평균 스코어
                      <component
                        :is="sortKey !== 'avg_score' ? ChevronsUpDown : sortAsc ? ArrowUp : ArrowDown"
                        class="w-3 h-3"
                        :class="sortKey === 'avg_score' ? 'text-primary' : 'opacity-30'"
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
                    <TableCell :colspan="9" class="text-sm text-muted-foreground py-1.5">
                      아래는 50% 미만 참석으로 순위에서 제외된 회원
                    </TableCell>
                  </TableRow>
                  <TableRow
                    v-else-if="entry.row"
                    :class="cn('group', entry.rank === null
                      ? 'text-muted-foreground hover:bg-muted/50 transition-colors'
                      : entry.rank <= 4
                        ? 'bg-primary/5 hover:bg-primary/10 transition-colors font-semibold'
                        : 'hover:bg-muted/50 transition-colors')"
                  >
                    <TableCell :class="cn('font-medium whitespace-nowrap px-2 left-0', STICKY_BASE, stickyTint(entry.rank))">
                      <!-- w-10 + 좌우 px-2 = 56px. 회원 열의 left-14 가 여기에 맞춰져 있다. -->
                      <div class="w-10">
                        <span
                          v-if="entry.rank !== null"
                          role="img"
                          :aria-label="rankAria(entry.row.member_id, entry.rank)"
                          :class="rankIconClass(entry.rank)"
                        >{{ rankLabel(entry.rank) }}</span>
                        <span v-if="entry.rank !== null && isTied(entry.row.member_id)" class="block text-xs font-semibold leading-none text-muted-foreground" aria-hidden="true">공동</span>
                        <template v-if="entry.rank === null"><span aria-hidden="true">-</span><span class="sr-only">순위 없음</span></template>
                      </div>
                    </TableCell>
                    <TableCell row-header :class="cn('font-medium whitespace-nowrap left-14', STICKY_BASE, stickyTint(entry.rank))">
                      <RowDetailButton :label="entry.row.member_name" :enabled="compact" @click="openDetail(entry)">{{ entry.row.member_name }}</RowDetailButton>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden sm:table-cell">{{ entry.row.attended_count }}회</TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap hidden sm:table-cell">{{ stdHcMap.get(entry.row.member_id) ?? '-' }}</TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap">
                      <span :class="netColorClass(entry.row.avg_net_score)">
                        {{ formatNet(entry.row.avg_net_score) }}
                      </span>
                    </TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap">
                      <span
                        v-if="entry.row.avg_score !== null"
                        class="text-avg-score font-semibold"
                      >{{ entry.row.avg_score.toFixed(1) }}</span>
                      <span v-else class="text-muted-foreground">-</span>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden md:table-cell">
                      <span v-if="entry.row.winner_count" :class="cn(RANK_STYLE.Winner.text, 'font-bold')">{{ entry.row.winner_count }}회</span>
                      <span v-else class="text-muted-foreground">-</span>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden md:table-cell">
                      <span v-if="entry.row.medalist_count" :class="cn(RANK_STYLE.Medalist.text, 'font-bold')">{{ entry.row.medalist_count }}회</span>
                      <span v-else class="text-muted-foreground">-</span>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden md:table-cell">
                      <span v-if="entry.row.host_count" :class="cn(RANK_STYLE.Host.text, 'font-bold')">{{ entry.row.host_count }}회</span>
                      <span v-else class="text-muted-foreground">-</span>
                    </TableCell>
                  </TableRow>
                </template>
              </TableBody>
            </Table>
            <p v-if="setting('handicap_notice')" class="text-xs text-muted-foreground mt-2 px-4">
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
        :subtitle="`${selectedYear}년`"
      >
        <template v-if="detailEntry?.row">
          <DetailItem label="순위">
            <span v-if="detailEntry.rank !== null">{{ rankAria(detailEntry.row.member_id, detailEntry.rank) }}</span>
            <span v-else class="text-muted-foreground text-sm">50% 미만 참석 — 순위 제외</span>
          </DetailItem>
          <DetailItem label="참석 횟수">{{ detailEntry.row.attended_count }}회</DetailItem>
          <DetailItem label="기준핸디">
            <span class="font-mono">{{ stdHcMap.get(detailEntry.row.member_id) ?? '-' }}</span>
          </DetailItem>
          <DetailItem label="평균 Net">
            <span :class="cn('font-mono', netColorClass(detailEntry.row.avg_net_score))">
              {{ formatNet(detailEntry.row.avg_net_score) }}
            </span>
          </DetailItem>
          <DetailItem label="평균 스코어(오버파)">
            <span v-if="detailEntry.row.avg_score !== null" class="font-mono text-avg-score font-semibold">
              {{ detailEntry.row.avg_score.toFixed(1) }}
            </span>
            <span v-else class="text-muted-foreground">-</span>
          </DetailItem>
          <DetailItem label="Winner">
            <span :class="cn(detailEntry.row.winner_count ? RANK_STYLE.Winner.text : 'text-muted-foreground', 'font-bold')">
              {{ detailEntry.row.winner_count }}회
            </span>
          </DetailItem>
          <DetailItem label="Medalist">
            <span :class="cn(detailEntry.row.medalist_count ? RANK_STYLE.Medalist.text : 'text-muted-foreground', 'font-bold')">
              {{ detailEntry.row.medalist_count }}회
            </span>
          </DetailItem>
          <DetailItem label="Host">
            <span :class="cn(detailEntry.row.host_count ? RANK_STYLE.Host.text : 'text-muted-foreground', 'font-bold')">
              {{ detailEntry.row.host_count }}회
            </span>
          </DetailItem>
        </template>
      </RowDetailDialog>

      <!-- 순위 부여 조건. 한 번 읽으면 되는 조건만 둔다. -->
      <p class="text-sm text-muted-foreground leading-relaxed">
        {{ selectedYear }}년 치른 {{ yearMeetingCount }}회 모임 중
        <strong class="text-foreground">50% 이상({{ minRoundsNum }}회)</strong> 참석한
        회원에게만 순위 부여 · 참석·기준핸디 정렬은 순위에 영향 없음 · 기준이 같으면 공동 순위
      </p>
    </div>
  </div>
</template>
