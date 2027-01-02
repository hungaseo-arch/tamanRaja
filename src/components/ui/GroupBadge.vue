<script setup lang="ts">
import Badge from '@/components/ui/Badge.vue';
import { cn } from '@/lib/utils';

/**
 * 결과조 배지. 월간 표·좁은 폭 결과 칸·상세 창·내 상태 줄이 같은 모양을 쓴다.
 * 1등조는 group-first 바탕 + 전용 전경 토큰, 2등조는 secondary 다. 색을 바꿀 때는 여기 한 곳만 고친다.
 */
interface Props {
  group: string;
  class?: string;
}
const props = defineProps<Props>();
</script>

<template>
  <Badge
    v-if="props.group === '1등조'"
    :class="cn('bg-group-first text-group-first-foreground border-0', props.class)"
  >1등조</Badge>
  <Badge v-else variant="secondary" :class="props.class">{{ props.group }}</Badge>
</template>
