<script setup lang="ts">
import { onKeyStroke, useScrollLock } from '@vueuse/core';
import { computed, nextTick, onBeforeUnmount, provide, ref, useId, useTemplateRef, watch, watchEffect } from 'vue';
import { X } from 'lucide-vue-next';
import { cn } from '@/lib/utils';
import { DIALOG_TITLE_KEY, openDialogStack } from './dialogStack';
import IdleWarningNotice from './IdleWarningNotice.vue';
import Toaster from './Toaster.vue';

/**
 * Dialog (Headless 모달)
 *
 * shadcn-ui 의 Dialog 와 동일한 사용감을 v-model 패턴으로 제공.
 * 본문 영역에 <slot name="header">, <slot> (body), <slot name="footer"> 슬롯 제공.
 * VueUse 의 onKeyStroke / useScrollLock 으로 Esc 닫기와 body scroll lock 처리.
 */

interface Props {
  open: boolean;
  contentClass?: string;
  /**
   * 모달의 대체 이름. 안에 DialogTitle 이 있으면 그 제목이 이름이 되고(aria-labelledby),
   * 이 값은 제목 없는 창에서만 aria-label 로 쓰인다.
   */
  label?: string;
  /**
   * false 면 닫기 버튼·Esc·바깥 클릭으로 닫히지 않는다. 사용자가 반드시
   * 끝내야 하는 일(임시 PIN 변경)에만 쓴다 — 닫는 길은 부모가 open 을 내릴 때뿐.
   */
  dismissible?: boolean;
  /**
   * false 면 바깥(어두운 배경) 터치로는 닫히지 않는다. 닫기 버튼·Esc 는 그대로 동작한다.
   * 입력 칸이 든 창에 쓴다 — 스크롤하다 배경을 잘못 눌러 입력이 사라지는 것을 막는다.
   */
  closeOnOutside?: boolean;
  /**
   * true 인 동안(저장 중)은 닫기 버튼·Esc·바깥 클릭으로 닫히지 않는다.
   * 저장 도중 창이 닫혀 결과를 못 보거나 입력이 사라지는 것을 막는다.
   */
  busy?: boolean;
  /**
   * 열 때 처음 초점을 줄 요소. 'cancel' 은 DialogFooter 왼쪽 버튼([취소]), 그 밖은 창 안 CSS 선택자.
   * 입력칸 없는 확인창은 'cancel' 을 준다 —
   * 지정이 없으면 첫 입력칸, 그다음 첫 조작 요소(닫기 ×)라 본문보다 '닫기'를 먼저 듣고
   * 주 동작까지 Tab 을 여러 번 눌러야 한다. 파괴 동작 버튼은 지정하지 않는다(Enter 한 번에 실행됨).
   */
  initialFocus?: string;
}

const props = withDefaults(defineProps<Props>(), { dismissible: true, closeOnOutside: true, busy: false, initialFocus: undefined });

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const isOpen = computed({
  get: () => props.open,
  set: (value: boolean) => emit('update:open', value),
});

const bodyRef = useTemplateRef<HTMLElement>('bodyRef');

// 보이는 제목(DialogTitle)과 낭독 이름을 한 출처로 묶는다. 제목 문구를 바꿔도 이름이 따라간다.
const titleId = `dialog-title-${useId()}`;
const titleCount = ref(0);
provide(DIALOG_TITLE_KEY, {
  id: titleId,
  register: () => { titleCount.value += 1; },
  unregister: () => { titleCount.value = Math.max(0, titleCount.value - 1); },
});
const isLocked = useScrollLock(typeof document !== 'undefined' ? document.body : null);

watchEffect(() => {
  isLocked.value = isOpen.value;
});

// 창이 겹쳐 열리면 Esc 는 맨 위 창 하나만 닫는다.
const openStack = openDialogStack;
const selfKey = Symbol('dialog');
watch(
  isOpen,
  (open) => {
    const i = openStack.indexOf(selfKey);
    if (open && i === -1) openStack.push(selfKey);
    if (!open && i !== -1) openStack.splice(i, 1);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  const i = openStack.indexOf(selfKey);
  if (i !== -1) openStack.splice(i, 1);
});

const isTop = computed(() => isOpen.value && openStack[openStack.length - 1] === selfKey);

onKeyStroke('Escape', () => {
  if (isTop.value) close();
});

// 처리 중(busy) Esc·바깥 클릭은 막되 말없이 무시하지 않는다. 키보드 사용자에게는 반응 없음으로 들린다.
const busyHint = ref('');
watch(() => props.busy, (busy) => { if (!busy) busyHint.value = ''; });

function close(): void {
  if (!props.dismissible) return;
  if (props.busy) {
    busyHint.value = '처리 중 · 끝난 뒤 닫기 가능';
    return;
  }
  isOpen.value = false;
}

