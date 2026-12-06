<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { getMemberScores, hasMemberScores, loadMemberScores, scoresError } from '@/data/history';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import AsyncState from '@/components/ui/AsyncState.vue';

// 나의 기록 : 최근 5년 스코어 타임라인. 본인 전 기간 성적(v_meeting_scores, 읽기 전용)을 쓴다.
//   막대 : 참석 라운드마다 파 기준 오버(T/T). 0 에서 시작한다.
//   계단선 : 그해 참석 라운드 평균. 그해 막대 구간 위에 수평으로 긋는다.
// 세로축은 하나다 (둘 다 같은 단위). 선택한 연도와 무관하게 올해 이하 스코어가 있는 최근 5개 해.
const props = defineProps<{ memberId: string | number }>();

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
  const thisYear = new Date().getFullYear();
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

const fmt = (v: number) => v.toFixed(1);

// 연도별 색 (범주형). dataviz 기준 팔레트 앞 5색(파랑·주황·청록·노랑·분홍)을 고정 순서로 쓴다.
// 색은 연도 값으로 정한다 (year % 5): 5년 창이 밀려도 같은 해는 같은 색이다.
// 분홍→파랑으로 돌아오는 이웃까지 색각 이상·일반 시각 구분 기준 통과 (validate_palette, light).
// 일부 색은 배경 대비 3:1 미만이라 연도 글자·평균값을 직접 적고, 해 사이 빈칸·점선을 둔다.
const YEAR_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'];
const yearColor = (year: number) => YEAR_COLORS[((year % YEAR_COLORS.length) + YEAR_COLORS.length) % YEAR_COLORS.length];

// 연도 색 바탕 위 글씨: 흰색과 검정 중 WCAG 대비가 큰 쪽 (지금 5색은 모두 검정 쪽이 큼).
const DARK_TEXT = '#191919';
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function textOn(hex: string): string {
  const l = luminance(hex);
  const white = 1.05 / (l + 0.05);
  const dark = (l + 0.05) / (luminance(DARK_TEXT) + 0.05);
  return white >= dark ? '#ffffff' : DARK_TEXT;
}

// ── 막대 선택 (누르면 그 라운드의 월·골프장·스코어를 위에 보인다) ────────────
// 키는 year_month. 한 회원은 한 달에 한 라운드다 (같은 달 두 번째 모임은 빈 달로 옮겨 적는다).
const selectedYm = ref<string | null>(null);
watch(memberKey, () => (selectedYm.value = null));
const selected = computed(() => {
  const ym = selectedYm.value;
  if (!ym) return null;
  for (const g of groups.value) {
    const r = g.rounds.find((x) => x.ym === ym);
    if (r) return { ...r, yearAvg: g.avg };
  }
  return null;
});
function toggle(ym: string): void {
  selectedYm.value = selectedYm.value === ym ? null : ym;
}

// ── 그리기 ──────────────────────────────────────────────────────────────────
const W = 320;
const H = 150;
const PAD_L = 20; // 세로축 눈금 글자
const PAD_R = 4;
const PAD_T = 14; // 평균 라벨 자리
const PAD_B = 16; // 연도 글자
const YEAR_GAP = 8; // 해 사이 빈칸
const BAR_GAP = 2; // 막대 사이 표면 간격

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
  const slot = (W - PAD_L - PAD_R - YEAR_GAP * (gs.length - 1)) / n;
  const barW = Math.max(1.5, Math.min(14, slot - BAR_GAP));

  let x = PAD_L;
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
  return { years, ticks, baseY, barW, slot, plotTop: PAD_T };
});

const ariaLabel = computed(
  () =>
    '최근 5년 스코어(파 기준 오버). 연간 평균: ' +
    groups.value.map((g) => `${g.year}년 ${fmt(g.avg)} (${g.rounds.length}라운드)`).join(', '),
);
</script>

