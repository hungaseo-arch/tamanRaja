<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import Layout from '@/components/Layout.vue';
import LoginModal from '@/components/LoginModal.vue';
import PinChangeForm from '@/components/PinChangeForm.vue';
import Dialog from '@/components/ui/Dialog.vue';
import DialogTitle from '@/components/ui/DialogTitle.vue';
import Button from '@/components/ui/Button.vue';
import Toaster from '@/components/ui/Toaster.vue';
import AsyncState from '@/components/ui/AsyncState.vue';
import { loadData, loadMembers, clearData, dataLoading, dataInitialized, dataError, getMonthlyData, getAttendanceMonth, canAnswerAttendance } from '@/data';
import { useAuth } from '@/composables/useAuth';
import { useIdleLogout } from '@/composables/useIdleLogout';
import { setSessionEndReason } from '@/lib/session';
import { useAttendance } from '@/composables/useAttendance';
import { useToast } from '@/composables/useToast';
import { ROUTE_PATHS } from '@/lib';
import { formatYearMonth } from '@/lib/format';
import { loginRoute } from '@/router';

const router = useRouter();
const route = useRoute();
const { currentMember, isLoggedIn, revalidate, logout } = useAuth();
const { setAttendance, getAttendance } = useAttendance();
const { toast } = useToast();

// 헤더의 계정 버튼으로 연 경우. 주소로 연 경우(#/attendance)는 아래 modalOpen 이
// 따로 본다.
const loginModalOpen = ref(false);
const savingAttendance = ref(false);

function openLoginModal(): void {
  loginModalOpen.value = true;
}

// 참석 확인 창은 계정 창과 하나로 합쳤다. #/attendance 주소는 그대로 살아 있어
// (단톡방 링크·뒤로가기) 그 주소면 창이 열린다. ref 로만 들고 있으면 뒤로가기를
// 눌러도 창이 남고, 링크로 들어온 사람에게는 창이 열리지 않는다.
const modalOpen = computed({
  get: () => loginModalOpen.value || route.path === ROUTE_PATHS.ATTENDANCE,
  set: (open: boolean) => {
    loginModalOpen.value = open;
    if (!open && route.path === ROUTE_PATHS.ATTENDANCE) closeAttendance();
  },
});

// 이 앱 안에서 열었으면 뒤로가기가 곧 닫기다. 링크를 눌러 바로 들어온 경우엔
// 돌아갈 곳이 없으므로 그 달 기록으로 바꿔 준다.
function closeAttendance(): void {
  if (window.history.state?.back) router.back();
  else router.replace({ path: ROUTE_PATHS.MONTHLY, query: { month: attendanceYM.value } });
}

// 참석을 받는 달. 월간 표에서 본인 줄을 눌러 열면 주소(?month=)에 그 달이
// 실려 온다. 없거나 이미 지난 달이면 기본 대상 달(이번 달 모임이 아직이면
// 이번 달, 끝났으면 다음 달)이다. MEETINGS 가 불러와지면 다시 계산된다.
const attendanceYM = computed(() => {
  const month = route.path === ROUTE_PATHS.ATTENDANCE ? route.query.month : undefined;
  return typeof month === 'string' && canAnswerAttendance(month) ? month : getAttendanceMonth();
});

const attendanceMemberData = computed(() => {
  if (!currentMember.value) return null;
  return getMonthlyData(attendanceYM.value).find((d) => d.member_id === currentMember.value!.id) ?? null;
});

// 응답 기록이 없으면 undefined 를 그대로 넘긴다 (참석 패널이 '미응답' 으로 구분해 보여 준다).
const attendanceAttended = computed((): boolean | null | undefined => {
  if (!currentMember.value) return undefined;
  const saved = getAttendance(attendanceYM.value)[currentMember.value.id];
  if (saved !== undefined) return saved;
  return attendanceMemberData.value?.attended;
});

const ATTENDANCE_LABEL: Record<string, string> = { true: '참석', false: '불참', null: '미정' };

// 헤더 계정 버튼에 보일 응답 상태. 기록이 없으면 '미응답'.
// 데이터를 받기 전(또는 받기 실패)에는 기록이 비어 있어 응답한 회원도 '미응답'으로 보이므로
// 상태를 넘기지 않는다 — 헤더는 "참석 응답"만 표시한다.
const attendanceStatus = computed(() =>
  currentMember.value && dataInitialized.value
    ? (ATTENDANCE_LABEL[String(attendanceAttended.value)] ?? '미응답')
    : undefined
);

