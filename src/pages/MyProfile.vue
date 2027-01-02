<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useEventListener, useIntervalFn } from '@vueuse/core';
import { ChevronRight, Download, RefreshCw } from 'lucide-vue-next';
import { useAuth } from '@/composables/useAuth';
import { useRecordExport } from '@/composables/useRecordExport';
import { useCompactTable } from '@/composables/useCompactTable';
import {
  MEETINGS,
  MEETING_RESULTS,
  MONTHLY_HANDICAPS,
  GOLF_COURSES,
  resolveHandicap,
  setting,
  recordsFromYear,
  isRankingBasisAvailable,
  isRankingBasisPending,
  isRankingBasisLoading,
  getRankingBasisError,
  loadRankingBasis,
  rankingResultsFor,
  getDefaultRankingYear,
  getYearlySummary,
  hasYearlySummary,
  loadYearlySummary,
  yearlyRankingVersion,
  getYearlySummaryError,
  isYearlySummaryLoading,
  dataInitialized,
} from '@/data';
import {
  getMemberScores,
  getMemberHandicaps,
  hasMemberScores,
  hasMemberHandicaps,
  loadMemberScores,
  loadMemberHandicaps,
  scoresError,
  handicapError,
} from '@/data/history';
import { ROUTE_PATHS } from '@/lib';
import { formatPending, formatValue } from '@/lib/format';
import { cn } from '@/lib/utils';
import { errorCause } from '@/lib/errors';
import { RANK_STYLE, isRankName } from '@/lib/rank';
import type { ResultRank } from '@/lib';
import { DEFAULT_RANK_BASIS, RANK_BASIS_LABEL, assignRanks, countPlayedMeetings, lastPlayedMonthOf, minRoundsFor } from '@/lib/ranking';
import AsyncState from '@/components/ui/AsyncState.vue';
import RowDetailDialog from '@/components/ui/RowDetailDialog.vue';
import RowDetailButton from '@/components/ui/RowDetailButton.vue';
import DetailItem from '@/components/ui/DetailItem.vue';
import Button from '@/components/ui/Button.vue';
import Select from '@/components/ui/Select.vue';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import Badge from '@/components/ui/Badge.vue';
import RankBadge from '@/components/ui/RankBadge.vue';
import GroupBadge from '@/components/ui/GroupBadge.vue';
import MemberScoreTrend from '@/components/MemberScoreTrend.vue';
import Table from '@/components/ui/Table.vue';
import TableHeader from '@/components/ui/TableHeader.vue';
import TableBody from '@/components/ui/TableBody.vue';
import TableRow from '@/components/ui/TableRow.vue';
import TableHead from '@/components/ui/TableHead.vue';
import TableCell from '@/components/ui/TableCell.vue';

const router = useRouter();
const route = useRoute();
const { isLoggedIn, isAdmin, currentMember } = useAuth();

// 유휴 자동 로그아웃으로 세션이 끊겨도 빈 화면에 남지 않도록, 시작할 때 한 번이
// 아니라 로그인 상태가 바뀔 때마다 홈으로 돌려보낸다.
watch(
  isLoggedIn,
  (ok) => {
    if (!ok) router.replace(ROUTE_PATHS.HOME);
  },
  { immediate: true }
);

interface HistoryRow {
  year_month: string;
  // 아직 정해지지 않은 값은 null 로 둔다. `?? 0` 으로 채우면 확정된 핸디 0 과
  // 구분되지 않아 미래 달이 "차월 핸디 0" 으로 보인다.
  course_name: string | null;
  std_hc: number | null;
  app_hc: number | null;
  next_hc: number | null;
  next_hc_mismatch: boolean;
  has_meeting: boolean;
  has_result: boolean;
  attended: boolean;
  score: number | null;
  net_score: number | null;
  result_group: string | null;
  result_rank: ResultRank;
}

// 아래 연도 watch(immediate)가 쓰므로 그보다 먼저 둔다.
// 회원은 유휴 3시간까지 화면을 열어 둘 수 있어 월말 자정을 넘길 수 있다. 1분마다, 그리고
// 화면이 다시 보일 때 달을 다시 읽어 "현재 당월 핸디"·예정/불참 구분이 지난달에 머물지 않게 한다.
function currentYM(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const nowYM = ref(currentYM());
function refreshNowYM(): void {
  const ym = currentYM();
  if (ym !== nowYM.value) nowYM.value = ym;
}
useIntervalFn(refreshNowYM, 60_000);
useEventListener(document, 'visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshNowYM();
});

// 고를 수 있는 연도. 모임이 있었던 해와 본인 핸디 기록이 있는 해 (없으면 올해).
const availableYears = computed(() => {
  const memberId = currentMember.value?.id;
  const years = new Set([
    ...MEETINGS.map((m) => m.year_month.slice(0, 4)),
    ...MONTHLY_HANDICAPS.filter((h) => h.member_id === memberId).map((h) => h.year_month.slice(0, 4)),
  ]);
  if (years.size === 0) years.add(nowYM.value.slice(0, 4));
  return [...years].sort().reverse();
});
const yearOptions = computed(() => availableYears.value.map((y) => ({ value: y, label: `${y}년` })));

// 표에 담을 연도. 기본은 연간 랭킹과 같은 getDefaultRankingYear (올해 이하에서
// 스코어가 있는 가장 최근 해). 새해 첫날처럼 1월 이월 핸디·일정만 있는 해는
// 치른 경기가 없어 기본으로 열지 않는다 (고르면 볼 수는 있다). 두 화면이 같은
// 해를 열어야 "랭킹 보기"로 넘어가도 같은 해 순위가 보인다.
// 그 해가 목록에 없으면(본인 기록만 있는 해 등) 올해 이하 최신 해로 물러선다.
// 이 값 하나가 표의 12줄과 위쪽 통계 카드의 범위를 함께 정한다.
const historyYear = ref('');
// 사용자가 고르기 전까지는 모임·결과가 늦게 도착해도 기본 연도를 다시 맞춘다.
const userPickedYear = ref(false);
function defaultHistoryYear(years: string[]): string {
  const ranking = getDefaultRankingYear();
  if (years.includes(ranking)) return ranking;
  return years.find((y) => y <= nowYM.value.slice(0, 4)) ?? years[years.length - 1];
}
// 주소의 ?year=YYYY. 고른 연도를 주소에 남겨 "랭킹 보기" 뒤 뒤로 가기·새로고침에도
// 같은 해가 열린다. 연간 랭킹과 같은 규칙으로, 고를 수 있는 연도 목록에 있을 때만 쓴다.
// 목록에 없는 값은 주소에서도 지운다 (주소와 화면 연도가 어긋나지 않게).
const queryYear = computed<string | null>(() => {
  const raw = route.query.year;
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === 'string' && /^\d{4}$/.test(v) ? v : null;
});
watch(
  () => [availableYears.value, MEETING_RESULTS.length, queryYear.value, dataInitialized.value] as const,
  ([years, , q, loaded]) => {
    if (years.length === 0) return;
    if (q && years.includes(q)) {
      historyYear.value = q;
      return;
    }
    // 모임 목록을 다 받은 뒤에만 지운다. 받기 전 목록은 올해 하나뿐이라 맞는 해도 없어 보인다.
    if (loaded && route.query.year !== undefined) {
      const rest = { ...route.query };
      delete rest.year;
      void router.replace({ query: rest });
    }
    if (!userPickedYear.value || !years.includes(historyYear.value)) {
      historyYear.value = defaultHistoryYear(years);
    }
  },
  { immediate: true }
);
function pickYear(y: string): void {
  userPickedYear.value = true;
  historyYear.value = y;
  void router.replace({ query: { ...route.query, year: y } });
}