<template>
  <Card>
    <CardContent class="py-3 px-3 sm:px-4">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2">
        <h2 class="text-sm font-bold m-0">최근 5년 스코어 <span class="font-normal text-xs text-muted-foreground">파 기준 오버(T/T)</span></h2>
        <!-- 범례: 계열이 둘이라 항상 둔다 -->
        <div class="flex items-center gap-3 text-xs text-muted-foreground">
          <span class="inline-flex items-center gap-1"><span class="inline-block w-2 h-3 rounded-t-sm bg-muted-foreground/40" aria-hidden="true" />월 스코어</span>
          <span class="inline-flex items-center gap-1"><span class="inline-block w-4 h-0.5 bg-muted-foreground" aria-hidden="true" />연간 평균</span>
          <span>색 = 연도</span>
        </div>
      </div>
      <AsyncState
        :loading="loading"
        :error="error"
        :empty="groups.length === 0"
        label="최근 5년 스코어"
        container-class="py-3"
        empty-title="표시할 스코어 없음"
        empty-hint="스코어가 기록된 참석 라운드가 생기면 표시"
        @retry="retry"
      >
        <template v-if="chart">
          <!-- 고른 막대의 상세. 자리를 미리 잡아 두어 눌러도 그래프가 밀리지 않는다. -->
          <div class="min-h-10 mb-1 flex items-center justify-center text-sm" aria-live="polite">
            <!-- 바탕은 고른 막대와 같은 연도 색, 글씨는 대비가 큰 흰색·검정 중 하나. 스코어는 크게 -->
            <p
              v-if="selected"
              class="m-0 inline-flex flex-wrap items-baseline justify-center gap-x-3 gap-y-0.5 rounded-md px-3 py-2 leading-none shadow-sm"
              :style="{ backgroundColor: yearColor(selected.year), color: textOn(yearColor(selected.year)) }"
            >
              <span class="font-bold">{{ selected.year }}년 {{ selected.month }}월</span>
              <span class="font-semibold">{{ selected.course ?? '골프장 미기록' }}</span>
              <span>스코어 <b class="text-base leading-none font-bold">{{ selected.score }}</b></span>
              <span class="text-xs opacity-85">그해 평균 {{ fmt(selected.yearAvg) }}</span>
            </p>
            <p v-else class="m-0 text-xs text-muted-foreground">막대를 누르면 월·골프장·스코어 표시</p>
          </div>
          <svg
            :viewBox="`0 0 ${W} ${H}`"
            class="block w-full max-w-2xl h-auto mx-auto text-primary"
            role="group"
            :aria-label="ariaLabel"
            preserveAspectRatio="xMidYMid meet"
          >
            <!-- 눈금선 (흐리게) -->
            <g v-for="t in chart.ticks" :key="t.v">
              <line :x1="20" :x2="W - 4" :y1="t.y" :y2="t.y" class="stroke-border" :stroke-width="t.v === 0 ? 1 : 0.5" />
              <text :x="16" :y="t.y + 3" text-anchor="end" class="fill-muted-foreground text-[7.5px]">{{ t.v }}</text>
            </g>
            <g v-for="g in chart.years" :key="g.year">
              <!-- 해 경계 -->
              <line v-if="g.sep !== null" :x1="g.sep" :x2="g.sep" :y1="chart.plotTop" :y2="chart.baseY" class="stroke-border" stroke-width="0.5" stroke-dasharray="2 2" />
              <!-- 월 스코어 막대: 누를 자리는 막대보다 넓게 (슬롯 전체 높이) -->
              <g
                v-for="b in g.bars"
                :key="b.ym"
                class="group cursor-pointer outline-none"
                role="button"
                tabindex="0"
                :aria-pressed="selectedYm === b.ym"
                :aria-label="`${b.year}년 ${b.month}월 ${b.course ?? ''} 스코어 ${b.score}`"
                @click="toggle(b.ym)"
                @keydown.enter.prevent="toggle(b.ym)"
                @keydown.space.prevent="toggle(b.ym)"
              >
                <title>{{ b.year }}년 {{ b.month }}월 · {{ b.score }}{{ b.course ? ` · ${b.course}` : '' }}</title>
                <rect :x="b.hitX" :y="chart.plotTop" :width="chart.slot" :height="chart.baseY - chart.plotTop" fill="transparent" />
                <rect
                  :x="b.x"
                  :y="b.y"
                  :width="chart.barW"
                  :height="b.h"
                  rx="1"
                  :fill="yearColor(b.year)"
                  :class="[
                    'transition-opacity group-focus-visible:opacity-70',
                    selectedYm === b.ym ? 'opacity-100' : selectedYm ? 'opacity-30 group-hover:opacity-70' : 'opacity-50 group-hover:opacity-80',
                  ]"
                />
              </g>
              <!-- 연간 평균: 그해 구간 위 수평선 + 값 -->
              <line :x1="g.x0" :x2="g.x1" :y1="g.avgY" :y2="g.avgY" :stroke="yearColor(g.year)" stroke-width="2" stroke-linecap="round" pointer-events="none" />
              <text :x="(g.x0 + g.x1) / 2" :y="g.avgY - 4" text-anchor="middle" class="fill-foreground stroke-card text-[8.5px] font-bold" stroke-width="3" paint-order="stroke" pointer-events="none">{{ fmt(g.avg) }}</text>
              <text :x="(g.x0 + g.x1) / 2" :y="H - 3" text-anchor="middle" class="fill-muted-foreground text-[8.5px]">{{ g.year }}</text>
            </g>
          </svg>
        </template>
      </AsyncState>
    </CardContent>
  </Card>
</template>