// ── 포커스 관리 ──────────────────────────────────────────────────────────────
// 모달이 열려도 포커스가 뒤 화면에 남아 있으면, 키보드 사용자는 보이지도 않는
// 곳을 계속 넘나들게 된다. 열 때 안으로 옮기고, 열려 있는 동안 Tab 을 안에
// 가두고, 닫을 때 원래 있던 곳으로 돌려준다. (P2-1)

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// 열기 직전에 포커스가 있던 요소. 닫을 때 여기로 되돌린다.
let lastFocused: HTMLElement | null = null;
// 열 때의 주소. 닫힐 때 주소가 바뀌었으면(메뉴 선택으로 화면 이동) 초점 복귀를 건너뛴다.
// 화면 이동 시 Layout 이 본문으로 옮긴 초점(낭독 위치 초기화)을 되돌리지 않기 위함.
let openedAt = '';

function focusables(): HTMLElement[] {
  const root = bodyRef.value;
  if (!root) return [];
  // 숨겨진 요소(예: 조건부로 사라진 버튼)는 건너뛴다.
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
}

watch(isOpen, async (open) => {
  if (open) {
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openedAt = location.hash;
    await nextTick();
    // 지정 요소(initialFocus) → 첫 입력칸 → 첫 조작 요소 → 모달 자신.
    const items = focusables();
    const selector = props.initialFocus === 'cancel' ? '.dialog-footer > button:first-child' : props.initialFocus;
    const chosen = selector ? bodyRef.value?.querySelector<HTMLElement>(selector) : null;
    const first = chosen ?? items.find((el) => el.tagName === 'INPUT' || el.tagName === 'SELECT');
    (first ?? items[0] ?? bodyRef.value)?.focus();
  } else {
    // 창을 연 버튼이 그사이 사라졌으면(목록 갱신·화면 이동) 초점을 옮기지 않는다.
    // 문서에서 떨어진 요소에 focus() 를 부르면 초점이 body 로 빠진다.
    const moved = location.hash !== openedAt;
    if (!moved && lastFocused?.isConnected) lastFocused.focus();
    lastFocused = null;
  }
});

function onTab(e: KeyboardEvent): void {
  const items = focusables();
  if (items.length === 0) {
    e.preventDefault();
    bodyRef.value?.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  // 양 끝에서 넘어가려 하면 반대편으로 감는다. 모달 밖으로는 나가지 않는다.
  if (e.shiftKey && (active === first || !bodyRef.value?.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4"
        @click.self="props.closeOnOutside && close()"
      >
        <Transition
          enter-active-class="transition duration-150 ease-out"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition duration-100 ease-in"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div
            v-if="isOpen"
            ref="bodyRef"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="titleCount > 0 ? titleId : undefined"
            :aria-label="titleCount > 0 ? undefined : label"
            :aria-busy="busy || undefined"
            tabindex="-1"
            :class="cn(
              'relative w-full max-w-lg rounded-lg border bg-background p-4 sm:p-6 sm:max-w-md overflow-y-auto overscroll-contain max-h-[calc(100dvh-2rem)]',
              contentClass
            )"
            @click.stop
            @keydown.tab="onTab"
          >
            <button
              v-if="dismissible"
              type="button"
              aria-label="닫기"
              :disabled="busy"
              class="absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground ring-offset-background transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-30"
              @click="close"
            >
              <X class="h-4 w-4" aria-hidden="true" />
            </button>
            <!-- 자동 로그아웃 예고. 창이 열려 있으면 창 밖(Toaster) 대신 맨 위 창 안에 그린다.
                 aria-modal 창 밖 변화는 낭독되지 않고, Tab 가두기 때문에 [계속 사용]에 닿지 않아서다.
                 창을 스크롤해 둔 채여도 보이도록 위에 붙인다. 오른쪽은 닫기(×) 자리를 비운다. -->
            <IdleWarningNotice :active="isTop" class="sticky top-0 z-10 mb-4 mr-10 sm:mr-8" />
            <slot />
            <!-- 이 창이 열린 채 띄운 토스트(저장 실패·복사 실패 등). 창 밖에 그리면 aria-modal 때문에
                 낭독·Tab 이 닿지 않아 창 안 끝에 붙인다. 낭독 영역은 창이 열려 있는 동안 늘 있다. -->
            <Toaster :host="selfKey" />
            <!-- 처리 중 닫기 시도 안내. 낭독만 하면 눈으로 쓰는 사람은 Esc·바깥 누름이 먹히지 않은 줄 안다.
                 문구가 있을 때만 버튼 줄 아래에 보인다(같은 요소라 두 번 읽히지 않음). -->
            <p role="status" :class="busyHint ? 'mt-3 text-right text-sm text-muted-foreground' : 'sr-only'">{{ busyHint }}</p>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
