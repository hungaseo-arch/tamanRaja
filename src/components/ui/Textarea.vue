<script setup lang="ts">
import type { TextareaHTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

/**
 * 여러 줄 입력. Input 과 같은 테두리·포커스 규격(ring-offset-2)이고,
 * 모바일 16px(iOS 확대 방지), sm 이상 14px.
 * aria-invalid·aria-describedby·maxlength 같은 속성은 그대로 <textarea> 에 붙는다.
 */
// 네이티브 속성은 $attrs 로 <textarea> 에 붙는다. 타입에만 넣는다 (Select.vue 참고).
interface Props extends /* @vue-ignore */ TextareaHTMLAttributes {
  modelValue?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), { modelValue: '' });
const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>();
</script>

<template>
  <textarea
    :value="props.modelValue"
    :class="cn(
      'w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:bg-destructive/10 aria-invalid:focus-visible:ring-destructive',
      props.class
    )"
    @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
  />
</template>