// 헤더 계정 버튼의 읽는 이름에 붙일 대상 달('1월'). 상태와 같이 데이터를 받은 뒤에만 정한다.
const attendanceMonthLabel = computed(() =>
  attendanceStatus.value ? `${Number(attendanceYM.value.slice(5, 7))}월` : undefined
);

// 저장이 끝나기 전에는 창을 닫지 않는다. 실패하면 창이 그대로 열려 있어
// 사유를 보고 바로 다시 누를 수 있다.
async function handleSaveAttendance(attended: boolean | null): Promise<void> {
  if (!currentMember.value || savingAttendance.value) return;
  savingAttendance.value = true;
  const result = await setAttendance(attendanceYM.value, currentMember.value.id, attended);

  if (!result.ok) {
    savingAttendance.value = false;
    // 참석 창이 열려 있어 이 토스트는 그 창 안에 그려진다(useToast host · aria-modal 밖은 낭독·Tab 불가).
    toast({
      title: '저장 실패',
      // 화면 값은 setAttendance 안에서 이미 원래대로 돌아갔다.
      description: result.message ?? '네트워크 상태 확인 후 다시 시도',
      variant: 'destructive',
    });
    return;
  }

  // 알림에 쓸 달은 다시 읽기 전에 잡아 둔다(loadData 가 대상 달을 바꿀 수 있다).
  const savedLabel = `${formatYearMonth(attendanceYM.value)} ${ATTENDANCE_LABEL[String(attended)]}으로 저장`;

  // 전체 페이지 리로드 대신 데이터만 다시 읽는다 (번들 재다운로드·세션 재검증 회피).
  // 다시 읽는 동안에도 저장 중으로 둔다 — 버튼이 먼저 풀리면 같은 응답을 또 누르게 된다.
  await loadData();
  savingAttendance.value = false;
  loginModalOpen.value = false;
  // 완료 알림은 창이 닫힌 뒤에 띄운다. 먼저 띄우면 느린 망에서 '저장 완료'와 저장 중으로
  // 잠긴 창이 함께 보인다.
  toast({ title: '저장 완료', description: savedLabel });
  // 참석 확인 주소(링크로 연 창)에서 저장했으면 그 달 월간 기록으로 바꾼다.
  // push 가 아니라 replace — 뒤로가기로 확인 창이 다시 열리면 저장이 안 된 줄 알고
  // 또 누르게 된다. 계정 버튼으로 연 창이면 보던 화면(랭킹·나의 기록)에 그대로 둔다.
  if (route.path === ROUTE_PATHS.ATTENDANCE) {
    router.replace({ path: ROUTE_PATHS.MONTHLY, query: { month: attendanceYM.value } });
  }
}

// 임시 PIN(관리자가 새로 만들었거나 초기화한 PIN, 또는 옛 공통 기본값)으로
// 들어온 회원은 PIN 을 바꾸기 전까지 이 창을 닫을 수 없다. 서버가 세션마다
// must_change 를 알려주므로 새로고침해도 다시 뜬다. 공용 기기에서 남의 계정을
// 열어 둔 채 떠나지 않도록 로그아웃만은 열어 둔다.
const mustChangePin = computed(() => isLoggedIn.value && currentMember.value?.mustChange === true);

// 강제 PIN 변경 저장 중에는 로그아웃을 막는다. 저장 결과를 못 본 채 나가지 않게.
const forcedPinSaving = ref(false);

async function logoutFromPinChange(): Promise<void> {
  await logout();
  router.replace(ROUTE_PATHS.HOME);
}

function onForcedPinChanged(): void {
  toast({ title: 'PIN 변경 완료', description: '다음 로그인부터 새 PIN 사용 · 다른 기기는 로그아웃됨' });
}

// 일정 시간(회원 3시간, 관리자 30분) 아무 조작이 없으면 스스로 로그아웃한다. 라운드 중 스코어를 보다
// 자리를 뜬 기기가 그대로 열려 있지 않게 하려는 것이라, "이 기기에서 로그인
// 유지"를 켠 경우에도 똑같이 걸린다. 서버도 같은 규칙을 갖고 있고(P6-1),
// 안내는 토스트가 아니라 로그인 화면 한 곳에서 한다 — 앱을 다시 열었을 때
// 유휴로 끊긴 경우와 같은 자리·같은 문구다. 사유는 로그아웃 뒤에 남긴다. 그동안
// 아래 감시가 먼저 홈으로 보내지 않도록 표시해 둔다. 안내 시간이 역할마다
// 달라 역할도 함께 남긴다.
let idleLoggingOut = false;
useIdleLogout(async () => {
  idleLoggingOut = true;
  const role = currentMember.value?.role;
  try {
    await logout('idle');
    setSessionEndReason('idle', role);
  } finally {
    idleLoggingOut = false;
  }
  // 다시 로그인하면 보던 화면으로 돌아가도록 주소를 남긴다.
  router.replace(loginRoute(route.fullPath));
});