// ── 지난 해 기록 ────────────────────────────────────────────────────────────
// 화면이 처음 받는 기록(MEETING_RESULTS·MONTHLY_HANDICAPS)은 최근 2년뿐이다.
// 그보다 앞선 해를 고르면 본인 전 기간 성적·핸디를 따로 받아 표를 채운다.
// 이 경로가 없을 때는 2023년을 골라도 모임·골프장만 보이고 기록이 모두 비었다.
const isArchiveYear = computed(() => !!historyYear.value && historyYear.value < recordsFromYear());
watch(
  [isArchiveYear, () => currentMember.value?.id],
  ([archive, id]) => {
    if (!archive || !id) return;
    void loadMemberScores(id);
    void loadMemberHandicaps(id);
  },
  { immediate: true }
);
const archiveLoading = computed(() => {
  const id = currentMember.value?.id;
  return isArchiveYear.value && !!id && (!hasMemberScores(id) || !hasMemberHandicaps(id)) &&
    !scoresError.value && !handicapError.value;
});
const archiveError = computed(() => (isArchiveYear.value ? scoresError.value ?? handicapError.value : null));
function retryArchive(): void {
  const id = currentMember.value?.id;
  if (!id) return;
  void loadMemberScores(id, true);
  void loadMemberHandicaps(id, true);
}

// ── 줄 상세 (디스클로저) ─────────────────────────────────────────────────────
// 좁은 화면에서는 기준·당월·차월 핸디 열이 숨는다. 월을 누르면 그달 기록을
// 숨은 것까지 모아 보여 준다. 경기도 핸디도 없던 달은 보여 줄 것이 없어 열지 않는다.
// sm 부터는 열이 전부 보여 창을 열어도 표와 같은 내용이라 아예 열지 않는다.
const compact = useCompactTable('sm');
const detailRow = ref<HistoryRow | null>(null);
const detailOpen = ref(false);

function openDetail(row: HistoryRow): void {
  detailRow.value = row;
  detailOpen.value = true;
}

// 창을 열어 둔 채 화면을 넓히면 뒤의 표에 같은 값이 드러난다 — 그때는 닫는다.
watch(compact, (isCompact) => {
  if (!isCompact) detailOpen.value = false;
});

const history = computed<HistoryRow[]>(() => {
  if (!currentMember.value) return [];
  const memberId = currentMember.value.id;
  const year = historyYear.value;
  const archive = isArchiveYear.value;
  const archiveScores = archive ? getMemberScores(memberId) : [];
  const archiveHcs = archive ? getMemberHandicaps(memberId) : [];

  // 1월부터 12월까지를 항상 한 해치 그대로 놓는다. 기록이 있는 달만 뽑으면
  // 줄이 건너뛰어 몇 월이 빠졌는지 세어 봐야 알 수 있고, 남은 일정이
  // 몇 달인지도 표에서 사라진다. 미팅도 핸디도 없는 달은 빈 줄로 남는다.
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
    .map((ym) => {
      const meeting  = MEETINGS.find((m) => m.year_month === ym);
      const result   = archive
        ? (() => {
            const s = archiveScores.find((r) => r.year_month === ym);
            return s ? { attended: s.attended, score: s.gross_over, result_group: s.result_group, result_rank: s.result_rank } : undefined;
          })()
        : meeting ? MEETING_RESULTS.find((r) => r.meeting_id === meeting.id && r.member_id === memberId) : undefined;
      const handicap = archive
        ? (() => {
            const h = archiveHcs.find((x) => x.year_month === ym);
            return h ? { std_hc: h.std_hc, app_hc: h.app_hc, next_hc: h.next_hc, next_hc_mismatch: false } : null;
          })()
        : resolveHandicap(memberId, ym);
      const course   = meeting ? GOLF_COURSES.find((c) => c.id === meeting.golf_course_id) : undefined;

      const attended    = result?.attended ?? false;
      const score       = result?.score ?? null;
      // 적용 핸디가 아직 없는 달(직전 달 차월핸디 미확정)은 Net 을 비워 둔다.
      // 빼기로 넘기면 null 이 0 이 되어 Net 이 스코어와 같아진다.
      const net_score   = attended && score !== null && handicap?.app_hc != null ? score - handicap.app_hc : null;
      const result_rank = result?.result_rank ?? null;

      return {
        year_month:   ym,
        course_name:  course?.name ?? null,
        std_hc:       handicap?.std_hc ?? null,
        app_hc:       handicap?.app_hc ?? null,
        next_hc:      handicap?.next_hc ?? null,
        next_hc_mismatch: handicap?.next_hc_mismatch ?? false,
        has_meeting:  !!meeting,
        has_result:   !!result,
        attended,
        score,
        net_score,
        result_group: result?.result_group ?? null,
        result_rank,
      };
    });
});

// 상세 창을 열 수 있는 달: 경기가 있었거나 핸디 값이 하나라도 있는 달.
// 모바일은 핸디 열이 숨으므로, 경기 없이 핸디만 확정된 달도 창으로 볼 수 있어야 한다.
function hasDetail(row: HistoryRow): boolean {
  return row.course_name !== null || row.std_hc !== null || row.app_hc !== null || row.next_hc !== null;
}

// 빈 줄로 채운 12개월은 항상 있으므로, 행 수로는 기록 유무를 알 수 없다.
const hasRecord = computed(() =>
  history.value.some((r) => r.course_name !== null || r.std_hc !== null)
);

// 그해 서버 집계(yearly_ranking)의 내 줄. 순위와 같은 값으로 평균을 보이려고 쓴다.
const myServerRow = computed(() => {
  const year = historyYear.value;
  const memberId = currentMember.value?.id;
  if (!year || memberId == null || !isRankingBasisAvailable(year) || !hasYearlySummary(year)) return null;
  return getYearlySummary(year).find((r) => String(r.member_id) === String(memberId)) ?? null;
});

