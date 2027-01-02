<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useEventListener, useIntervalFn, useResizeObserver } from '@vueuse/core';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { getMemberScores, hasMemberScores, loadMemberScores, scoresError } from '@/data/history';
import { nextRovingIndex } from '@/components/ui/roving';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import AsyncState from '@/components/ui/AsyncState.vue';
import Button from '@/components/ui/Button.vue';

// 나의 기록 : 최근 5개 해 스코어 타임라인. 본인 전 기간 성적(v_meeting_scores, 읽기 전용)을 쓴다.
//   막대 : 참석 라운드마다 스코어(파 대비 오버 타수). 0 에서 시작한다.
//   계단선 : 그해 참석 라운드 평균. 그해 막대 구간 위에 수평으로 긋는다.
//     집계 기준은 "스코어 있는 참석 라운드 전체"다. 서버 yearly_ranking 의 avg_score
//     (filter where scored)와 같은 기준이라 요약 카드·연간 랭킹의 평균 스코어와 맞는다.
//     당월 핸디 조건은 평균 Net·참석 횟수에만 걸린다. 그 사실대로 글로 밝힌다.
// 세로축은 하나다 (둘 다 같은 단위). 선택한 연도와 무관하게 올해 이하 스코어가 있는 최근 5개 해.
// selectedYear : 나의 기록 위쪽 표·요약이 보고 있는 해. 그래프에서 그 해 연도 글자를 굵게 보인다.
const props = defineProps<{ memberId: string | number; selectedYear?: string }>();

// 올해. 화면을 연 채 새해 자정을 넘기면 갱신한다 (나의 기록 nowYM 과 같은 1분 주기·화면 복귀 시).
// computed 안의 new Date() 는 반응형 의존성이 아니라 점수가 다시 오기 전까지 지난해에 머문다.
const currentYear = ref(new Date().getFullYear());
function refreshThisYear(): void {
  const now = new Date().getFullYear();
  if (now !== currentYear.value) currentYear.value = now;
}
useIntervalFn(refreshThisYear, 60_000);
useEventListener(document, 'visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshThisYear();
});
const isSelectedYear = (year: number) => props.selectedYear === String(year);

const YEARS = 5;
const memberKey = computed(() => String(props.memberId));

// 다른 화면에서 기록을 고쳐 캐시가 비워지면 다시 받는다.
watch(
  () => [memberKey.value, hasMemberScores(memberKey.value)] as const,
  ([id, has]) => {
    if (id && !has && Number.isInteger(Number(id))) void loadMemberScores(id);
  },
  { immediate: true },
);
const loading = computed(() => !hasMemberScores(memberKey.value) && !scoresError.value);
const error = computed(() => (hasMemberScores(memberKey.value) ? null : scoresError.value));
function retry(): void {
  void loadMemberScores(memberKey.value, true);
}

interface Round {
  ym: string;
  year: number;
  month: number;
  score: number;
  course: string | null;
}
interface YearGroup {
  year: number;
  rounds: Round[];
  avg: number;
}

