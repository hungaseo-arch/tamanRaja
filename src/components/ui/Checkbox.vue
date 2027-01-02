<script setup lang="ts">
import { computed } from 'vue';
import { Check } from 'lucide-vue-next';
import { cn } from '@/lib/utils';

interface Props {
  modelValue?: boolean;
  id?: string;
  disabled?: boolean;
  class?: string;
  /** 보조 설명 문단의 id. 낭독기가 체크 상자와 함께 읽는다. */
  describedBy?: string;
}

const props = withDefaults(defineProps<Props>(), { modelValue: false });

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

const checked = computed(() => props.modelValue);

function toggle(): void {
  if (props.disabled) return;
  emit('update:modelValue', !checked.value);
}
</script>

<template>
  <button
    :id="id"
    type="button"
    role="checkbox"
    :aria-checked="checked"
    :aria-describedby="describedBy"
    :disabled="disabled"
    :class="cn(
      'peer relative h-5 w-5 shrink-0 rounded-sm before:absolute before:-inset-3 sm:h-4 sm:w-4 sm:before:-inset-2.5 border border-primary ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
      checked && 'bg-primary text-primary-foreground',
      props.class
    )"
    @click="toggle"
  >
    <Check v-if="checked" class="h-3.5 w-3.5" aria-hidden="true" />
  </button>
</template>
