<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue';
import { AlertCircle, Eye, EyeOff, Info } from 'lucide-vue-next';
import { describeLoginError, useAuth } from '@/composables/useAuth';
import { MEMBERS, dataError, isDormantNow, loadMembers, membersLoading } from '@/data';
import { idleTimeoutLabel } from '@/lib/session';
import { pinResetContactLabel } from '@/lib/contacts';
import Select from '@/components/ui/Select.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Checkbox from '@/components/ui/Checkbox.vue';
import Alert from '@/components/ui/Alert.vue';
import AlertDescription from '@/components/ui/AlertDescription.vue';

/**
 * 로그인 폼. 로그인 화면(Login.vue)과 계정 창(LoginModal.vue)이 함께 쓴다.
 * 두 곳에 같은 폼을 따로 두었을 때 한쪽만 고쳐지고 id 가 겹쳤다.
 * id 는 useId 로 인스턴스마다 만든다.
 */

interface Props {
  /** 폼 위에 보일 안내 (자동 로그아웃 사유 등). 비어 있으면 숨긴다. */
  notice?: string;
}

defineProps<Props>();
const emit = defineEmits<{ (e: 'success'): void }>();

const { login } = useAuth();

const uid = useId();
const ids = {
  member: `${uid}-member`,
  pin: `${uid}-pin`,
  pinHint: `${uid}-pin-hint`,
  remember: `${uid}-remember`,
  rememberHint: `${uid}-remember-hint`,
  error: `${uid}-error`,
};

const selectedMember = ref('');
const pin = ref('');
// PIN 보기. 점 네 개로는 어느 자리가 틀렸는지 알 수 없어 입력값을 잠깐 확인하게 한다.
// 기본은 가림. 값은 화면 칸에만 있고 로그·저장소에 남기지 않는다(type 만 바꾼다).
const showPin = ref(false);
const loginError = ref('');
const pinInput = ref<InstanceType<typeof Input> | null>(null);
const errorField = ref<'member' | 'pin' | null>(null);
const submitting = ref(false);
// 기본은 켜짐. 회원 대부분이 자기 휴대폰으로 들어와 매번 PIN 을 치는 수고가 더 크다.
// 공용 기기에 남는 위험은 무활동 자동 로그아웃(회원 3시간·관리자 30분)이 막고,
// 유지를 켜도 그 한도는 똑같이 걸린다. 공용 기기라면 본인이 끈다.
const remember = ref(true);
// 로그인 전에는 역할을 모른다(회원 목록에 역할이 없음). 두 한도를 함께 적는다.
const idleLabel = `회원 ${idleTimeoutLabel('member')}·관리자 ${idleTimeoutLabel('admin')}`;