const groups = computed<YearGroup[]>(() => {
  const thisYear = currentYear.value;
  const byYear = new Map<number, Round[]>();
  for (const r of getMemberScores(memberKey.value)) {
    if (!r.attended || r.gross_over === null || r.gross_over <= 0) continue;
    const year = Number(r.year);
    if (!Number.isInteger(year) || year > thisYear) continue;
    const list = byYear.get(year) ?? [];
    list.push({ ym: r.year_month, year, month: Number(r.year_month.slice(5, 7)), score: r.gross_over, course: r.course_name });
    byYear.set(year, list);
  }
  return [...byYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(-YEARS)
    .map(([year, rounds]) => {
      rounds.sort((a, b) => a.ym.localeCompare(b.ym));
      return { year, rounds, avg: rounds.reduce((s, r) => s + r.score, 0) / rounds.length };
    });
});
// 위에서 고른 해가 그래프의 가장 오래된 해보다 앞서면(기록 해가 5개를 넘는 회원) 창 밖이다.
const selectedOutOfWindow = computed(() => {
  const picked = Number(props.selectedYear);
  const first = groups.value[0];
  return !!props.selectedYear && Number.isInteger(picked) && !!first && picked < first.year;
});

const fmt = (v: number) => v.toFixed(1);

// 막대 접근 이름·마우스 툴팁. 선택 칩과 같이 골프장이 없으면 "골프장 미기록"으로 읽는다.
// 두 곳이 같은 문자열이라 aria-label 과 <title>(설명)이 달리 두 번 읽히지 않는다.
const barLabel = (b: Pick<Round, 'year' | 'month' | 'course' | 'score'>) =>
  `${b.year}년 ${b.month}월 · ${b.course ?? '골프장 미기록'} · 스코어 ${b.score}`;

// 연도별 색 (범주형). 색은 index.css 의 --year-0..4 토큰이 정한다 (흰 바탕 3:1 이상,
// Net 파랑·주황과 다른 색상대). 연도 값으로 고른다 (year % 5): 5년 창이 밀려도 같은 해는 같은 색이다.
// 막대는 늘 불투명하게 그린다. 흐리게 하면 그래픽 대비 3:1 을 잃는다.
const YEAR_TOKENS = 5;
const yearIndex = (year: number) => ((year % YEAR_TOKENS) + YEAR_TOKENS) % YEAR_TOKENS;
const yearColor = (year: number) => `var(--year-${yearIndex(year)})`;
const yearTint = (year: number) => `color-mix(in oklab, ${yearColor(year)} 15%, transparent)`;

// ── 막대 선택 (누르면 그 라운드의 월·골프장·스코어를 위에 보인다) ────────────
// 키는 year_month. 한 회원은 한 달에 한 라운드다 (같은 달 두 번째 모임은 빈 달로 옮겨 적는다).
const selectedYm = ref<string | null>(null);
watch(memberKey, () => (selectedYm.value = null));
const allRounds = computed(() => groups.value.flatMap((g) => g.rounds));
const selected = computed(() => allRounds.value.find((r) => r.ym === selectedYm.value) ?? null);
function toggle(ym: string): void {
  selectedYm.value = selectedYm.value === ym ? null : ym;
}

// 막대는 좁아 손가락으로 옆 막대를 다시 짚기 어렵다. 고른 뒤에는 44px 버튼으로 앞뒤 라운드로 옮긴다.
// icon 규격은 sm 이상 40px 이라 터치 기기(태블릿·가로 폰)는 sm:pointer-coarse:size-11 로 44px 을 지킨다.
const selectedIndex = computed(() => allRounds.value.findIndex((r) => r.ym === selectedYm.value));
// 끝에 닿아도 disabled 로 두지 않는다. disabled 가 되는 순간 포커스가 body 로 빠져
// 키보드·화면 낭독기 사용자가 그래프 위치를 잃는다. aria-disabled 로 알리고 눌림만 막는다.
const atFirst = computed(() => selectedIndex.value <= 0);
const atLast = computed(() => selectedIndex.value >= allRounds.value.length - 1);
// 막대 누름 폭은 32px 라 첫 누름에서 옆 달을 짚기 쉽다. 선택 전에도 44px 버튼으로 가장 최근
// 라운드를 고를 수 있게 하고, 그 뒤는 앞뒤 버튼(44px)으로 옮긴다. 막대를 직접 누르지 않아도 된다.
// 버튼은 고르는 순간 사라지므로 초점을 고른 막대로 옮긴다 (body 로 빠지지 않게).
function selectLatest(): void {
  const last = allRounds.value[allRounds.value.length - 1];
  if (!last) return;
  selectedYm.value = last.ym;
  focusYm.value = last.ym;
  void nextTick(() => {
    const el = barEls[last.ym];
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
  });
}
function step(delta: -1 | 1): void {
  const next = allRounds.value[selectedIndex.value + delta];
  if (!next) return;
  selectedYm.value = next.ym;
  // Tab 으로 그래프에 돌아오면 옛 막대가 아니라 지금 고른 막대에 멈추게 한다.
  focusYm.value = next.ym;
  // 옆으로 밀리는 그래프면 고른 막대가 보이게 끌어온다.
  // 움직임 줄이기 설정이면 바로 이동한다 (behavior 가 CSS scroll-behavior 보다 우선한다).
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  void nextTick(() =>
    barEls[next.ym]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  );
}

// ── 키보드 : 그래프는 Tab 한 번에 들어가고 좌우 화살표로 막대를 옮긴다 ────────
// Tab 이 멈추는 막대는 고른 막대, 없으면 가장 최근 막대다.
const focusYm = ref<string | null>(null);
const tabYm = computed(() => {
  const list = allRounds.value;
  if (list.some((r) => r.ym === focusYm.value)) return focusYm.value;
  if (selected.value) return selected.value.ym;
  return list.length > 0 ? list[list.length - 1].ym : null;
});
const barEls: Record<string, SVGGElement | undefined> = {};
function setBarEl(ym: string, el: unknown): void {
  barEls[ym] = el instanceof SVGGElement ? el : undefined;
}
function onBarKeydown(e: KeyboardEvent, ym: string): void {
  const list = allRounds.value;
  const next = nextRovingIndex(e.key, list.findIndex((r) => r.ym === ym), list.length, 'horizontal', true);
  if (next === null) return;
  e.preventDefault();
  focusYm.value = list[next].ym;
  barEls[list[next].ym]?.focus();
}

// ── 그리기 ──────────────────────────────────────────────────────────────────
// 화면 픽셀 그대로(1:1) 그린다. 그래야 글자가 13px 로 고정되고 막대 누름 폭을
// 실제 픽셀로 보장할 수 있다. 라운드가 많아 한 화면에 32px 씩 못 들어가면
// 그래프만 옆으로 밀리고(세로축 눈금은 왼쪽에 남는다) 처음에는 최근 해가 보인다.
const H = 180;
const AXIS_W = 28; // 세로축 눈금 글자 (스크롤 밖에 고정)
const PAD_R = 4;
const PAD_T = 20; // 평균 라벨 자리
const PAD_B = 22; // 연도 글자
const YEAR_GAP = 10; // 해 사이 빈칸
const BAR_GAP = 3; // 막대 사이 표면 간격
// 막대 하나의 누름 폭 하한. WCAG 2.5.8 의 24px 로는 중장년 회원이 옆 막대를 잘못 짚어
// 32px 로 넓혔다. 44px 는 5년치가 너무 길게 밀려 대신 앞뒤 이동 버튼(44px)을 둔다.
const MIN_SLOT = 32;
const MAX_BAR = 18;
// 연도 색 견본 + 4자리 연도 글자(13px)가 차지하는 폭. 이보다 좁은 해 구간은 견본을 뺀다.
const SWATCH_MIN_W = 48;

const scroller = ref<HTMLElement | null>(null);
const viewW = ref(300);
useResizeObserver(scroller, (entries) => {
  const w = Math.floor(entries[0].contentRect.width);
  if (w > 0) viewW.value = w;
});

const chart = computed(() => {
  const gs = groups.value;
  const n = gs.reduce((s, g) => s + g.rounds.length, 0);
  if (n === 0) return null;
  const max = Math.max(...gs.flatMap((g) => g.rounds.map((r) => r.score)), ...gs.map((g) => g.avg));
  const step = max > 40 ? 20 : 10;
  const top = Math.ceil(max / step) * step;
  const plotH = H - PAD_T - PAD_B;
  const baseY = PAD_T + plotH;
  const y = (v: number) => baseY - (v / top) * plotH;
  const gaps = YEAR_GAP * (gs.length - 1);
  const width = Math.max(viewW.value, gaps + n * MIN_SLOT + PAD_R);
  const slot = (width - PAD_R - gaps) / n;
  const barW = Math.min(MAX_BAR, slot - BAR_GAP);

  let x = 0;
  const years = gs.map((g, gi) => {
    if (gi > 0) x += YEAR_GAP;
    const x0 = x;
    const bars = g.rounds.map((r) => {
      const cx = x + slot / 2;
      x += slot;
      return { ...r, x: cx - barW / 2, y: y(r.score), h: baseY - y(r.score), hitX: cx - slot / 2 };
    });
    return { year: g.year, avg: g.avg, x0, x1: x, avgY: y(g.avg), bars, sep: gi > 0 ? x0 - YEAR_GAP / 2 : null };
  });
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => ({ v: i * step, y: y(i * step) }));
  return { years, ticks, baseY, barW, slot, width, plotTop: PAD_T, overflow: width > viewW.value };
});

