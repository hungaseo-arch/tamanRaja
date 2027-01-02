<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import { Clock } from 'lucide-vue-next';
import { IDLE_WARNING_ATTR, continueIdleSession, idleWarning } from '@/composables/idleWarning';

/**
 * 자동 로그아웃 예고 (useIdleLogout → idleWarning).
 *
 * 일반 토스트와 일부러 다르게 그린다: 주의색 바탕·두꺼운 테두리·시계 아이콘·남은 시간.
 * 놓치면 작업 중이던 화면을 벗어나 로그인부터 다시 해야 하는 안내라서다.
 *
 * 이 컴포넌트는 두 곳에 놓인다. 창이 없으면 Toaster(화면 아래), 창이 열려 있으면
 * 맨 위 Dialog 안. active 인 쪽 하나만 내용을 그린다. 창 안에 그려야 aria-modal 창이
 * 열린 중에도 낭독되고, 창의 Tab 가두기 안에서 [계속 사용]에 닿는다(WCAG 2.2.1·4.1.3).
 *
 * 낭독 영역(role=alert)은 늘 DOM 에 둔다 — 나중에 생긴 라이브 영역은 무시하는 낭독기가 있다.
 * 예고가 뜨는 순간 한 번만 읽는다. 초 단위 남은 시간은 낭독에서 뺀다(aria-hidden),
 * 매초 다시 읽지 않게. 낭독 문구에는 로그아웃 시각(HH:MM)이 들어 있어 같은 정보다.
 */
const props = withDefaults(defineProps<{ active: boolean; class?: string }>(), { class: '' });

const warning = computed(() => (props.active ? idleWarning.value : null));

const now = ref(Date.now());
let tick: number | null = null;
function stopTick(): void {
  if (tick !== null) window.clearInterval(tick);
  tick = null;
}
watch(
  warning,
  (w) => {
    stopTick();
    if (!w) return;
    now.value = Date.now();
    tick = window.setInterval(() => { now.value = Date.now(); }, 1000);
  },
  { immediate: true },
);
onBeforeUnmount(stopTick);

// 남은 시간 m:ss. 점검 주기(20초) 때문에 0:00 에서 잠시 머물 수 있다.
const remainingLabel = computed(() => {
  if (!warning.value) return '';
  const sec = Math.max(0, Math.ceil((warning.value.deadline - now.value) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
});

const attrs = { [IDLE_WARNING_ATTR]: '' };
const messageId = `idle-warning-${useId()}`;
</script>

<template>
  <!-- class(자리·sticky)는 바깥 상자에 준다. sticky 는 부모 안에서만 붙으므로 카드가 아니라
       창 본문의 직속 자식인 이 상자가 붙어야 한다. 예고가 없을 때는 자리를 차지하지 않는다. -->
  <div :class="warning ? props.class : undefined">
    <p class="sr-only" role="alert">{{ warning ? `자동 로그아웃 예고 · ${warning.message}` : '' }}</p>
    <div
      v-if="warning"
      v-bind="attrs"
      class="pointer-events-auto rounded-md border-2 border-warning-border bg-warning-surface p-4 text-foreground"
    >
      <div class="flex items-start gap-3">
        <Clock class="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
        <div class="min-w-0 space-y-1">
          <!-- 보이는 글자는 낭독 영역과 같은 말이다. 훑어 읽을 때 두 번 듣지 않게 글자는 숨기고,
               같은 문구를 버튼 설명(aria-describedby)으로 붙여 버튼에 닿으면 함께 읽힌다. -->
          <div aria-hidden="true">
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-sm font-semibold">자동 로그아웃 예고</span>
              <span class="font-mono text-base font-semibold tabular-nums text-warning">{{ remainingLabel }}</span>
            </div>
            <p :id="messageId" class="text-sm">{{ warning.message }}</p>
          </div>
          <button
            type="button"
            :aria-describedby="messageId"
            class="mt-2 min-h-11 rounded-md border border-warning-border bg-background px-4 text-sm font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            @click="continueIdleSession()"
          >
            계속 사용
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
