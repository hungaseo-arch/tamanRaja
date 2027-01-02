<script setup lang="ts">
import { useToast } from '@/composables/useToast';
import { computed } from 'vue';
import { X } from 'lucide-vue-next';
import { cn } from '@/lib/utils';
import IdleWarningNotice from './IdleWarningNotice.vue';
import { openDialogStack } from './dialogStack';

const { toasts, dismiss, pause, resume } = useToast();

// tabBar: 하단 탭 바(lg 미만)가 있는 화면이면 그 높이만큼 띄운다. 탭 바가 없는 로그인 화면은 바닥 가까이.
// host: 주면 그 창(Dialog) 안에 붙는 창 안 토스트 자리가 된다(Teleport·고정 위치 없음).
const props = withDefaults(defineProps<{ tabBar?: boolean; host?: symbol }>(), { tabBar: true, host: undefined });

// 오류(destructive) 토스트는 읽던 문장을 끊고 바로 알리도록 alert 영역에, 나머지는 polite 영역에
// 나눠 담는다. 두 영역은 형제라 라이브 영역이 겹치지 않는다(겹치면 두 번 읽는 낭독기가 있다).
// 창이 열린 채 띄운 토스트(host)는 그 창이 열려 있는 동안 창 안의 Toaster(host 지정)가 그린다.
// 화면 Toaster 는 창 없이 띄운 것과, 띄운 창이 이미 닫힌 것만 그린다. 한 토스트는 한 곳에만 있다.
const mine = computed(() =>
  toasts.value.filter((t) =>
    props.host ? t.host === props.host : !t.host || !openDialogStack.includes(t.host),
  ),
);
const politeToasts = computed(() => mine.value.filter((t) => t.variant !== 'destructive'));
const alertToasts = computed(() => mine.value.filter((t) => t.variant === 'destructive'));
const regions = computed(() => [
  { key: 'polite', role: 'status', live: 'polite', items: politeToasts.value },
  { key: 'alert', role: 'alert', live: 'assertive', items: alertToasts.value },
] as const);

// 토스트 안 버튼의 초점 표시는 토스트 글자색(currentColor)으로 그린다. 전역 :focus-visible 의
// 초록(--ring)은 빨간(destructive) 토스트 바탕 위에서 대비가 1.5:1 안팎이라 보이지 않는다(WCAG 1.4.11).
// 흰 토스트에서는 본문 먹색, 빨간 토스트에서는 흰 글자색이 되어 어느 바탕에서도 3:1 이상.
const TOAST_BUTTON_FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current';
// hover 바탕도 글자색 기준(currentColor 10%). 흰 토스트는 먹색 옅은 회색, 빨간 토스트는 흰색이 얹혀 밝아진다.
// foreground 고정이면 빨간 바탕 위에서 탁한 갈색이 된다.
const TOAST_BUTTON_HOVER = 'hover:bg-current/10';

// 자동 로그아웃 예고는 창이 열려 있지 않을 때만 여기(토스트 맨 위)에 그린다. 창이 열려 있으면
// 맨 위 창(Dialog)이 자기 안에 그린다 — aria-modal 창 밖은 낭독·Tab 이 닿지 않는다.
const idleHere = computed(() => openDialogStack.length === 0);
</script>

<template>
  <Teleport to="body" :disabled="!!props.host">
    <!-- 토스트는 화면 낭독기에 자동으로 읽히지 않는다. 라이브 영역을 늘 떠 있게 두고(v-if 금지 —
         나중에 생긴 라이브 영역은 브라우저가 무시한다) 안에 새 토스트가 들어오면 읽힌다. (P2-1)
         영역은 둘: 일반 알림 status(polite), 오류 alert(assertive). 서로 감싸지 않는 형제라
         같은 글을 두 번 읽지 않는다. 토스트 하나하나에는 role 을 달지 않는다. -->
    <div
      :class="props.host
        ? cn('sticky bottom-0 z-10 flex flex-col', mine.length > 0 && 'mt-4')
        : cn(
          'pointer-events-none fixed left-4 right-4 sm:left-auto z-60 flex sm:w-full sm:max-w-sm flex-col',
          props.tabBar ? 'bottom-[calc(3.5rem+env(safe-area-inset-bottom)+1rem)] lg:bottom-4' : 'bottom-[calc(env(safe-area-inset-bottom)+1rem)]'
        )"
    >
      <!-- 예고는 일반 토스트보다 위에 고정한다. 다른 토스트가 쌓여도 묻히지 않게.
           창 안 토스트 자리(host)에는 그리지 않는다 — 창은 예고를 자기 맨 위에 따로 그린다. -->
      <IdleWarningNotice :active="idleHere" v-if="!props.host" class="mb-2" />
      <div
        v-for="region in regions"
        :key="region.key"
        class="flex flex-col gap-2"
        :class="region.key === 'alert' && politeToasts.length > 0 && alertToasts.length > 0 ? 'mt-2' : ''"
        :role="region.role"
        :aria-live="region.live"
        aria-atomic="false"
      >
        <TransitionGroup
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="translate-y-2 opacity-0"
          enter-to-class="translate-y-0 opacity-100"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="opacity-100"
          leave-to-class="opacity-0"
        >
          <!-- 마우스는 올려둔 동안, 터치는 누르고 있는 동안 멈춘다. 손을 떼면 시간이
               처음부터 다시 흐르므로 되돌리기 토스트를 읽을 시간을 벌 수 있다. -->
          <div
            v-for="t in region.items"
            :key="t.id"
            :id="`toast-${t.id}`"
            @pointerenter="(e: PointerEvent) => e.pointerType === 'mouse' && pause(t.id)"
            @pointerleave="(e: PointerEvent) => e.pointerType === 'mouse' && resume(t.id)"
            @pointerdown="(e: PointerEvent) => e.pointerType !== 'mouse' && pause(t.id)"
            @pointerup="(e: PointerEvent) => e.pointerType !== 'mouse' && resume(t.id)"
            @pointercancel="(e: PointerEvent) => e.pointerType !== 'mouse' && resume(t.id)"
            @focusin="pause(t.id)"
            @focusout="resume(t.id)"
            :class="cn(
              'pointer-events-auto rounded-md border border-border p-4 bg-background',
              t.variant === 'destructive' && 'border-destructive/50 bg-destructive text-destructive-foreground'
            )"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="space-y-1">
                <div v-if="t.title" class="text-sm font-semibold">{{ t.title }}</div>
                <div v-if="t.description" class="text-sm">{{ t.description }}</div>
                <button
                  v-if="t.action"
                  type="button"
                  :class="[TOAST_BUTTON_FOCUS, TOAST_BUTTON_HOVER]"
                  class="mt-2 min-h-11 rounded-md border border-current px-3 text-sm font-medium"
                  @click="t.action.onClick(); dismiss(t.id);"
                >
                  {{ t.action.label }}
                </button>
              </div>
              <button
                type="button"
                :class="[TOAST_BUTTON_FOCUS, TOAST_BUTTON_HOVER]"
                class="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-lg"
                aria-label="닫기"
                @click="dismiss(t.id)"
              >
                <X class="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </TransitionGroup>
      </div>
    </div>
  </Teleport>
</template>