// 옆으로 밀리는 그래프는 처음에 가장 최근 해(오른쪽 끝)를 보인다.
// 폭이 바뀔 때(회전·창 크기)는 맨 오른쪽으로 되돌리지 않는다. 고른 막대가 있으면 그 막대를
// 화면 안으로, 없으면 오른쪽 끝에서 떨어진 거리를 지켜 보던 자리를 잇는다.
// 회원이 바뀌면 거리를 0 으로 두어 다시 최근 해부터 보인다.
let fromRight = 0;
function onScroll(): void {
  const el = scroller.value;
  if (el) fromRight = Math.max(0, el.scrollWidth - el.clientWidth - el.scrollLeft);
}
watch(memberKey, () => (fromRight = 0));
watch(
  () => [memberKey.value, chart.value?.width, chart.value?.overflow] as const,
  async ([, , overflow]) => {
    if (!overflow) return;
    await nextTick();
    const el = scroller.value;
    if (!el) return;
    const bar = selectedYm.value ? barEls[selectedYm.value] : undefined;
    if (bar) bar.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
    else el.scrollLeft = Math.max(0, el.scrollWidth - el.clientWidth - fromRight);
  },
  { flush: 'post' },
);

// 범례 견본 색은 그래프에 실제로 있는 해에서 고른다 (없는 해 색이 범례에 나오지 않게).
const legendYears = computed(() => {
  const ys = groups.value.map((g) => g.year);
  if (ys.length === 0) return [0, 2];
  return ys.length === 1 ? [ys[0], ys[0]] : ys.slice(-2);
});

