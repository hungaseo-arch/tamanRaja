<script setup lang="ts">
import { computed } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-lg border p-4 [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg+div]:translate-y-[-3px] [&:has(svg)]:pl-11',
  {
    variants: {
      variant: {
        default: 'bg-background text-foreground',
        destructive: 'border-destructive/50 text-destructive [&>svg]:text-destructive',
        // 주의 : 저장은 됐지만 확인이 필요한 상태. 오류와 같은 자리에 쓰지 않는다.
        warning: 'border-warning-border bg-warning-surface text-foreground [&>svg]:text-warning',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

type AlertVariant = VariantProps<typeof alertVariants>['variant'];

interface Props {
  variant?: AlertVariant;
  /** 기본: 오류(destructive)는 alert(즉시 읽음), 주의(warning)와 그 밖의 안내는 status(차례에 읽음). */
  role?: 'alert' | 'status' | 'none';
  class?: string;
}

const props = withDefaults(defineProps<Props>(), { variant: 'default', class: '' });

const resolvedRole = computed(() => props.role ?? (props.variant === 'destructive' ? 'alert' : 'status'));

const classes = computed(() => cn(alertVariants({ variant: props.variant }), props.class));
</script>

<template>
  <div :role="resolvedRole === 'none' ? undefined : resolvedRole" :class="classes">
    <slot />
  </div>
</template>