const derived = computed(() => {
  let attendedCount = 0, winnerCount = 0, medalistCount = 0, hostCount = 0;
  let netSum = 0, netCount = 0, scoreSum = 0, scoreCount = 0;

  for (const r of history.value) {
    if (r.result_rank === 'Winner')        winnerCount++;
    else if (r.result_rank === 'Medalist') medalistCount++;
    else if (r.result_rank === 'Host')     hostCount++;
    if (!r.attended) continue;
    attendedCount++;
    // 평균은 연간 랭킹(서버 집계)과 같이 스코어가 0 보다 큰 라운드만 센다.
    if (r.score === null || r.score <= 0) continue;
    scoreSum += r.score; scoreCount++;
    if (r.net_score !== null) { netSum += r.net_score; netCount++; }
  }

  // 평균은 서버 집계(순위 계산에 쓴 값)를 쓴다. 화면에서 따로 계산하면
  // "이 평균인데 왜 이 순위냐"가 생길 수 있다. 표의 월별 기록으로 계산하는 것은
  // 서버 집계가 없는 조회 창 밖의 해뿐이다.
  // 조회 창 안의 해는 서버 집계가 실패해도 로컬 평균으로 바꾸지 않는다. 기준(스코어 있는
  // 참석 라운드, Net 은 당월 핸디도 있는 라운드)은 같아도 출처가 둘이 되면 복구 뒤 카드 숫자가
  // 바뀔 수 있고, 순위 근거와 다른 숫자가 잠시라도 보이게 된다.
  // 그때는 `-` 와 "불러오기 실패"를 두고 다시 시도는 위 순위 줄이 맡는다 (avgError).
  // 서버 집계를 받을 해인데 아직 도착 전(다시 받는 중 포함)이면 숫자를 비워 둔다.
  const year = historyYear.value;
  const serverYear = !!year && isRankingBasisAvailable(year);
  const summaryFailed =
    serverYear && !hasYearlySummary(year) && !!getYearlySummaryError(year) && !isYearlySummaryLoading(year);
  // 치른 경기 0회인 해(새해 첫 경기 전)는 평균 자체가 없다. 순위 줄이 "아직 치른 경기 없음"을
  // 보이며 다시 시도 버튼을 두지 않으므로, 평균 카드도 실패 대신 `-` 로 맞춘다 (두 카드 상태 모순 방지).
  const noGamesYear = serverYear && countPlayedMeetings(year, MEETINGS, rankingResultsFor(year)) === 0;
  const avgError = summaryFailed && !noGamesYear;
  // 지난 해(조회 창 밖)는 본인 기록이 도착하기 전이면 같은 이유로 비워 둔다.
  // 지난 해 순위 근거(참석 기준 계산용 경기 기록)를 받는 중이면 서버 집계로 넘어갈 해이므로 비워 둔다.
  const avgPending = serverYear && !hasYearlySummary(year) && !summaryFailed || archiveLoading.value || isRankingBasisPending(year);
  const server = myServerRow.value;
  const serverNet = server && Number.isFinite(server.avg_net_score) ? server.avg_net_score : null;
  const serverScore = server && Number.isFinite(server.avg_score) ? server.avg_score : null;
  const localNet = netCount > 0 ? netSum / netCount : null;
  const localScore = scoreCount > 0 ? scoreSum / scoreCount : null;
  const avgScore = serverYear ? serverScore : localScore;

  return {
    attendedCount, winnerCount, medalistCount, hostCount, avgPending, avgError,
    avgNet: serverYear ? serverNet : localNet,
    scoreAvg: avgScore !== null ? avgScore.toFixed(1) : '-',
  };
});

// ── 그해 순위·현재 핸디 요약 ─────────────────────────────────────────────────
// 연간 랭킹과 같은 규칙 : 그해 치른 경기의 50% 이상 참석자 중 평균 스코어 → 평균 Net
// 낮은 순, 같으면 공동 순위. 랭킹 화면의 기본 기준(평균 스코어)과 같은 순위를 보인다.
// 조회 창 밖의 해는 그해 경기별 참석·스코어를 따로 받아(loadRankingBasis) 같은 규칙으로 센다.
// 근거가 도착하면 순위 근거가 생기므로 그때 서버 집계를 부른다 (21차, 랭킹 화면과 같은 경로).
watch(historyYear, (year) => void loadRankingBasis(year), { immediate: true });
watch(
  [historyYear, yearlyRankingVersion, () => isRankingBasisAvailable(historyYear.value)],
  ([year]) => {
    if (year && isRankingBasisAvailable(year)) void loadYearlySummary(year);
  },
  { immediate: true }
);

// 순위 규칙은 lib/ranking.ts 하나 (연간 랭킹 화면과 같은 함수).
const rankBasisLabel = RANK_BASIS_LABEL[DEFAULT_RANK_BASIS];

type RankSummary =
  | { kind: 'unavailable' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'noGames' }
  | { kind: 'none'; attended: number; min: number }
  | { kind: 'ranked'; rank: number; tied: boolean; total: number; attended: number; min: number };

const myRank = computed<RankSummary>(() => {
  const year = historyYear.value;
  const memberId = currentMember.value?.id;
  if (!year || memberId == null) return { kind: 'unavailable' };
  // 지난 해 : 참석 기준 계산용 경기 기록을 받는 중이면 불러오는 중, 실패면 오류와 다시 시도.
  if (isRankingBasisPending(year)) return { kind: 'loading' };
  const basisError = getRankingBasisError(year);
  if (!isRankingBasisAvailable(year)) {
    return basisError && !isRankingBasisLoading(year) ? { kind: 'error', message: errorCause(basisError) } : { kind: 'loading' };
  }
  // 치른 경기가 0회인 해(새해 첫 경기 전)는 기준도 0회가 되어 뜻이 없다. 순위를 막는다.
  const played = countPlayedMeetings(year, MEETINGS, rankingResultsFor(year));
  if (played === 0) return { kind: 'noGames' };
  if (!hasYearlySummary(year)) {
    // 실패하면 "불러오는 중"에 멈추지 않고 오류와 다시 시도를 보인다.
    const error = getYearlySummaryError(year);
    if (error && !isYearlySummaryLoading(year)) {
      return { kind: 'error', message: errorCause(error) };
    }
    return { kind: 'loading' };
  }
  const min = minRoundsFor(played);
  const rows = getYearlySummary(year);
  const me = rows.find((r) => String(r.member_id) === String(memberId));
  if (!me || me.attended_count < min) return { kind: 'none', attended: me?.attended_count ?? 0, min };
  const { ranks, tied, ordered } = assignRanks(rows, min, DEFAULT_RANK_BASIS);
  return {
    kind: 'ranked',
    rank: ranks.get(String(me.member_id)) ?? ordered.length,
    tied: tied.has(String(me.member_id)),
    total: ordered.length,
    attended: me.attended_count,
    min,
  };
});

const rankRefreshFailed = computed(() => {
  const year = historyYear.value;
  return (
    (myRank.value.kind === 'ranked' || myRank.value.kind === 'none') &&
    !!year &&
    !!getYearlySummaryError(year) &&
    !isYearlySummaryLoading(year)
  );
});