const ariaLabel = computed(
  () =>
    '스코어 있는 최근 5개 해, 낮을수록 좋음. 연간 평균(스코어 있는 참석 라운드 전체): ' +
    groups.value.map((g) => `${g.year}년 ${fmt(g.avg)} (${g.rounds.length}라운드)`).join(', ') +
    '. 좌우 화살표로 막대 이동, Enter 로 선택',
);
</script>

<template>
  <Card>
    <CardContent class="py-3 px-3 sm:px-4">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2">
        <!-- 제목(h2)에는 이름만 둔다. 부제는 같은 줄 형제 문단으로 빼 제목 이동 목록이 짧게 읽힌다. -->
        <div class="flex flex-wrap items-baseline gap-x-1.5">
          <!-- 달력 5년이 아니라 스코어가 있는 해 5개를 고른다 (.slice(-YEARS)). 쉰 해가 있으면 범위가 5년보다 길다. -->
          <h2 class="text-sm font-bold m-0">최근 5개 해 스코어</h2>
          <p class="m-0 text-sm text-muted-foreground">파 대비 오버 타수 · <strong class="font-semibold text-foreground">낮을수록 좋음</strong></p>
        </div>
        <!-- 범례: 그래프가 있을 때만 보인다. 받는 중·실패·빈 상태에는 없는 계열을 설명하지 않게
             자리만 남기고 감춘다 (invisible : 도착 순간 제목 줄이 흔들리지 않고 낭독에서도 빠진다). -->
        <div
          :class="['flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground', !chart && 'invisible']"
        >
          <span class="inline-flex items-center gap-1.5">
            <span class="inline-flex items-end gap-px" aria-hidden="true">
              <span class="inline-block w-1.5 h-3 rounded-t-sm" :style="{ backgroundColor: yearColor(legendYears[0]) }" />
              <span class="inline-block w-1.5 h-2 rounded-t-sm" :style="{ backgroundColor: yearColor(legendYears[1]) }" />
            </span>
            월 스코어(색 = 연도)
          </span>
          <span class="inline-flex items-center gap-1.5"><span class="inline-block w-4 h-0.5 bg-foreground" aria-hidden="true" />연간 평균</span>
        </div>
      </div>
      <AsyncState
        :loading="loading"
        :error="error"
        :empty="groups.length === 0"
        label="최근 5개 해 스코어"
        container-class="py-3"
        empty-title="표시할 스코어 없음"
        empty-hint="스코어가 기록된 참석 라운드가 생기면 표시"
        @retry="retry"
      >
        <template v-if="chart">
          <!-- 고른 막대의 상세. 자리를 미리 잡아 두어 눌러도 그래프가 밀리지 않는다.
               좁은 화면에서 골프장 이름이 길면 두 줄이 되므로 그 높이까지 잡는다. -->
          <div class="min-h-16 sm:min-h-11 mb-1 flex items-center justify-center gap-1 text-sm">
            <Button
              v-if="selected"
              variant="ghost"
              size="icon"
              :class="atFirst ? 'shrink-0 sm:pointer-coarse:size-11 text-muted-foreground cursor-not-allowed hover:bg-transparent hover:text-muted-foreground' : 'shrink-0 sm:pointer-coarse:size-11'"
              aria-label="이전 라운드"
              :aria-disabled="atFirst"
              @click="step(-1)"
            >
              <ChevronLeft class="size-5" aria-hidden="true" />
            </Button>
            <!-- 낭독 영역에는 선택 정보·안내 문장만 둔다. '최근 라운드 보기' 버튼은 영역 밖 형제라
                 선택을 풀 때 버튼 이름까지 함께 읽히지 않는다. -->
            <div class="min-w-0 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <div class="min-w-0 flex justify-center" aria-live="polite">
            <!-- 연도 색은 연한 바탕(15%)·테두리·앞 점으로만 쓴다. 글씨는 기본 진한 글씨라 어느 색이든 잘 읽힌다. -->
            <p
              v-if="selected"
              class="m-0 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-md border-2 px-3 py-2 leading-tight text-foreground"
              :style="{ backgroundColor: yearTint(selected.year), borderColor: yearColor(selected.year) }"
            >
              <span class="inline-flex items-center gap-1.5 font-bold">
                <span class="inline-block size-2.5 rounded-full" :style="{ backgroundColor: yearColor(selected.year) }" aria-hidden="true" />
                {{ selected.year }}년 {{ selected.month }}월
              </span>
              <span class="font-semibold">{{ selected.course ?? '골프장 미기록' }}</span>
              <span>스코어 <b class="text-base leading-none font-bold">{{ selected.score }}</b></span>
            </p>
            <p v-else class="m-0 text-sm text-muted-foreground">막대 누름: 월·골프장·스코어</p>
            </div>
            <Button v-if="!selected" variant="outline" size="sm" class="shrink-0" @click="selectLatest">최근 라운드 보기</Button>
            </div>
            <Button
              v-if="selected"
              variant="ghost"
              size="icon"
              :class="atLast ? 'shrink-0 sm:pointer-coarse:size-11 text-muted-foreground cursor-not-allowed hover:bg-transparent hover:text-muted-foreground' : 'shrink-0 sm:pointer-coarse:size-11'"
              aria-label="다음 라운드"
              :aria-disabled="atLast"
              @click="step(1)"
            >
              <ChevronRight class="size-5" aria-hidden="true" />
            </Button>
          </div>
          <div class="flex max-w-2xl mx-auto">
            <!-- 세로축 눈금. 그래프가 옆으로 밀려도 남는다. -->
            <svg :width="AXIS_W" :height="H" class="block shrink-0" aria-hidden="true">
              <text
                v-for="t in chart.ticks"
                :key="t.v"
                :x="AXIS_W - 6"
                :y="t.y + 4"
                text-anchor="end"
                class="fill-muted-foreground text-[13px] font-mono"
              >{{ t.v }}</text>
            </svg>
            <div ref="scroller" class="min-w-0 flex-1 overflow-x-auto overscroll-x-contain" @scroll.passive="onScroll">
              <svg
                :width="chart.width"
                :height="H"
                :viewBox="`0 0 ${chart.width} ${H}`"
                class="block"
                role="group"
                :aria-label="ariaLabel"
              >
                <!-- 눈금선 (흐리게) -->
                <line
                  v-for="t in chart.ticks"
                  :key="t.v"
                  :x1="0"
                  :x2="chart.width"
                  :y1="t.y"
                  :y2="t.y"
                  class="stroke-border"
                  :stroke-width="t.v === 0 ? 1 : 0.5"
                />
                <g v-for="g in chart.years" :key="g.year">
                  <!-- 해 경계 -->
                  <line v-if="g.sep !== null" :x1="g.sep" :x2="g.sep" :y1="chart.plotTop" :y2="chart.baseY" class="stroke-border" stroke-width="1" stroke-dasharray="3 3" />
                  <!-- 월 스코어 막대. 누를 자리는 슬롯 전체(폭 32px 이상·그래프 높이 전체).
                       포커스·선택은 불투명도가 아니라 윤곽선으로 보인다. -->
                  <g
                    v-for="b in g.bars"
                    :key="b.ym"
                    :ref="(el) => setBarEl(b.ym, el)"
                    class="group cursor-pointer outline-none"
                    role="button"
                    :tabindex="tabYm === b.ym ? 0 : -1"
                    :aria-pressed="selectedYm === b.ym"
                    :aria-label="barLabel(b)"
                    @click="toggle(b.ym)"
                    @focus="focusYm = b.ym"
                    @keydown.enter.prevent="toggle(b.ym)"
                    @keydown.space.prevent="toggle(b.ym)"
                    @keydown="onBarKeydown($event, b.ym)"
                  >
                    <title>{{ barLabel(b) }}</title>
                    <!-- 막대 칸 호버 바탕. Tailwind v4 는 hover·group-hover 를 @media (hover:hover)
                         안에서만 만든다(생성 CSS 확인). 터치 기기에서는 탭 뒤 회색 잔상이 남지 않는다. -->
                    <rect
                      :x="b.hitX"
                      :y="chart.plotTop"
                      :width="chart.slot"
                      :height="chart.baseY - chart.plotTop"
                      rx="3"
                      class="fill-transparent transition-colors group-hover:fill-muted"
                    />
                    <rect
                      :x="b.x"
                      :y="b.y"
                      :width="chart.barW"
                      :height="b.h"
                      rx="1.5"
                      :fill="yearColor(b.year)"
                      :class="selectedYm === b.ym ? 'stroke-foreground' : 'stroke-none'"
                      stroke-width="2"
                    />
                    <!-- 고른 막대 위 표시 (색 말고도 모양으로 구분) -->
                    <path
                      v-if="selectedYm === b.ym"
                      :d="`M ${b.x + chart.barW / 2 - 4} ${b.y - 9} h 8 l -4 5 z`"
                      class="fill-foreground"
                    />
                    <!-- 키보드 포커스 윤곽 -->
                    <rect
                      :x="b.hitX + 1"
                      :y="chart.plotTop - 1"
                      :width="chart.slot - 2"
                      :height="chart.baseY - chart.plotTop + 2"
                      rx="3"
                      class="fill-none stroke-ring opacity-0 group-focus-visible:opacity-100"
                      stroke-width="2"
                    />
                  </g>
                  <!-- 연간 평균: 그해 구간 위 수평선 + 값. 같은 색 막대 위를 지나도 보이게 바탕색 테두리를 먼저 깐다. -->
                  <line :x1="g.x0 + 1" :x2="g.x1 - 1" :y1="g.avgY" :y2="g.avgY" class="stroke-card" stroke-width="6" stroke-linecap="round" pointer-events="none" />
                  <line :x1="g.x0 + 1" :x2="g.x1 - 1" :y1="g.avgY" :y2="g.avgY" class="stroke-foreground" stroke-width="2.5" stroke-linecap="round" pointer-events="none" />
                  <text :x="(g.x0 + g.x1) / 2" :y="g.avgY - 6" text-anchor="middle" class="fill-foreground stroke-card text-[13px] font-bold font-mono" stroke-width="4" paint-order="stroke" pointer-events="none">{{ fmt(g.avg) }}</text>
                  <!-- 연도 글자 앞 색 견본 : 막대 색과 연도를 잇는다 -->
                  <!-- 구간이 좁으면(1라운드 해 등) 견본을 빼 이웃 해 연도 글자와 맞닿지 않게 한다. 색은 막대가 전한다. -->
                  <rect v-if="g.x1 - g.x0 >= SWATCH_MIN_W" :x="(g.x0 + g.x1) / 2 - 22" :y="H - 13" width="8" height="8" rx="1.5" :fill="yearColor(g.year)" />
                  <!-- 위 표·요약이 보는 해는 연도 글자를 진하고 굵게 (색 토큰은 그대로). -->
                  <text
                    :x="(g.x0 + g.x1) / 2 + (g.x1 - g.x0 >= SWATCH_MIN_W ? 4 : 0)"
                    :y="H - 5"
                    text-anchor="middle"
                    :class="isSelectedYear(g.year) ? 'fill-foreground font-bold text-[13px]' : 'fill-muted-foreground text-[13px]'"
                  >{{ g.year }}</text>
                </g>
              </svg>
            </div>
          </div>
          <p v-if="chart.overflow" class="m-0 mt-1 text-sm text-muted-foreground text-center">옆으로 밀어 지난 해 보기</p>
          <!-- 위 표·요약에서 고른 해가 최근 5개 해 밖이면 굵은 연도 표시가 없어 다른 해를 보는 줄 모른다. -->
          <p v-if="selectedOutOfWindow" class="m-0 mt-1 text-[13px] text-muted-foreground text-center">
            선택한 {{ selectedYear }}년: 그래프 범위(최근 5개 해) 밖
          </p>
          <!-- 평균선 기준을 밝힌다. 서버 집계 avg_score 와 같은 기준이라 "같은 기준"이라 적는다.
               당월 핸디 조건은 평균 Net 에만 걸려 평균 Net 과는 비교 대상이 아니다. -->
          <p class="m-0 mt-1 text-[13px] text-muted-foreground text-center">
            연간 평균: 스코어 있는 참석 라운드 전체 · 요약·랭킹 평균 스코어와 같은 기준
          </p>
        </template>
      </AsyncState>
    </CardContent>
  </Card>
</template>
