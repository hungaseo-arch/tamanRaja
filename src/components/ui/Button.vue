<script setup lang="ts">
import { computed, type ButtonHTMLAttributes } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        // hover 는 투명도(/90)가 아니라 더 어두운 토큰으로 바꾼다. 흐리면 흰 글자 대비가
        // 4.5:1 아래로 떨어진다(primary 3.5:1). 어둡게 하면 대비가 오른다.
        default: 'bg-primary text-primary-foreground hover:bg-primary-strong',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive-strong',
        outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        // secondary 도 투명도 대신 토큰으로 — 바탕색에 따라 hover 색이 달라지지 않게 accent 한 단계 진하게.
        secondary: 'bg-secondary text-secondary-foreground hover:bg-accent',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-4 py-2 sm:h-10',
        // sm 이상 36px. 터치 태블릿(pointer: coarse)은 44px 을 지킨다(머리글 로그인·다시 시도 등).
        sm: 'h-11 rounded-md px-3 sm:h-9 sm:pointer-coarse:h-11',
        // 화면 위쪽 툴바(엑셀·수정·저장 등)에 놓이는 규격. Select 의 size="xs" 와 짝이다.
        // 모바일(<sm)은 32px, sm 이상은 조밀한 28px. 글자는 어디서나 13px.
        xs: 'h-8 rounded-md px-2 text-[13px] sm:h-7 sm:px-2',
        // 화면 아래 고정 저장 줄의 버튼. 손가락이 닿는 자리라 모바일 44px, sm 이상은 xs 와 같다.
        bar: 'h-11 rounded-md px-3 text-[13px] sm:h-7 sm:px-2',
        // 표 칸 안의 버튼(참석 토글·± 부호). Input·Select 의 size="cell" 과 짝이다. 모바일 44px, sm 이상 28px.
        cell: 'h-11 rounded-md px-2 text-sm sm:h-7',
        lg: 'h-11 rounded-md px-6',
        icon: 'h-11 w-11 sm:h-10 sm:w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

type ButtonVariant = VariantProps<typeof buttonVariants>['variant'];
type ButtonSize = VariantProps<typeof buttonVariants>['size'];

// aria-label·title 처럼 그대로 <button> 에 흘려보내는 속성까지 타입에 담는다.
// extends 앞의 표시는 "타입에는 넣되 런타임 prop 으로는 만들지 말라"는 뜻이다 —
// 이게 없으면 속성들이 prop 으로 잡혀 $attrs 에서 빠지고, 그러면 실제
// <button> 에 붙지 않는다. (그 표시는 주석 안에도 적으면 안 된다. 컴파일러가
// 그것까지 지시로 읽어 props 선언 전체를 건너뛴다.)
interface Props extends /* @vue-ignore */ ButtonHTMLAttributes {
  variant?: ButtonVariant;
  size?: ButtonSize;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  size: 'default',
  type: 'button',
  disabled: false,
  class: '',
});

const classes = computed(() =>
  cn(buttonVariants({ variant: props.variant, size: props.size }), props.class)
);
</script>

<template>
  <button :type="type" :disabled="disabled" :class="classes">
    <slot />
  </button>
</template>