// 다시 시도를 누르면 순위가 "불러오는 중"으로 바뀌며 버튼이 사라져 키보드 초점이 body 로
// 떨어졌다. 다시 받는 동안에는 오류 묶음과 버튼을 남기고(aria-disabled) 문장만 바꾼다.
// 재실패면 같은 버튼이 남아 초점도 그대로, 성공하면 버튼에 초점이 있었을 때만 순위 줄로 옮긴다.
const rankRetrying = ref(false);
const rankBoxEl = ref<HTMLElement | null>(null);
function retryRank(): void {
  const year = historyYear.value;
  if (!year || rankRetrying.value) return;
  rankRetrying.value = true;
  // 지난 해 근거 받기가 실패한 경우는 근거부터 다시 받는다. 도착하면 위 watch 가 서버 집계를 부른다.
  if (getRankingBasisError(year)) void loadRankingBasis(year, true);
  else void loadYearlySummary(year, true);
}
watch(historyYear, () => { rankRetrying.value = false; });
watch(
  () => isYearlySummaryLoading(historyYear.value) || isRankingBasisLoading(historyYear.value),
  (loading) => {
    if (loading || !rankRetrying.value) return;
    rankRetrying.value = false;
    const hadFocus = document.activeElement?.id === 'rank-retry';
    if (hadFocus && myRank.value.kind !== 'error') void nextTick(() => rankBoxEl.value?.focus());
  }
);
// 다시 받는 동안에도 오류 묶음을 그린다 (버튼·초점 유지).
const showRankError = computed(
  () => myRank.value.kind === 'error' || (rankRetrying.value && myRank.value.kind === 'loading')
);

// 지난 해 기록이 도착 전이거나 실패하면 빈 배열로 센 "0회"가 실제 기록처럼 보인다.
// 그동안 수상 횟수 카드는 숫자 대신 골격(받는 중)이나 `-`(실패)를 둔다.
const awardCards = computed(() => [
  { label: 'Winner', count: derived.value.winnerCount, cls: RANK_STYLE.Winner.text },
  { label: 'Medalist', count: derived.value.medalistCount, cls: RANK_STYLE.Medalist.text },
  { label: 'Host', count: derived.value.hostCount, cls: RANK_STYLE.Host.text },
]);

// 순위 "불러오는 중" 문장은 늘 있는 상태 영역에서 바꾼다. 영역이 문장과 함께
// 생기면 낭독기가 첫 안내를 놓칠 수 있다. 다시 받는 중은 오류 묶음 안 영역이 맡는다.
// 평균 카드 실패 문구. 다시 시도 버튼은 위 순위 줄에 있으므로 그 자리를 알린다.
const avgErrorText = computed(() => (showRankError.value ? '불러오기 실패 · 위 순위 줄에서 다시 시도' : '불러오기 실패'));

const rankLoadingShown = computed(() => myRank.value.kind === 'loading' && !showRankError.value);

// 받아 둔 순위·평균을 다시 받는 중(기록 저장 뒤 재조회·다시 시도). 값은 그대로 두되
// (깜빡임 없이) 연간 랭킹 화면처럼 카드에 aria-busy 와 제목 옆 작은 표시를 둔다.
// 표시가 없으면 관리자가 스코어를 고친 직후 옛 순위를 최신으로 오인할 수 있다.
const summaryRefreshing = computed(() => {
  const year = historyYear.value;
  return !!year && isRankingBasisAvailable(year) && hasYearlySummary(year) && isYearlySummaryLoading(year);
});

// 지금 달의 당월 핸디. 고른 연도와 무관하게 오늘 기준이라 그해 요약 밖 카드에 둔다.
const currentResolved = computed(() => {
  const memberId = currentMember.value?.id;
  if (memberId == null) return null;
  return resolveHandicap(String(memberId), nowYM.value);
});
const currentHandicap = computed(() => currentResolved.value?.app_hc ?? null);
// 375px 는 표의 기준핸디 열이 숨어 월 상세 창을 열어야 보였다. 지금 달에 적용되는 기준핸디를
// 당월 핸디 옆에 보조 숫자로 둔다. 이름은 '27년 기준핸디' 약식.
const currentStdHc = computed(() => currentResolved.value?.std_hc ?? null);
const currentStdLabel = computed(() => `${nowYM.value.slice(2, 4)}년 기준핸디`);

// 그해 순위가 몇 월 경기까지 반영됐는지 (연간 랭킹 제목 아래 문구와 같은 규칙).
// "치렀다"의 판정은 countPlayedMeetings 를 경기 하나씩 넣어 그대로 쓴다.
const lastPlayedMonth = computed<number | null>(() =>
  lastPlayedMonthOf(historyYear.value, MEETINGS, rankingResultsFor(historyYear.value))
);
const nowMonthLabel = computed(() => `${nowYM.value.slice(0, 4)}년 ${parseInt(nowYM.value.slice(5), 10)}월`);

function formatMonth(ym: string): string {
  return `${parseInt(ym.slice(5), 10)}월`;
}

// 아직 오지 않은 달은 `미정`(앞으로 정해짐), 지난 달은 `-`(기록 없음).
function formatCourse(row: HistoryRow): string {
  return row.year_month >= nowYM.value ? formatPending(row.course_name) : formatValue(row.course_name);
}

// 스코어 칸이 빈 이유를 구분한다. 일정 없음 `-`, 아직 안 온 달 `예정`, 결과에 불참으로 적힌 지난 달 `불참`.
// 이번 달은 모임이 끝났는지 알 수 없고, 결과 행이 없으면 입력 누락·가입 전일 수 있어 불참으로 단정하지 않고 `-` 로 둔다.
function scoreEmptyLabel(row: HistoryRow): string {
  if (!row.has_meeting || row.attended) return '-';
  if (row.year_month > nowYM.value) return '예정';
  if (row.year_month < nowYM.value && row.has_result) return '불참';
  return '-';
}

// 스코어는 있는데 당월 핸디가 없어(직전 달 차월 핸디 미확정) Net 을 비운 달.
// 표·상세 창 모두 `-` 대신 같은 짧은 사유를 보인다.
const NET_NO_HC = '핸디 미정';
function netPendingHc(row: HistoryRow): boolean {
  return row.attended && row.score !== null && row.net_score === null && row.app_hc === null;
}

// 관리자용 차월 핸디 저장값 불일치 문구. 넓은 표 칸과 좁은 화면 상세 창이 같은 말을 한다.
const NEXT_HC_MISMATCH = '저장값 불일치(관리자 확인 필요)';

// 상세 창의 참석 칸. 표의 스코어 칸과 같은 기준으로 읽는다.
function attendLabel(row: HistoryRow): string {
  if (row.attended) return '참석';
  const label = scoreEmptyLabel(row);
  if (label !== '-') return label;
  return row.has_meeting ? '기록 없음' : '일정 없음';
}

// ── 엑셀(CSV) 다운로드 ────────────────────────────────────────────────────────
// 화면의 표와 같은 행·같은 순서로 내보낸다. 평균 행은 파일에 넣지 않는다.
// 엑셀에서 정렬·필터를 걸면 합계 행이 섞여 들어가 계산을 망친다.
const { exportMyRecords } = useRecordExport();

