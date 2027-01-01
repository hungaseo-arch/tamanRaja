<script setup lang="ts">
import { computed } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// 배지는 누를 수 없는 표시라 hover·focus 모양을 두지 않는다. 글자 13px(앱 최소 크기).
const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2.5 py-0.5 text-[13px] font-semibold',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive text-destructive-foreground',
        outline: 'text-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

type BadgeVariant = VariantProps<typeof badgeVariants>['variant'];

interface Props {
  variant?: BadgeVariant;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), { variant: 'default', class: '' });
const classes = computed(() => cn(badgeVariants({ variant: props.variant }), props.class));
</script>

<template>
  <span :class="classes"><slot /></span>
</template>
