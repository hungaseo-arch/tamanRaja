<script setup lang="ts">
import { computed, useAttrs, type SelectHTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-vue-next';

/**
 * Select (네이티브 <select> 기반 단순 래퍼)
 *
 * shadcn-vue 의 Radix 기반 Select 는 컴포넌트가 5종(Trigger/Content/Item/Value/Group) 으로
 * 분리되어 있습니다. 본 프로젝트의 골격 단계에서는 접근성·동작 안정성이 검증된
 * 네이티브 <select> 를 v-model 호환 형태로 래핑해 사용합니다.
 *
 * 사용 예:
 *   <Select v-model="selected" :options="months" placeholder="월 선택" />
 *   <Select v-model="selected" placeholder="회원 선택">
 *     <option v-for="m in MEMBERS" :key="m.id" :value="m.name">{{ m.name }}</option>
 *   </Select>
 */

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** 고를 수 없는 이유. 이름 뒤 괄호에 붙는다. 없으면 '선택 불가' */
  disabledReason?: string;
}

// aria-label 등 네이티브 속성은 아래 $attrs 를 타고 <select> 에 붙는다.
// extends 앞의 표시로 타입에만 넣어야 prop 으로 가로채이지 않는다 (Button.vue 참고).
interface Props extends /* @vue-ignore */ Omit<SelectHTMLAttributes, 'size'> {
  modelValue?: string;
  options?: SelectOption[];
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  /**
   * 툴바에 놓일 때는 'xs'. Button 의 size="xs" 와 높이·글자 크기가 같다.
   * 표 안 편집 칸은 'cell' : 모바일 44px·16px, sm 이상 28px·14px, 가운데 정렬.
   */
  size?: 'default' | 'xs' | 'cell';
  class?: string;
  selectClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '선택',
  size: 'default',
});

const SIZE_CLASS = {
  default: 'h-11 py-2 text-base sm:text-sm sm:h-10',
  xs: 'h-8 py-0 pl-2.5 pr-7 text-base sm:pl-3 sm:pr-9 sm:text-[13px] sm:h-7',
  cell: 'h-11 py-0 pl-1 pr-7 text-center text-base sm:text-sm sm:h-7 cursor-pointer',
} as const;

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

// aria-label 같은 속성이 바깥 div 가 아니라 실제 <select> 에 붙게 한다.
// 기본 동작대로면 라벨이 래퍼에 걸려 화면 낭독기가 읽지 못한다. (P2-1)
defineOptions({ inheritAttrs: false });

// aria-invalid 이 붙으면 Input 과 같이 빨간 테두리로 오류 칸을 눈으로도 알린다.
const attrs = useAttrs();
const invalid = computed(() => {
  const v = attrs['aria-invalid'];
  return v === true || v === 'true';
});

function onChange(event: Event): void {
  const target = event.target as HTMLSelectElement;
  emit('update:modelValue', target.value);
}
</script>

<template>
  <div :class="cn('relative inline-flex w-full', props.class)">
    <select
      v-bind="$attrs"
      :id="id"
      :value="modelValue"
      :disabled="disabled"
      :class="cn(
        'flex w-full appearance-none items-center justify-between rounded-md border border-input bg-background px-3 pr-9 ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        SIZE_CLASS[props.size],
        invalid && 'border-destructive bg-destructive/10 focus-visible:ring-destructive',
        props.selectClass
      )"
      @change="onChange"
    >
      <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
      <option v-for="opt in options" :key="opt.value" :value="opt.value" :disabled="opt.disabled">
        {{ opt.label }}{{ opt.disabled ? ` (${opt.disabledReason ?? '선택 불가'})` : '' }}
      </option>
      <slot />
    </select>
    <ChevronDown class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
  </div>
</template>