// 지난 해 기록을 받는 중·실패·기록 없음이면 12개월 빈 줄 파일이 내려간다. 연간 랭킹과
// 같이 버튼을 막고 이유를 낭독용으로 잇는다 (본문 표 상자가 같은 사실을 이미 보인다).
const csvBlockedReason = computed(() => {
  if (archiveLoading.value) return '지난 해 기록 받는 중 · 받은 뒤 CSV 가능';
  if (archiveError.value) return '지난 해 기록 불러오기 실패 · CSV 불가';
  if (!hasRecord.value) return '내려받을 기록 없음 · CSV 불가';
  return '';
});

function handleExport(): void {
  if (!currentMember.value || csvBlockedReason.value) return;
  exportMyRecords(
    currentMember.value.name,
    historyYear.value,
    history.value.map((r) => ({
      year_month: r.year_month,
      course_name: r.course_name,
      std_hc: r.std_hc,
      app_hc: r.app_hc,
      next_hc: r.next_hc,
      attended: r.attended,
      score: r.score,
      net_score: r.net_score,
      result_group: r.result_group,
      result_rank: r.result_rank,
    }))
  );
}
</script>

<template>
  <div class="w-full bg-background">
    <div class="container mx-auto px-4 py-2 max-w-5xl space-y-3">
      <template v-if="currentMember">
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <h1 class="text-lg font-bold text-foreground mr-auto">
            나의 기록 <span class="text-muted-foreground font-medium text-sm">· {{ currentMember.name }} 님</span>
          </h1>
          <!-- 고를 연도가 하나뿐이면 드롭다운을 띄우지 않는다 (연간 랭킹과 같다).
               그 연도는 표의 첫 열 제목에 이미 나온다. -->
          <template v-if="yearOptions.length > 1">
            <label for="profile-year" class="sr-only">연도 선택</label>
            <Select
              id="profile-year"
              :model-value="historyYear"
              @update:model-value="(v: string) => pickYear(v)"
              :options="yearOptions"
              placeholder=""
              size="xs"
              class="w-28 sm:w-24 shrink-0"
            />
          </template>
          <!-- 좁은 화면에서는 글자가 숨겨져 아이콘만 남으므로 이름을 따로 준다.
               막혀도 disabled 로 두지 않는다 (Tab 에서 빠져 막힌 이유를 못 듣는다).
               아래 다시 시도 버튼처럼 aria-disabled 로 알리고 누름은 handleExport 첫 줄에서 막는다. -->
          <Button
            variant="outline"
            size="xs"
            class="shrink-0 gap-1 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-background aria-disabled:hover:text-foreground"
            :title="`나의 ${historyYear}년 기록 CSV 다운로드(엑셀용)${csvBlockedReason ? ` · ${csvBlockedReason}` : ''}`"
            :aria-label="`나의 ${historyYear}년 기록 CSV 다운로드(엑셀용)`"
            :aria-describedby="csvBlockedReason ? 'profile-csv-reason' : undefined"
            :aria-disabled="csvBlockedReason ? 'true' : undefined"
            @click="handleExport"
          >
            <Download class="w-3.5 h-3.5" aria-hidden="true" />
            <span class="hidden sm:inline">CSV</span>
          </Button>
          <span v-if="csvBlockedReason" id="profile-csv-reason" class="sr-only">{{ csvBlockedReason }}</span>
        </div>

        <!-- 현재 핸디 : 오늘 기준 값이라 고른 연도의 요약과 따로 둔다. 요약 안에 섞이면
             "2026년 요약" 아래 "2027년 1월 핸디"가 그해 성적처럼 읽힌다. -->
        <section aria-labelledby="profile-now-title">
          <Card>
            <CardContent class="flex items-center justify-between gap-3 py-2.5 px-3 sm:px-4">
              <div class="min-w-0">
                <h2 id="profile-now-title" class="m-0 text-sm font-bold">현재 당월 핸디</h2>
                <p class="m-0 text-[13px] text-muted-foreground">{{ nowMonthLabel }} 기준 · 연도 선택과 무관</p>
                <p v-if="currentHandicap === null" class="m-0 text-[13px] text-muted-foreground">미정 사유: 전월 결과 저장 후 확정</p>
              </div>
              <div class="shrink-0 text-right">
                <p class="m-0 text-xl font-bold font-mono">
                  <template v-if="currentHandicap !== null">{{ currentHandicap }}</template>
                  <span v-else class="text-base font-sans text-muted-foreground">미정</span>
                </p>
                <p v-if="currentStdHc !== null" class="m-0 whitespace-nowrap text-[13px] text-muted-foreground">
                  {{ currentStdLabel }} <span class="font-mono font-semibold text-foreground">{{ currentStdHc }}</span>
                </p>
                <!-- 기준핸디 산정 근거(핸디 정책)로 바로 간다. 메뉴 위치를 기억하지 않아도 된다.
                     접근 이름은 보이는 글자 '산정 근거'를 그대로 포함한다 (WCAG 2.5.3). -->
                <RouterLink
                  :to="ROUTE_PATHS.HANDICAP_POLICY"
                  aria-label="기준핸디 산정 근거: 핸디 정책"
                  class="-mr-2 inline-flex min-h-11 sm:min-h-9 sm:pointer-coarse:min-h-11 items-center gap-0.5 rounded-md px-2 text-[13px] font-medium text-primary-strong hover:bg-accent hover:text-accent-foreground"
                >
                  산정 근거<ChevronRight class="w-4 h-4" aria-hidden="true" />
                </RouterLink>
              </div>
            </CardContent>
          </Card>
        </section>

        <!-- 그해 요약 : 순위 한 줄 → 성적 카드. 고른 해의 값만 담는다. -->
        <section aria-labelledby="profile-summary-title" class="space-y-2">
          <!-- 다시 받는 동안 값은 그대로 두고 제목 옆 회전 표시(연간 랭킹 제목 옆과 같은 모양).
               낭독은 카드의 aria-busy 가 맡아 여기는 숨긴다. 움직임 줄이기에서는 멈춘 아이콘 + 글자. -->
          <div class="flex items-center gap-1.5">
            <h2 id="profile-summary-title" class="text-sm font-bold m-0">{{ historyYear }}년 요약</h2>
            <span
              v-if="summaryRefreshing"
              class="inline-flex items-center gap-1 text-[13px] text-muted-foreground"
              aria-hidden="true"
            >
              <RefreshCw class="size-3.5 animate-spin motion-reduce:animate-none" />
              불러오는 중
            </span>
          </div>

          <!-- 내 순위 한 줄 : "N위 / M명 · 참석 n회(기준 k회)". 순위 기준을 함께 적어
               연간 랭킹 화면의 기본 기준과 같은 순위임을 밝힌다. -->
          <Card>
            <CardContent class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 px-3 sm:px-4">
              <!-- 다시 받기에 성공하면 초점이 여기로 온다 (사라진 다시 시도 버튼 대신). -->
              <!-- Card 는 class 만 받아 aria-busy 는 값이 든 묶음에 단다. -->
              <div ref="rankBoxEl" tabindex="-1" class="min-w-0 flex-1" :aria-busy="summaryRefreshing ? 'true' : undefined">
                <p class="m-0 text-sm text-muted-foreground">
                  연간 순위 <span class="text-[13px]">· {{ rankBasisLabel }} 기준<template v-if="(myRank.kind === 'ranked' || myRank.kind === 'none') && lastPlayedMonth"> · {{ lastPlayedMonth }}월 경기까지 반영</template></span>
                </p>
                <p v-if="myRank.kind === 'ranked'" class="m-0 text-base text-foreground">
                  <strong class="text-xl font-bold"><span v-if="myRank.tied" class="text-base font-semibold">공동 </span><span class="font-mono">{{ myRank.rank }}</span>위</strong>
                  <span class="text-muted-foreground"> / {{ myRank.total }}명</span>
                  <span class="text-muted-foreground"> · </span>
                  <span class="text-sm">참석 <span class="font-mono font-semibold">{{ myRank.attended }}</span>회(기준 {{ myRank.min }}회)</span>
                </p>
                <template v-else-if="myRank.kind === 'none'">
                  <p class="m-0 text-base text-foreground">
                    <strong class="font-semibold">순위 제외</strong><span class="text-sm text-muted-foreground">(참석 기준 미달)</span>
                    <span class="text-muted-foreground"> · </span>
                    <span class="text-sm">참석 <span class="font-mono font-semibold">{{ myRank.attended }}</span>회(기준 {{ myRank.min }}회)</span>
                  </p>
                  <!-- 판정만 두지 않고 다음 행동(남은 참석 횟수)을 잇는다. 기준은 치른 경기 수에 따라 오른다.
                       'none' 분기 안에 묶어야 v-else-if 사슬이 끊기지 않는다(순위 받은 회원에게 아래 분기가 함께 뜨던 문제). -->
                  <p class="m-0 text-[13px] text-muted-foreground">
                    현재 기준까지 참석 <span class="font-mono font-semibold text-foreground">{{ Math.max(0, myRank.min - myRank.attended) }}</span>회 부족 · 치른 경기 늘면 기준도 상승
                  </p>
                </template>
                <template v-else-if="myRank.kind === 'noGames'">
                  <p class="m-0 text-base text-foreground"><strong class="font-semibold">아직 치른 경기 없음</strong></p>
                  <p class="m-0 text-[13px] text-muted-foreground">첫 경기 스코어 저장 후 순위 표시</p>
                </template>
                <!-- 제목은 무엇이 실패했는지만, 보조 줄은 원인과 할 일만 말한다 (errorCause).
                     상태 영역은 묶음과 함께 먼저 있어야 다시 받는 중 문장을 읽는다. -->
                <div v-else-if="showRankError" class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <div class="min-w-0">
                    <p role="status" :class="rankRetrying ? 'm-0 text-sm text-muted-foreground' : 'sr-only'">{{ rankRetrying ? '순위 다시 불러오는 중' : '' }}</p>
                    <div role="alert">
                      <template v-if="!rankRetrying && myRank.kind === 'error'">
                        <p class="m-0 text-sm text-destructive">순위 불러오기 실패</p>
                        <p v-if="myRank.message" class="m-0 text-[13px] text-muted-foreground wrap-break-word">{{ myRank.message }}</p>
                      </template>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    class="gap-1.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                    id="rank-retry"
                    :aria-disabled="rankRetrying || undefined"
                    @click="retryRank"
                  >
                    <RefreshCw class="w-4 h-4" aria-hidden="true" />
                    다시 시도
                  </Button>
                </div>
                <!-- 불러오는 중은 이 묶음 아래 상시 상태 영역이 맡는다. -->
                <template v-else-if="myRank.kind !== 'loading'">
                  <!-- 지난 해 기록이 도착 전·실패면 참석 횟수를 0회로 단정하지 않는다.
                       다시 시도는 아래 표 상자에 있다. -->
                  <p class="m-0 text-base text-foreground">
                    <strong class="font-semibold">순위 미산정</strong>
                    <span class="text-muted-foreground"> · </span>
                    <span v-if="archiveLoading" class="text-sm text-muted-foreground">참석 횟수 받는 중</span>
                    <span v-else-if="archiveError" class="text-sm text-muted-foreground">참석 횟수 불러오기 실패 · 아래 표에서 다시 시도</span>
                    <span v-else class="text-sm">참석 <span class="font-mono font-semibold">{{ derived.attendedCount }}</span>회</span>
                  </p>
                  <p class="m-0 text-[13px] text-muted-foreground">순위 계산용 경기 기록 없음</p>
                </template>
                <p role="status" :class="rankLoadingShown ? 'm-0 text-sm text-muted-foreground' : 'sr-only'">{{ rankLoadingShown ? '순위 불러오는 중' : '' }}</p>
                <!-- 받아 둔 순위가 있는데 다시 받기가 실패 : 순위는 남기고 최신이 아님을 알린다. -->
                <p role="alert" aria-atomic="true" :class="rankRefreshFailed ? 'm-0 text-[13px] text-destructive' : 'sr-only'">
                  <template v-if="rankRefreshFailed">최신 순위 불러오기 실패 · 직전 기록 기준</template>
                </p>
              </div>
              <!-- 오류 묶음의 다시 시도와 동시에 있을 수 없어 같은 id 로 초점 복귀 규칙을 함께 쓴다. -->
              <Button
                v-if="rankRefreshFailed || (rankRetrying && (myRank.kind === 'ranked' || myRank.kind === 'none'))"
                id="rank-retry"
                variant="outline"
                size="sm"
                class="gap-1.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                :aria-disabled="rankRetrying || undefined"
                @click="retryRank"
              >
                <RefreshCw class="w-4 h-4" aria-hidden="true" />
                다시 시도
              </Button>
              <RouterLink
                v-if="myRank.kind === 'ranked' || myRank.kind === 'none'"
                :to="{ path: ROUTE_PATHS.RANKING, query: { year: historyYear } }"
                :aria-label="`${historyYear}년 연간 랭킹 보기`"
                class="-mr-1 inline-flex min-h-11 sm:min-h-9 sm:pointer-coarse:min-h-11 items-center gap-0.5 rounded-md px-2 text-sm font-medium text-primary-strong hover:bg-accent hover:text-accent-foreground"
              >
                랭킹 보기<ChevronRight class="w-4 h-4" aria-hidden="true" />
              </RouterLink>
            </CardContent>
          </Card>

          <!-- 성적 카드. 모바일 평균 2칸 + 수상 3칸(6열 격자에 3·2칸씩), sm 이상 한 줄 5칸.
               참석 횟수는 위 순위 줄에, 현재 핸디는 요약 밖 카드에 있다. -->
          <div class="grid grid-cols-6 sm:grid-cols-5 gap-2 sm:gap-4">
            <Card class="col-span-3 sm:col-span-1">
              <CardContent class="flex flex-col items-center justify-center h-full py-3 px-2 sm:px-4">
                <p class="text-sm text-muted-foreground mb-1">평균 스코어</p>
                <p class="text-xl font-bold font-mono" :aria-busy="summaryRefreshing ? 'true' : undefined">
                  <template v-if="derived.avgPending">
                    <span class="inline-block h-7 w-12 rounded bg-muted animate-pulse motion-reduce:animate-none align-middle" aria-hidden="true" />
                    <span class="sr-only">불러오는 중</span>
                  </template>
                  <span v-else-if="derived.scoreAvg !== '-'" class="text-avg-score">{{ derived.scoreAvg }}</span>
                  <span v-else class="text-muted-foreground text-base">-</span>
                </p>
                <p v-if="derived.avgError" class="m-0 text-[13px] text-muted-foreground">{{ avgErrorText }}</p>
                <!-- 스코어 정의. 옆 평균 Net 카드처럼 값 옆에서 뜻을 읽게 한다 (랭킹 규칙 목록과 같은 문장). -->
                <p v-else class="m-0 text-center text-[13px] text-muted-foreground break-keep">파 대비 오버 타수 · 낮을수록 좋음</p>
              </CardContent>
            </Card>
            <Card class="col-span-3 sm:col-span-1">
              <CardContent class="flex flex-col items-center justify-center h-full py-3 px-2 sm:px-4">
                <p class="text-sm text-muted-foreground mb-1">평균 Net</p>
                <p class="text-xl font-bold font-mono" :aria-busy="summaryRefreshing ? 'true' : undefined">
                  <template v-if="derived.avgPending">
                    <span class="inline-block h-7 w-14 rounded bg-muted animate-pulse motion-reduce:animate-none align-middle" aria-hidden="true" />
                    <span class="sr-only">불러오는 중</span>
                  </template>
                  <template v-else-if="derived.avgNet !== null">
                    <span :class="derived.avgNet >= 0 ? 'text-net-plus' : 'text-net-minus'">
                      {{ derived.avgNet >= 0 ? '+' : '' }}{{ derived.avgNet.toFixed(2) }}
                    </span>
                  </template>
                  <span v-else class="text-muted-foreground text-base">-</span>
                </p>
                <p v-if="derived.avgError" class="m-0 text-[13px] text-muted-foreground">{{ avgErrorText }}</p>
                <!-- Net 정의. 월간 표 범례에만 있던 뜻을 값 옆에서 바로 읽게 한다 (랭킹 규칙 목록과 같은 문장). -->
                <p v-else class="m-0 text-center text-[13px] text-muted-foreground break-keep">스코어 − 당월 핸디 · 낮을수록 좋음</p>
              </CardContent>
            </Card>
            <!-- 0회는 흐리게 : 실제 수상이 눈에 띄도록 -->
            <Card v-for="award in awardCards" :key="award.label" class="col-span-2 sm:col-span-1">
              <CardContent class="flex flex-col items-center justify-center h-full py-3 px-2 sm:px-4">
                <p class="text-sm text-muted-foreground mb-1">{{ award.label }}</p>
                <p v-if="archiveLoading" class="text-xl font-bold">
                  <span class="inline-block h-7 w-10 rounded bg-muted animate-pulse motion-reduce:animate-none align-middle" aria-hidden="true" />
                  <span class="sr-only">불러오는 중</span>
                </p>
                <p v-else-if="archiveError" class="text-xl font-bold"><span class="text-muted-foreground text-base">-</span></p>
                <!-- 0회는 '-'(작은 흐린 글자)로 둔다. Medalist 수상색이 흐린 잉크라 '0회'와 굵기만 달랐다. -->
                <p v-else-if="award.count" :class="cn('text-xl font-bold font-mono', award.cls)">{{ award.count }}<span class="font-sans">회</span></p>
                <p v-else class="text-xl"><span class="text-base text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></p>
              </CardContent>
            </Card>
          </div>
        </section>

        <!-- 월별 히스토리 테이블 -->
        <!-- 카드가 표의 최소 폭(w-min)을 따라가고, 남으면 min-w-full 로 가득 채운다.
             좁은 화면은 골프장·핸디 열이 숨어 4열만 남아 밀 것이 없다. 스크롤은 늘
             페이지가 해서 열 제목이 페이지 기준으로 붙고 탭 정지도 하나 줄어든다. -->
        <Card class="w-min min-w-full">
          <CardContent class="px-2 sm:px-6">
            <!-- 제목 이동(H 키)으로 표 구역에 닿게 한다. 화면에는 표 첫 열 머리의 연도 배지가 같은 말을 한다. -->
            <h2 class="sr-only">{{ historyYear }}년 월별 기록</h2>
            <AsyncState
              :loading="archiveLoading"
              :error="archiveError"
              label="지난 해 기록"
              @retry="retryArchive()"
              :empty="!hasRecord"
              empty-title="아직 기록 없음"
              empty-hint="모임 참석 후 스코어가 저장되면 여기에 누적"
            >
            <div class="pt-4">
              <!-- 스크롤은 페이지가 한다. 그래야 위쪽 요약 카드가
                   함께 밀려 올라가고, 열 제목만 화면 맨 위에 남는다. -->
              <Table
                :scroll="false"
                class="text-sm [&_thead_th]:bg-muted [&_thead_th]:text-foreground"
                caption="월별 참석·핸디·스코어 기록 · 스코어는 파 대비 오버 타수 · Net: 스코어 − 당월 핸디 · 낮을수록 좋음"
              >
                <TableHeader>
                  <TableRow>
                    <!-- 표가 옆으로 밀려도 몇 월 줄인지는 남는다 -->
                    <!-- 보이는 머리는 연도 배지지만 칸의 뜻은 '월'이다. 낭독기가 월 칸 머리를 "2026년"으로만 읽지 않게 붙인다. -->
                    <TableHead class="font-bold text-foreground whitespace-nowrap sticky left-0 z-30 bg-card">
                      <Badge variant="outline" class="border-border bg-muted text-foreground">{{ historyYear }}년</Badge><span class="sr-only"> 월</span>
                    </TableHead>
                    <TableHead class="font-bold text-foreground whitespace-nowrap hidden sm:table-cell">골프장</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden sm:table-cell">기준핸디</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden sm:table-cell">당월 핸디</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden sm:table-cell">차월 핸디</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap">스코어</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap">Net</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap">결과</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow
                    v-for="row in history"
                    :key="row.year_month"
                    class="group hover:bg-muted/50 transition-colors"
                  >
                    <!-- 고정 열은 불투명 bg-card 라 tr 의 hover 틴트가 가려진다.
                         MonthlyTable 과 같이 isolate + ::before 로 다시 얹는다. -->
                    <TableCell
                      row-header
                      class="font-medium whitespace-nowrap pl-3 sm:pl-7 sticky left-0 z-10 bg-card isolate before:absolute before:inset-0 before:-z-10 before:transition-colors group-hover:before:bg-muted/50"
                    >
                      <RowDetailButton
                        v-if="hasDetail(row)"
                        :label="formatMonth(row.year_month)"
                        :enabled="compact"
                        @click="openDetail(row)"
                      >{{ formatMonth(row.year_month) }}</RowDetailButton>
                      <template v-else>{{ formatMonth(row.year_month) }}</template>
                      <!-- 좁은 폭(sm 미만) 보조 줄 : 숨은 당월 핸디 열 대신. Net 의 근거를 달마다 상세 창을 열지 않고 본다. -->
                      <span v-if="row.app_hc !== null" class="block text-[13px] font-normal font-mono leading-tight text-muted-foreground sm:hidden">
                        <span aria-hidden="true">핸디 {{ formatValue(row.app_hc) }}</span><span class="sr-only">당월 핸디 {{ formatValue(row.app_hc) }}</span>
                      </span>
                    </TableCell>
                    <TableCell
                      class="whitespace-nowrap hidden sm:table-cell"
                      :class="row.course_name ? '' : 'text-muted-foreground text-sm'"
                    >{{ formatCourse(row) }}</TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap hidden sm:table-cell">{{ formatValue(row.std_hc) }}</TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap hidden sm:table-cell">{{ formatValue(row.app_hc) }}</TableCell>
                    <!-- 관리자용 저장값 불일치 표시. 상세 창은 좁은 화면에서만 열리므로 넓은 표 칸에도 둔다. -->
                    <TableCell class="text-center font-mono whitespace-nowrap hidden sm:table-cell">
                      {{ formatValue(row.next_hc) }}
                      <!-- 표 칸은 좁아 보이는 글자를 줄이고, 뒷말은 낭독으로 잇는다 (상세 창 배지와 같은 문장). -->
                      <span v-if="isAdmin && row.next_hc_mismatch" class="block font-sans text-[13px] text-warning-text">※ 저장값 불일치<span class="sr-only">(관리자 확인 필요)</span></span>
                    </TableCell>

                    <TableCell class="text-center font-mono whitespace-nowrap">
                      <template v-if="row.attended && row.score !== null">{{ row.score }}</template>
                      <span v-else class="text-muted-foreground text-sm">
                        <template v-if="scoreEmptyLabel(row) === '-'"><span aria-hidden="true">-</span><span class="sr-only">{{ row.has_meeting ? '기록 없음' : '일정 없음' }}</span></template>
                        <template v-else>{{ scoreEmptyLabel(row) }}</template>
                      </span>
                    </TableCell>

                    <TableCell class="text-center font-mono whitespace-nowrap">
                      <template v-if="row.attended && row.net_score !== null">
                        <span :class="row.net_score >= 0
                          ? 'text-net-plus font-semibold'
                          : 'text-net-minus'"
                        >
                          {{ row.net_score >= 0 ? '+' : '' }}{{ row.net_score }}
                        </span>
                      </template>
                      <!-- 스코어는 있는데 당월 핸디가 없어 Net 을 못 낸 달 : 이유를 글자로 보이고 읽는다. -->
                      <span v-else-if="netPendingHc(row)" class="font-sans text-muted-foreground text-[13px]">{{ NET_NO_HC }}</span>
                      <span v-else class="text-muted-foreground text-sm">-</span>
                    </TableCell>

                    <TableCell class="text-center whitespace-nowrap">
                      <RankBadge v-if="isRankName(row.result_rank)" :rank="row.result_rank" />
                      <GroupBadge v-else-if="row.result_group" :group="row.result_group" />
                      <span v-else class="text-muted-foreground text-sm"><span aria-hidden="true">-</span><span class="sr-only">결과 없음</span></span>
                    </TableCell>
                  </TableRow>

                  <!-- 평균은 위 요약 카드(평균 스코어·평균 Net)에 있어 표에 다시 두지 않는다. -->
                </TableBody>
              </Table>
              <p v-if="setting('handicap_notice')" class="text-[13px] text-muted-foreground mt-2 px-4">
                {{ setting('handicap_notice') }}
              </p>
            </div>
            </AsyncState>
          </CardContent>
        </Card>

        <!-- 최근 5년 스코어: 월 막대 + 연간 평균선. 선택한 연도와 무관해 연도별 표 뒤에 둔다. -->
        <MemberScoreTrend :member-id="currentMember.id" :selected-year="historyYear" />

        <!-- 그달 기록 전부 -->
        <RowDetailDialog
          v-model:open="detailOpen"
          :title="detailRow ? formatMonth(detailRow.year_month) : ''"
          :subtitle="`${historyYear}년`"
        >
          <template v-if="detailRow">
            <DetailItem label="골프장">{{ formatCourse(detailRow) }}</DetailItem>
            <DetailItem label="참석">
              <span v-if="detailRow.attended" class="text-primary-strong">참석</span>
              <span v-else class="text-muted-foreground font-normal">{{ attendLabel(detailRow) }}</span>
            </DetailItem>
            <DetailItem label="기준핸디"><span class="font-mono">{{ formatValue(detailRow.std_hc) }}</span></DetailItem>
            <DetailItem label="당월 핸디"><span class="font-mono">{{ formatValue(detailRow.app_hc) }}</span></DetailItem>
            <DetailItem label="차월 핸디">
              <span class="font-mono">{{ formatValue(detailRow.next_hc) }}</span>
              <Badge v-if="isAdmin && detailRow.next_hc_mismatch" variant="outline" class="ml-1.5 border-warning-border text-warning-text font-normal">※ {{ NEXT_HC_MISMATCH }}</Badge>
            </DetailItem>
            <DetailItem label="스코어">
              <span v-if="detailRow.attended && detailRow.score !== null" class="font-mono">{{ detailRow.score }}</span>
              <span v-else class="text-muted-foreground font-normal">{{ scoreEmptyLabel(detailRow) }}</span>
            </DetailItem>
            <DetailItem label="Net">
              <span
                v-if="detailRow.attended && detailRow.net_score !== null"
                :class="cn('font-mono', detailRow.net_score >= 0 ? 'text-net-plus font-semibold' : 'text-net-minus')"
              >{{ detailRow.net_score >= 0 ? '+' : '' }}{{ detailRow.net_score }}</span>
              <span v-else-if="netPendingHc(detailRow)" class="text-muted-foreground font-normal">{{ NET_NO_HC }}</span>
              <span v-else class="text-muted-foreground font-normal">-</span>
            </DetailItem>
            <DetailItem label="결과">
              <RankBadge v-if="isRankName(detailRow.result_rank)" :rank="detailRow.result_rank" />
              <GroupBadge v-else-if="detailRow.result_group" :group="detailRow.result_group" />
              <span v-else class="text-muted-foreground font-normal">-</span>
            </DetailItem>
          </template>
        </RowDetailDialog>

      </template>
      <!-- 세션이 끊기면 홈으로 돌아가는 사이 잠깐 보인다. -->
      <p v-else class="py-10 text-center text-sm text-muted-foreground">
        로그인이 필요함. 로그인 화면으로 이동 중
      </p>
    </div>
  </div>
</template>
