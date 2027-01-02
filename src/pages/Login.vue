<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/composables/useAuth';
import { loadMembers } from '@/data';
import { afterLoginPath } from '@/router';
import { consumeSessionEndReason, describeSessionEnd } from '@/lib/session';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import LoginForm from '@/components/LoginForm.vue';
import logoUrl from '@/assets/logo.svg';

const router = useRouter();
const route = useRoute();
const { isLoggedIn } = useAuth();

// 앱을 다시 열었을 때 왜 로그인 화면인지 알려 준다 (유휴·만료·서버 해제). 한 번만 보인다.
const sessionEnd = consumeSessionEndReason();
const notice = ref(sessionEnd ? describeSessionEnd(sessionEnd.reason, sessionEnd.role) : '');

onMounted(() => {
  if (isLoggedIn.value) router.replace(afterLoginPath(route.query.redirect));
  // 로그인 화면이 필요로 하는 유일한 조회. 이미 채워져 있으면 아무것도 안 한다.
  else loadMembers();
});

// 링크로 들어왔다가 로그인하게 된 경우 보던 화면으로 돌아간다 (?redirect=).
// replace — 뒤로가기로 로그인 화면이 다시 나오지 않게 한다.
function onSuccess(): void {
  router.replace(afterLoginPath(route.query.redirect));
}
</script>

<template>
  <!-- 이 화면은 Layout 을 거치지 않고 그려지므로 main 랜드마크를 여기서 준다.
       없으면 화면 낭독기가 "본문으로 건너뛰기"를 할 곳이 없다. (P2-1) -->
  <main class="flex flex-col items-center justify-center min-h-dvh px-4 py-10">
    <div class="w-full max-w-sm space-y-6">
      <div class="text-center space-y-2">
        <img :src="logoUrl" alt="" class="mx-auto h-20 w-20" width="80" height="80" />
        <h1 class="text-2xl font-bold text-foreground">따만라자 골프모임</h1>
        <p class="text-sm text-muted-foreground">로그인 후 기록 확인</p>
      </div>

      <Card>
        <CardContent class="pt-6">
          <LoginForm :notice="notice" @success="onSuccess" />
        </CardContent>
      </Card>

    </div>
  </main>
</template>
