<script setup lang="ts">
import { useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import { ROUTE_PATHS } from '@/lib';
import { useAuth } from '@/composables/useAuth';
import logoUrl from '@/assets/logo.svg';

const router = useRouter();
const { isLoggedIn } = useAuth();

function goHome(): void {
  router.replace(isLoggedIn.value ? ROUTE_PATHS.MONTHLY : ROUTE_PATHS.HOME);
}
</script>

<template>
  <div class="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
    <img :src="logoUrl" alt="" class="h-16 w-16" width="64" height="64" />
    <h1 class="text-2xl font-bold text-foreground">페이지 없음</h1>
    <p class="text-sm text-muted-foreground">
      없는 주소 또는 옮겨진 주소
    </p>
    <Button variant="default" size="sm" @click="goHome">
      {{ isLoggedIn ? '월간 기록으로' : '로그인 화면으로' }}
    </Button>
  </div>
</template>