// 회원 목록은 members(id, name) 만 사용한다. PIN 은 어떤 형태로도 내려오지 않는다.
const memberOptions = computed(() =>
  [...MEMBERS]
    .filter((m) => !isDormantNow(m.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    .map((m) => ({ value: m.id, label: m.name })),
);

// 회원 목록이 비어 있으면 Select 자리에 불러오는 중 / 실패 사유 + 다시 시도를 보여 준다.
const membersUnavailable = computed(() => memberOptions.value.length === 0);

function retryMembers(): void {
  dataError.value = null;
  loadMembers();
}

function onlyDigits(v: string): string {
  return v.replace(/\D/g, '').slice(0, 4);
}

function reset(): void {
  selectedMember.value = '';
  pin.value = '';
  showPin.value = false;
  loginError.value = '';
  errorField.value = null;
  submitting.value = false;
  remember.value = true;
}

defineExpose({ reset });

async function handleLogin(e: Event): Promise<void> {
  e.preventDefault();
  loginError.value = '';
  errorField.value = null;
  if (!selectedMember.value) {
    loginError.value = '회원 선택 필요';
    errorField.value = 'member';
    document.getElementById(ids.member)?.focus();
    return;
  }
  if (pin.value.length !== 4) {
    loginError.value = 'PIN 4자리 숫자 입력 필요';
    errorField.value = 'pin';
    pinInput.value?.focus();
    return;
  }

  submitting.value = true;
  // 통신·서버 오류로 끝나면 눌렀던 [로그인]이 잠겼다 풀리는 사이 초점이 문서 맨 앞으로 빠진다.
  // 값이 남아 있는 PIN 칸으로 돌려 Enter 한 번으로 다시 시도하게 한다.
  let refocusPin = false;
  try {
    const result = await login(selectedMember.value, pin.value, remember.value);
    if (result.ok) {
      reset();
      emit('success');
      return;
    }
    loginError.value = describeLoginError(result);
    // 서버에 닿지 못했거나 서버 오류면 PIN 잘못이 아니다. PIN 칸을 오류로 표시하지도,
    // 지우지도 않아 그대로 다시 누르면 된다.
    if (result.reason === 'network' || result.reason === 'error') {
      refocusPin = true;
      return;
    }
    errorField.value = 'pin';
    pin.value = '';
    await nextTick();
    pinInput.value?.focus();
  } finally {
    submitting.value = false;
    if (refocusPin) void nextTick(() => pinInput.value?.focus());
  }
}
</script>

<template>
  <form class="space-y-4" novalidate @submit="handleLogin">
    <slot name="title" />

    <Alert v-if="notice">
      <Info class="h-4 w-4" aria-hidden="true" />
      <AlertDescription>{{ notice }}</AlertDescription>
    </Alert>

    <div class="space-y-2">
      <Label :for="membersUnavailable ? undefined : ids.member">회원 선택</Label>
      <div
        v-if="membersUnavailable"
        :id="ids.member"
        class="flex min-h-11 items-center justify-between gap-2 rounded-md border border-input px-3 py-1 text-sm"
        role="status"
        tabindex="-1"
      >
        <span :class="membersLoading ? 'text-muted-foreground' : 'text-destructive'">
          {{ membersLoading ? '회원 목록 불러오는 중…' : (dataError ?? '회원 목록 없음') }}
        </span>
        <Button v-if="!membersLoading" type="button" variant="outline" size="sm" @click="retryMembers">다시 시도</Button>
      </div>
      <Select
        v-else
        :id="ids.member"
        v-model="selectedMember"
        :aria-invalid="errorField === 'member'"
        :aria-describedby="errorField === 'member' ? ids.error : undefined"
        :options="memberOptions"
        placeholder="회원 선택"
      />
    </div>

    <div class="space-y-2">
      <Label :for="ids.pin">PIN 입력</Label>
      <p :id="ids.pinHint" class="text-sm text-muted-foreground">처음이면 관리자에게 받은 임시 PIN 입력</p>
      <div class="flex items-center gap-2">
      <Input
        :id="ids.pin"
        ref="pinInput"
        :type="showPin ? 'text' : 'password'"
        autocomplete="current-password"
        :ariaInvalid="errorField === 'pin'"
        :ariaDescribedby="errorField === 'pin' ? `${ids.error} ${ids.pinHint}` : ids.pinHint"
        inputmode="numeric"
        :maxlength="4"
        :model-value="pin"
        placeholder="PIN 4자리"
        @update:model-value="(v: string) => (pin = onlyDigits(v))"
      />
      <!-- 이름이 '보기'↔'숨기기'로 바뀌므로 aria-pressed 는 두지 않는다(상태를 두 번 알리게 됨).
           보이는 글자가 낭독 이름 안에 그대로 있다(label-in-name). -->
      <Button
        type="button"
        variant="outline"
        class="shrink-0 gap-1 px-3"
        :aria-controls="ids.pin"
        :aria-label="showPin ? 'PIN 숨기기' : 'PIN 보기'"
        @click="showPin = !showPin"
      >
        <component :is="showPin ? EyeOff : Eye" class="h-4 w-4" aria-hidden="true" />
        {{ showPin ? '숨기기' : '보기' }}
      </Button>
      </div>
    </div>

    <div class="space-y-1">
      <div class="flex items-center gap-2">
        <Checkbox :id="ids.remember" v-model="remember" :described-by="ids.rememberHint" />
        <Label :for="ids.remember" class="text-sm font-normal cursor-pointer">
          이 기기에서 로그인 유지
        </Label>
      </div>
      <p :id="ids.rememberHint" class="pl-7 text-sm text-muted-foreground">
        켜도 {{ idleLabel }} 사용이 없으면 자동 로그아웃
      </p>
    </div>

    <!-- 늘 있는 알림 틀 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다(관리 화면과 같은 규칙). -->
    <div role="alert" aria-atomic="true" class="empty:sr-only">
      <div v-if="loginError" :id="ids.error">
        <Alert variant="destructive" role="none">
          <AlertCircle class="h-4 w-4" aria-hidden="true" />
          <AlertDescription>{{ loginError }}</AlertDescription>
        </Alert>
      </div>
    </div>

    <Button type="submit" class="w-full" :disabled="submitting || membersUnavailable">
      {{ submitting ? '확인 중…' : '로그인' }}
    </Button>
    <div class="text-sm text-muted-foreground text-center space-y-0.5">
      <p>PIN 분실 시 {{ pinResetContactLabel() }}에게 초기화 요청</p>
      <!-- 휴면 회원은 명단에서 빠진다. 쉬다 돌아온 회원이 이름을 못 찾고 막히지 않게 -->
      <p>명단에 이름이 없으면 휴면 상태 · 관리자에게 복귀 요청</p>
    </div>
  </form>
</template>
