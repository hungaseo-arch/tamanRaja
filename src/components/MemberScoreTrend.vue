<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { supabase } from '@/lib/supabase';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import AsyncState from '@/components/ui/AsyncState.vue';

// 나의 기록 : 최근 5년 연간 평균 스코어. v_member_stats 의 본인 연도별 행만 읽는다 (DB 변경 없음).
// 평균 스코어 = 점수가 기록된 참석 라운드의 파 기준 오버(T/T) 평균 (avg_gross, 소수 첫째 자리).
// 선택한 연도와 무관하게 올해 이하에서 점수가 있는 해 중 최근 5개 해를 그린다.
const props = defineProps<{ memberId: string | number }>();

const YEARS = 5;

interface YearRow {
  year: number;
  avg: number;
  rounds: number;
}

const rows = ref<YearRow[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

// 회원이 연달아 바뀌면 먼저 보낸 요청의 늦은 응답이 나중 결과를 덮지 않게 한다.
let loadSeq = 0;

async function load(): Promise<void> {
  const seq = ++loadSeq;
  loading.value = true;
  error.value = null;
  const id = Number(props.memberId);
  if (!Number.isInteger(id)) {
    // 회원 ID 를 정수로 읽지 못하면 남의 행을 잘못 보여 주지 않도록 조회하지 않는다.
    rows.value = [];
    loading.value = false;
    return;
  }
  const thisYear = new Date().getFullYear();
  const { data, error: err } = await supabase
    .from('v_member_stats')
    .select('year, scored_rounds, avg_gross')
    .eq('member_id', id)
    .not('year', 'is', null)
    .order('year', { ascending: true });
  if (seq !== loadSeq) return;
  loading.value = false;
  if (err) {
    // 서버 원문(영문)은 그대로 보이지 않고 한국어 안내로 바꾼다.
    error.value = '연간 평균 스코어 불러오기 실패. 잠시 후 다시 시도';
    rows.value = [];
    return;
  }
  rows.value = (data ?? [])
    .filter((r) => r.avg_gross !== null && r.avg_gross !== undefined)
    .map((r) => ({ year: Number(r.year), avg: Number(r.avg_gross), rounds: Number(r.scored_rounds) }))
    .filter((r) => r.year <= thisYear && r.rounds > 0 && Number.isFinite(r.avg))
    .slice(-YEARS);
}

onMounted(load);
watch(() => props.memberId, load);

const fmt = (v: number) => v.toFixed(1);

// 꺾은선: 가로는 연도 순서, 세로는 평균 스코어 (값이 클수록 위). 점이 하나여도 그린다.
const W = 300;
const H = 100;
const PAD_X = 22;
const PAD_TOP = 24; // 값 라벨이 잘리지 않도록 위를 넉넉히
const PAD_BOTTOM = 18; // 연도 글자 자리
const chart = computed(() => {
  const v = rows.value;
  if (v.length === 0) return null;
  const vals = v.map((r) => r.avg);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const span = hi - lo;
  const plotH = H - PAD_TOP - PAD_BOTTOM;
  const pts = v.map((r, i) => ({
    x: v.length === 1 ? W / 2 : PAD_X + (i * (W - PAD_X * 2)) / (v.length - 1),
    // 값이 모두 같으면 가운데 높이에 그린다.
    y: span === 0 ? PAD_TOP + plotH / 2 : PAD_TOP + ((hi - r.avg) * plotH) / span,
    year: r.year,
    avg: r.avg,
  }));
  return { pts, line: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') };
});
const ariaLabel = computed(
  () => '최근 5년 연간 평균 스코어: ' + rows.value.map((r) => `${r.year}년 ${fmt(r.avg)}`).join(', '),
);
</script>

<template>
  <Card>
    <CardContent class="py-3 px-3 sm:px-4">
      <div class="flex items-baseline justify-between gap-2 mb-2">
        <h2 class="text-sm font-bold m-0">최근 5년 연간 평균 스코어</h2>
        <span class="text-xs text-muted-foreground">파 기준 오버(T/T)</span>
      </div>
      <AsyncState
        :loading="loading"
        :error="error"
        :empty="rows.length === 0"
        label="연간 평균 스코어"
        container-class="py-3"
        empty-title="표시할 평균 스코어 없음"
        empty-hint="스코어가 기록된 참석 라운드가 생기면 표시"
        @retry="load"
      >
        <template v-if="chart">
          <svg
            :viewBox="`0 0 ${W} ${H}`"
            class="block w-full max-w-md h-auto mx-auto text-primary"
            role="img"
            :aria-label="ariaLabel"
            preserveAspectRatio="xMidYMid meet"
          >
            <polyline v-if="chart.pts.length > 1" :points="chart.line" fill="none" stroke-width="2" class="stroke-current" />
            <g v-for="p in chart.pts" :key="p.year">
              <circle :cx="p.x" :cy="p.y" r="4" class="fill-current" />
              <text :x="p.x" :y="p.y - 8" text-anchor="middle" class="fill-current text-[9px] font-bold">{{ fmt(p.avg) }}</text>
              <text :x="p.x" :y="H - 1" text-anchor="middle" class="fill-muted-foreground text-[8.5px]">{{ p.year }}</text>
            </g>
          </svg>
        </template>
      </AsyncState>
    </CardContent>
  </Card>
</template>
