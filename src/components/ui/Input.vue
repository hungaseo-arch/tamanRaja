<script setup lang="ts">
import { ref } from 'vue';
import { cn } from '@/lib/utils';

interface Props {
  modelValue?: string | number;
  type?: string;
  placeholder?: string;
  id?: string;
  name?: string;
  inputmode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'search' | 'email' | 'url' | 'none';
  maxlength?: number;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  ariaLabel?: string;
  ariaInvalid?: boolean;
  /** 오류 문구 요소의 id. 스크린리더가 입력과 오류를 함께 읽는다. */
  ariaDescribedby?: string;
  autocomplete?: string;
  readonly?: boolean;
  disabled?: boolean;
  required?: boolean;
  /**
   * 툴바에 놓일 때는 'xs'. Select·Button 의 size="xs" 와 높이·글자 크기가 같다.
   * 표 안 편집 칸은 'cell' : 모바일 44px·16px, sm 이상 28px·14px. 폭은 쓰는 쪽이 정한다.
   */
  size?: 'default' | 'xs' | 'cell';
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  type: 'text',
  size: 'default',
});

const SIZE_CLASS = {
  default: 'h-11 px-3 py-2 text-base sm:text-sm sm:h-10',
  xs: 'h-8 px-2.5 py-0 text-base sm:text-[13px] sm:h-7',
  cell: 'h-11 px-1 py-0 text-base sm:text-sm sm:h-7',
} as const;

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  // Enter 로 저장하는 입력 칸처럼 키 입력을 받아야 하는 곳이 쓴다.
  (e: 'keydown', event: KeyboardEvent): void;
}>();

const inputEl = ref<HTMLInputElement | null>(null);

// 검증 실패 시 부모가 해당 칸으로 포커스를 옮길 때 쓴다.
defineExpose({ focus: () => inputEl.value?.focus() });

function onInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  emit('update:modelValue', target.value);
}
</script>

<template>
  <input
    ref="inputEl"
    :id="id"
    :name="name"
    :type="type"
    :value="modelValue"
    :placeholder="placeholder"
    :inputmode="inputmode"
    :maxlength="maxlength"
    :min="min"
    :max="max"
    :step="step"
    :aria-label="ariaLabel"
    :aria-invalid="ariaInvalid"
    :aria-describedby="ariaDescribedby"
    :autocomplete="autocomplete"
    :readonly="readonly"
    :disabled="disabled"
    :required="required"
    :class="cn(
      'flex w-full rounded-md border border-input bg-background ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
      SIZE_CLASS[props.size],
      // 오류 칸은 초점 링도 빨강(Select 와 같은 규칙). 초록 링이면 초점 순간 오류 단서가 약해진다.
      ariaInvalid && 'border-destructive bg-destructive/10 focus-visible:ring-destructive',
      props.class
    )"
    @input="onInput"
    @keydown="emit('keydown', $event)"
  />
</template>
