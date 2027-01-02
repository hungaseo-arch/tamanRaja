<script setup lang="ts">
import { useToast } from '@/composables/useToast';
import { X } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

const { toasts, dismiss, pause, resume } = useToast();

// 하단 탭 바(lg 미만)가 있는 화면이면 그 높이만큼 띄운다. 탭 바가 없는 로그인 화면은 바닥 가까이.
const props = withDefaults(defineProps<{ tabBar?: boolean }>(), { tabBar: true });

// 토스트 안 버튼의 초점 표시는 토스트 글자색(currentColor)으로 그린다. 전역 :focus-visible 의
// 초록(--ring)은 빨간(destructive) 토스트 바탕 위에서 대비가 1.5:1 안팎이라 보이지 않는다(WCAG 1.4.11).
// 흰 토스트에서는 본문 먹색, 빨간 토스트에서는 흰 글자색이 되어 어느 바탕에서도 3:1 이상.
const TOAST_BUTTON_FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current';
</script>

<template>
  <Teleport to="body">
    <!-- 토스트는 화면 낭독기에 자동으로 읽히지 않는다. 컨테이너를 라이브 영역으로
         선언해 두면 안에 새 토스트가 들어올 때 읽어준다. 컨테이너 자체가 항상
         떠 있어야 하므로 v-if 로 감싸지 말 것 — 나중에 생긴 라이브 영역은
         브라우저가 무시한다. (P2-1)
         오류 토스트에 role=alert 를 따로 달지 않는다. 이 라이브 영역 안에
         또 라이브 영역을 두면 같은 글을 두 번 읽는 낭독기가 있다. -->
    <div
      :class="cn(
        'fixed left-4 right-4 sm:left-auto z-60 flex sm:w-full sm:max-w-sm flex-col gap-2',
        props.tabBar ? 'bottom-[calc(3.5rem+env(safe-area-inset-bottom)+1rem)] lg:bottom-4' : 'bottom-[calc(env(safe-area-inset-bottom)+1rem)]'
      )"
      role="status"
      aria-live="polite"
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
          v-for="t in toasts"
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
                :class="TOAST_BUTTON_FOCUS"
                class="mt-2 min-h-11 rounded-md border border-current px-3 text-sm font-medium hover:bg-foreground/10"
                @click="t.action.onClick(); dismiss(t.id);"
              >
                {{ t.action.label }}
              </button>
            </div>
            <button
              type="button"
              :class="TOAST_BUTTON_FOCUS"
              class="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-lg hover:bg-foreground/10"
              aria-label="닫기"
              @click="dismiss(t.id)"
            >
              <X class="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
