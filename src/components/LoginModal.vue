<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { LogOut } from 'lucide-vue-next';
import { useAuth } from '@/composables/useAuth';
import { ROUTE_PATHS } from '@/lib';
import Dialog from '@/components/ui/Dialog.vue';
import DialogTitle from '@/components/ui/DialogTitle.vue';
import Button from '@/components/ui/Button.vue';
import Tabs from '@/components/ui/Tabs.vue';
import TabsList from '@/components/ui/TabsList.vue';
import TabsTrigger from '@/components/ui/TabsTrigger.vue';
import TabsContent from '@/components/ui/TabsContent.vue';
import AttendancePanel from '@/components/AttendancePanel.vue';
import PinChangeForm from '@/components/PinChangeForm.vue';
import LoginForm from '@/components/LoginForm.vue';

/**
 * 로그인 전에는 로그인 폼, 로그인 뒤에는 [참석 확인]·[PIN 변경] 두 탭을 가진 창.
 * 참석 확인은 예전에 따로 있던 창이자 메뉴였는데, 어차피 본인 계정으로 하는
 * 일이라 헤더의 계정 버튼 하나 아래로 모았다.
 */
interface Props {
  open: boolean;
  /** 참석 확인 대상 달. 계산은 App 이 한다 (getAttendanceMonth). */
  attendanceYearMonth: string;
  attendanceAttended: boolean | null | undefined;
  /** App 이 서버에 참석 여부를 보내는 중 */
  savingAttendance?: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
  (e: 'save-attendance', attended: boolean | null): void;
}>();

const { logout, isLoggedIn, currentMember } = useAuth();
const router = useRouter();
const route = useRoute();

const loginForm = ref<InstanceType<typeof LoginForm> | null>(null);

// PIN 변경 폼은 PinChangeForm 이 들고 있다. 창을 닫을 때 key 를 바꿔 입력값을 비운다.
const pinFormKey = ref(0);
// PIN 변경 저장 중에는 창을 닫지 않는다 (참석 저장과 같은 처리).
const pinSaving = ref(false);

const isOpen = computed({
  get: () => props.open,
  set: (v: boolean) => emit('update:open', v),
});

function resetState(): void {
  loginForm.value?.reset();
  pinFormKey.value++;
}

// 계정 창을 열 때 먼저 보이는 것은 참석 확인이다. PIN 변경·로그아웃보다
// 훨씬 자주 하는 일이고, 예전에 메뉴에 따로 있던 것도 그래서였다.
const tab = ref<'attendance' | 'pin'>('attendance');

watch(isOpen, (v) => {
  if (v) tab.value = 'attendance';
  else resetState();
});

// 로그인 전에 이 창이 열리는 곳은 사실상 없는 주소(404) 화면뿐이다. 다른
// 보호 화면은 라우터가 먼저 로그인 화면으로 보낸다. 거기서 로그인했으면
// 404 에 남겨 두지 않고 월간 기록으로 보낸다.
function onLoginSuccess(): void {
  isOpen.value = false;
  if (route.name === 'not-found') router.replace(ROUTE_PATHS.MONTHLY);
}

// 로그아웃은 헤더가 아니라 이 창에 있다. 헤더 아이콘을 하나로 줄이면서 옮겨
// 온 것으로, 하는 일은 그대로다. 세션을 지우고 로그인 화면으로 보낸다.
async function handleLogout(): Promise<void> {
  isOpen.value = false;
  await logout();
  router.push(ROUTE_PATHS.HOME);
}

// 참석 저장·PIN 저장 중에는 창 닫기·로그아웃을 막는다 (저장 결과를 못 보고 닫히지 않게)
const dialogBusy = computed(() => !!props.savingAttendance || pinSaving.value);
</script>

<template>
  <Dialog v-model:open="isOpen" content-class="sm:max-w-sm" :close-on-outside="false" :busy="dialogBusy" :label="isLoggedIn ? '계정' : '로그인'">
    <!-- 로그인 상태 → 이름 줄(로그아웃) + [참석 확인] / [PIN 변경]
         로그아웃은 탭 밖 이름 줄에 둔다. 창은 늘 참석 확인 탭으로 열리므로,
         PIN 변경 탭 안에 두면 로그아웃하려고 탭을 한 번 더 눌러야 했다. -->
    <div v-if="isLoggedIn" class="w-full space-y-4">
      <!-- 이름과 로그아웃은 왼쪽에 묶고, 오른쪽 끝은 닫기(X) 하나만 둔다.
           pr-12: 닫기 버튼(44px) 아래로 파고들지 않게 비운다.
           로그아웃은 툴바가 아니라 창 안 주요 동작이라 모바일 44px(size sm). -->
      <div class="flex items-center gap-3 pr-12">
        <p class="min-w-0 truncate text-lg font-bold">{{ currentMember?.name }} 님</p>
        <Button variant="outline" size="sm" class="shrink-0 gap-1.5" :disabled="dialogBusy" @click="handleLogout">
          <LogOut class="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          로그아웃
        </Button>
      </div>

      <Tabs v-model="tab">
        <TabsList class="grid w-full grid-cols-2">
          <TabsTrigger value="attendance">참석 확인</TabsTrigger>
          <TabsTrigger value="pin">PIN 변경</TabsTrigger>
        </TabsList>

        <TabsContent value="attendance" class="pt-3">
          <!-- 참석은 본인 것만 다루므로 세션 회원이 있어야 그린다. -->
          <AttendancePanel
            v-if="currentMember"
            :member="currentMember"
            :year-month="attendanceYearMonth"
            :current-attended="attendanceAttended"
            :saving="savingAttendance"
            @save="(attended: boolean | null) => emit('save-attendance', attended)"
            @cancel="!dialogBusy && (isOpen = false)"
          />
        </TabsContent>

        <TabsContent value="pin" class="pt-3">
          <PinChangeForm :key="pinFormKey" @busy="(v: boolean) => (pinSaving = v)" />
        </TabsContent>
      </Tabs>
    </div>

    <!-- 비로그인 → 로그인 폼 -->
    <LoginForm v-else ref="loginForm" @success="onLoginSuccess">
      <template #title><DialogTitle class="mb-0">로그인</DialogTitle></template>
    </LoginForm>
  </Dialog>
</template>
