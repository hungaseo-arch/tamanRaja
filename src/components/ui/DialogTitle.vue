<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted } from 'vue';
import { cn } from '@/lib/utils';
import { DIALOG_TITLE_KEY } from './dialogStack';

/**
 * 모달 제목. 모든 모달이 같은 크기(18px)·굵기·간격을 쓴다.
 * pr-12: Dialog 오른쪽 위 닫기 버튼(44px) 아래로 글자가 파고들지 않게 비운다.
 * 감싼 Dialog 의 이름(aria-labelledby)이 된다 — 보이는 제목과 낭독 이름이 같다.
 */
interface Props { class?: string }
const props = defineProps<Props>();

const link = inject(DIALOG_TITLE_KEY, null);
onMounted(() => link?.register());
onBeforeUnmount(() => link?.unregister());
</script>

<template>
  <h2 :id="link?.id" :class="cn('mb-4 pr-12 text-lg font-bold leading-snug', props.class)">
    <slot />
  </h2>
</template>