// 로그인 전에는 members(id, name) 만 가져온다. 나머지 테이블은 세션이 생긴
// 뒤에야 요청한다 — 서버 RLS 도 같은 규칙으로 막는다. (P1-2)
// 한 번 불러온 데이터는 모듈 스코프 배열에 남으므로 탭·월을 바꿔도 재요청이
// 없다. 갱신은 저장 직후 loadData() 를 다시 부를 때만 일어난다.
//
// 로그인 상태가 끝나면(본인 로그아웃·유휴·서버 폐기) 어느 화면에 있든 홈으로
// 보낸다. 보호 화면에 남겨 두면 데이터가 빈 표와 헤더의 "로그인" 버튼만 보여
// 무슨 일인지 알 수 없다. 사유는 그 전에 session 에 남아 로그인 화면이 보여 준다.
watch(isLoggedIn, (loggedIn) => {
  if (loggedIn) {
    loadData();
    return;
  }
  clearData();
  loginModalOpen.value = false;
  if (!idleLoggingOut && route.path !== ROUTE_PATHS.HOME) router.replace(loginRoute(route.fullPath));
});

onMounted(async () => {
  // 저장된 토큰이 서버에서도 유효한지 먼저 확인한다. 만료·폐기된 세션으로
  // 로그인된 것처럼 보이는 상태를 막는다.
  await revalidate();
  if (isLoggedIn.value) loadData();
  else loadMembers();
});
</script>

<template>
  <!-- 홈(로그인) 페이지는 Layout 없이 렌더링 -->
  <RouterView v-if="route.path === ROUTE_PATHS.HOME" />

  <Layout v-else :on-login-click="openLoginModal" :attendance-status="attendanceStatus" :attendance-month-label="attendanceMonthLabel">
    <!-- 초기화 전에만 로딩·오류를 그린다. 저장 후 백그라운드 리로드 때는
         이미 화면에 표가 있으므로 갈아엎지 않는다. -->
    <AsyncState
      container-class="container mx-auto px-4 py-4 max-w-5xl"
      :loading="!dataInitialized && dataLoading"
      :error="!dataInitialized ? dataError : null"
      label="기록"
      :skeleton-rows="8"
      @retry="loadData()"
    >
      <RouterView />
    </AsyncState>
  </Layout>

  <LoginModal
    v-model:open="modalOpen"
    :attendance-year-month="attendanceYM"
    :attendance-attended="attendanceAttended"
    :saving-attendance="savingAttendance"
    @save-attendance="handleSaveAttendance"
  />
  <Dialog
    :open="mustChangePin"
    :dismissible="false"
    label="처음 쓰는 PIN 정하기"
    content-class="sm:max-w-sm"
  >
    <div class="w-full space-y-4">
      <DialogTitle class="mb-0">처음 쓰는 PIN 정하기</DialogTitle>
      <!-- 신규 회원·PIN 초기화 회원이 임시 PIN 으로 처음 들어왔을 때의 안내. -->
      <div class="rounded-md bg-muted px-3 py-2 text-sm space-y-1">
        <p class="font-medium">임시 PIN으로 로그인한 상태</p>
        <ul class="list-disc pl-4 text-muted-foreground space-y-0.5">
          <li>임시 PIN은 관리자에게 받은 4자리</li>
          <li>본인만 아는 새 4자리로 변경 후 이용 가능</li>
          <li>PIN 분실 시 관리자에게 초기화 요청</li>
        </ul>
      </div>
      <PinChangeForm mode="temporary" @changed="onForcedPinChanged" @busy="(v: boolean) => (forcedPinSaving = v)" />
      <div class="border-t border-border pt-3">
        <Button variant="ghost" size="sm" class="w-full" :disabled="forcedPinSaving" @click="logoutFromPinChange">
          나중에 바꾸기 (로그아웃)
        </Button>
      </div>
    </div>
  </Dialog>
  <Toaster :tab-bar="route.path !== ROUTE_PATHS.HOME" />
</template>
