<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue';
import { onClickOutside, useEventListener } from '@vueuse/core';
import { Ellipsis } from 'lucide-vue-next';
import { cn } from '@/lib/utils';
import Button from '@/components/ui/Button.vue';

/**
 * "⋯" 버튼 하나 아래로 여러 동작을 접어 두는 메뉴.
 *
 * 좁은 화면에서 표 한 칸에 버튼을 여럿 늘어놓으면 표가 화면보다 넓어진다.
 * 그럴 때 이 버튼 하나로 바꾼다. (3-3)
 *
 * 메뉴는 body 로 옮겨(fixed) 그린다. 표가 스스로 스크롤하는 상자 안에 두면
 * 상자 경계에서 잘린다.
 */
export interface DropdownMenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
  /** 막혀 있을 때 그 이유. 손가락에는 title 이 뜨지 않으므로 글자로 보인다. */
  hint?: string;
}

interface Props {
  items: DropdownMenuItem[];
  /** 버튼의 이름. 화면 낭독기가 읽는다 (예: "홍길동 관리"). */
  label: string;
  disabled?: boolean;
  /**
   * 트리거 규격. 툴바에 놓이면 xs(모바일 32px), 표 칸 안이면 cell(모바일 44px).
   * 표 행 조작은 오탭 비용이 커서 손가락 44px 를 지킨다.
   */
  size?: 'xs' | 'cell';
}
const props = withDefaults(defineProps<Props>(), { size: 'xs' });
const hintBase = useId();

const open = ref(false);
const anchor = useTemplateRef<HTMLElement>('anchor');
const menu = useTemplateRef<HTMLElement>('menu');
const pos = ref<{ top?: number; bottom?: number; right: number }>({ right: 0 });

const menuStyle = computed(() => ({
  top: pos.value.top !== undefined ? `${pos.value.top}px` : undefined,
  bottom: pos.value.bottom !== undefined ? `${pos.value.bottom}px` : undefined,
  right: `${pos.value.right}px`,
}));

function itemEls(): HTMLButtonElement[] {
  // 막힌 항목도 초점은 받는다(aria-disabled). 그래야 키보드·낭독기 사용자도 막힌 이유를 듣는다.
  return [...(menu.value?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') ?? [])];
}

async function show(): Promise<void> {
  const rect = anchor.value?.getBoundingClientRect();
  if (!rect) return;
  // 버튼 오른쪽 끝에 맞춘다. 관리 열은 표의 오른쪽 끝이라 왼쪽으로 펼쳐야 화면 안에 든다.
  pos.value = { top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) };
  open.value = true;
  await nextTick();
  // 아래가 모자라면 버튼 위로 펼친다.
  const h = menu.value?.offsetHeight ?? 0;
  if (rect.bottom + 4 + h > window.innerHeight - 8) {
    pos.value = { bottom: window.innerHeight - rect.top + 4, right: pos.value.right };
  }
  const els = itemEls();
  (els.find((el) => el.getAttribute('aria-disabled') !== 'true') ?? els[0])?.focus();
}

function close(returnFocus = true): void {
  if (!open.value) return;
  open.value = false;
  if (returnFocus) anchor.value?.querySelector('button')?.focus();
}

function toggle(): void {
  if (open.value) close();
  else void show();
}

function select(item: DropdownMenuItem): void {
  if (item.disabled) return;
  close();
  item.onSelect();
}

function onKeydown(e: KeyboardEvent): void {
  const els = itemEls();
  const i = els.indexOf(document.activeElement as HTMLButtonElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
  else if (e.key === 'Home') { e.preventDefault(); els[0]?.focus(); }
  else if (e.key === 'End') { e.preventDefault(); els[els.length - 1]?.focus(); }
  // Esc 는 메뉴만 닫는다. 창(Dialog) 안에 놓여도 창의 Esc 처리까지 번지지 않게 전파를 끊는다.
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  // 메뉴는 body 끝에 붙어 있어 그대로 Tab 을 보내면 문서 끝 기준으로 초점이 움직인다.
  // 트리거로 초점을 먼저 되돌리고 기본 이동은 막지 않는다 — 다음 초점이 트리거 다음 요소가 된다.
  else if (e.key === 'Tab') close(true);
}

onClickOutside(menu, () => close(false), { ignore: [anchor] });

/**
 * fixed 로 띄웠으므로 뒤가 스크롤되면 버튼과 떨어진다. 예전에는 바로 닫았는데, 모바일에서는
 * 연 직후의 관성 스크롤·주소창 접힘(scroll·resize)만으로 메뉴가 사라져 다시 눌러야 했다.
 * 이제는 버튼 위치를 다시 재어 따라가고, 버튼이 화면 밖으로 나갔을 때만 닫는다.
 * 메뉴 자신의 스크롤은 무시한다.
 */
function follow(e?: Event): void {
  if (!open.value) return;
  if (e && e.target instanceof Node && menu.value?.contains(e.target)) return;
  const rect = anchor.value?.getBoundingClientRect();
  if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) {
    close(false);
    return;
  }
  const right = Math.max(8, window.innerWidth - rect.right);
  const h = menu.value?.offsetHeight ?? 0;
  pos.value = rect.bottom + 4 + h > window.innerHeight - 8
    ? { bottom: window.innerHeight - rect.top + 4, right }
    : { top: rect.bottom + 4, right };
}
useEventListener(window, 'scroll', follow, { capture: true, passive: true });
useEventListener(window, 'resize', () => follow());
</script>

<template>
  <span ref="anchor" class="inline-flex">
    <Button
      variant="outline"
      :size="props.size"
      class="w-11 px-0 sm:w-8 sm:pointer-coarse:h-11 sm:pointer-coarse:w-11"
      :disabled="props.disabled"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-label="props.label"
      :title="props.label"
      @click="toggle"
    >
      <Ellipsis class="w-4 h-4" aria-hidden="true" />
    </Button>
  </span>
  <Teleport to="body">
    <div
      v-if="open"
      ref="menu"
      role="menu"
      :aria-label="props.label"
      class="fixed z-50 min-w-36 rounded-md border border-border bg-popover text-popover-foreground p-1"
      :style="menuStyle"
      @keydown="onKeydown"
    >
      <button
        v-for="(item, i) in props.items"
        :key="item.label"
        type="button"
        role="menuitem"
        tabindex="-1"
        :aria-disabled="item.disabled ? 'true' : undefined"
        :aria-describedby="item.disabled && item.hint ? `${hintBase}-${i}` : undefined"
        :class="cn(
          'flex min-h-11 w-full flex-col items-start justify-center rounded-sm px-2 py-2 text-left text-sm sm:pointer-fine:min-h-0',
          'focus:outline-none focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
          item.disabled ? 'cursor-not-allowed' : 'hover:bg-accent',
          item.destructive && 'text-destructive'
        )"
        @click="select(item)"
      >
        <!-- 막힌 항목은 이름만 흐리게 한다. 이유 문구까지 흐리면 가장 필요한
             설명이 가장 읽기 어려워진다 — 이유는 불투명 그대로 둔다. -->
        <span :class="item.disabled && 'opacity-50'">{{ item.label }}</span>
        <span v-if="item.disabled && item.hint" :id="`${hintBase}-${i}`" class="text-sm text-muted-foreground">{{ item.hint }}</span>
      </button>
    </div>
  </Teleport>
</template>
