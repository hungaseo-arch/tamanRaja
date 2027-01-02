<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import { AlertCircle, CheckCircle2 } from 'lucide-vue-next';
import { CHANGE_PIN_NETWORK_MESSAGE, describeChangePinError, oldPinLabel, useAuth, type PinChangeMode } from '@/composables/useAuth';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Alert from '@/components/ui/Alert.vue';
import AlertDescription from '@/components/ui/AlertDescription.vue';

/**
 * PIN 변경 폼. 계정 창의 [계정] 탭과, 임시 PIN 으로 들어온 회원에게 뜨는
 * 닫을 수 없는 변경 창이 함께 쓴다. 입력값은 이 컴포넌트 안에만 있고 어디에도
 * 남기지 않는다 — 부모는 key 를 바꿔 새로 그리는 것으로 비운다.
 */
interface Props {
  /** temporary : 임시 PIN 으로 들어온 회원. 칸 이름이 "임시 PIN" 이 되고 오류 안내가 붙는다. */
  mode?: PinChangeMode;
}

const props = withDefaults(defineProps<Props>(), { mode: 'normal' });
const oldLabel = computed(() => oldPinLabel(props.mode));
const emit = defineEmits<{ (e: 'changed'): void; (e: 'busy', value: boolean): void }>();

const { changePin } = useAuth();

const oldPin = ref('');
const newPin = ref('');
const confirmPin = ref('');
const error = ref('');
const success = ref(false);
const loading = ref(false);
// 저장 중에는 감싼 창이 닫히지 않도록 알린다. 닫히면 결과를 못 본 채 PIN 만 바뀐다.
watch(loading, (v) => emit('busy', v));
onBeforeUnmount(() => emit('busy', false));

type Field = 'old' | 'new' | 'confirm';
const errorField = ref<Field | null>(null);
type InputRef = InstanceType<typeof Input> | null;
const oldInput = ref<InputRef>(null);
const newInput = ref<InputRef>(null);
const confirmInput = ref<InputRef>(null);
const inputs = { old: oldInput, new: newInput, confirm: confirmInput };
// 계정 창과 강제 변경 창이 같은 화면에 그려질 수 있어 id 는 인스턴스마다 만든다.
const uid = useId();
const ids = { old: `${uid}-old`, new: `${uid}-new`, confirm: `${uid}-confirm`, rule: `${uid}-rule` };
const ERROR_ID = `${uid}-error`;
const describedBy = (field: Field): string =>
  errorField.value === field ? `${ERROR_ID} ${ids.rule}` : ids.rule;

async function fail(field: Field, message: string): Promise<void> {
  error.value = message;
  errorField.value = field;
  await nextTick();
  inputs[field].value?.focus();
}

function onlyDigits(v: string): string {
  // 새로 입력을 시작하면 지난 성공 안내는 내린다.
  success.value = false;
  return v.replace(/\D/g, '').slice(0, 4);
}

async function handleSubmit(e: Event): Promise<void> {
  e.preventDefault();
  error.value = '';
  errorField.value = null;
  success.value = false;

  if (oldPin.value.length !== 4) {
    await fail('old', `${oldLabel.value} 4자리 입력 필요`);
    return;
  }
  if (newPin.value.length !== 4) {
    await fail('new', '새 PIN 4자리 입력 필요');
    return;
  }
  if (confirmPin.value.length !== 4) {
    await fail('confirm', '새 PIN 확인 4자리 입력 필요');
    return;
  }
  if (newPin.value !== confirmPin.value) {
    await fail('confirm', '새 PIN과 확인 PIN이 다름');
    return;
  }

  loading.value = true;
  try {
    // 기존 PIN 대조·동일성·쉬운 PIN 검사 모두 서버(change_pin RPC)가 판정한다.
    const result = await changePin(oldPin.value, newPin.value);
    if (result.ok) {
      success.value = true;
      oldPin.value = '';
      newPin.value = '';
      confirmPin.value = '';
      // 성공 안내는 다음 입력을 시작할 때까지 남긴다. 5초 뒤 사라지면 확인 전에 놓친다.
      emit('changed');
    } else {
      // 서버에 닿지 못했거나 서버 오류면 입력 칸 잘못이 아니다. 칸을 빨갛게 하지 않고
      // 입력도 그대로 둔다.
      if (result.reason === 'network' || result.reason === 'error') {
        error.value = describeChangePinError(result, props.mode);
        errorField.value = null;
        return;
      }
      const field: Field = result.reason === 'same' || result.reason === 'weak' ? 'new' : 'old';
      await fail(field, describeChangePinError(result, props.mode));
    }
  } catch {
    // 서버에 닿지 못했다. PIN 은 바뀌지 않았으니 입력을 그대로 두고 다시 누르게 한다.
    error.value = CHANGE_PIN_NETWORK_MESSAGE;
    errorField.value = null;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <form class="space-y-4" @submit="handleSubmit">
    <p :id="ids.rule" class="text-sm text-muted-foreground">본인만 아는 4자리 · 1111, 1234 같은 쉬운 숫자는 불가</p>
    <div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <Label :for="ids.old" class="sm:w-28 shrink-0 sm:text-right whitespace-nowrap">{{ oldLabel }}</Label>
      <Input
        :id="ids.old"
        ref="oldInput"
        type="password"
        autocomplete="current-password"
        :ariaInvalid="errorField === 'old'"
        :ariaDescribedby="describedBy('old')"
        inputmode="numeric"
        :maxlength="4"
        :model-value="oldPin"
        class="w-full sm:w-40" placeholder="4자리 숫자"
        @update:model-value="(v: string) => (oldPin = onlyDigits(v))"
      />
    </div>

    <div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <Label :for="ids.new" class="sm:w-28 shrink-0 sm:text-right whitespace-nowrap">새 PIN</Label>
      <Input
        :id="ids.new"
        ref="newInput"
        type="password"
        autocomplete="new-password"
        :ariaInvalid="errorField === 'new'"
        :ariaDescribedby="describedBy('new')"
        inputmode="numeric"
        :maxlength="4"
        :model-value="newPin"
        class="w-full sm:w-40" placeholder="4자리 숫자"
        @update:model-value="(v: string) => (newPin = onlyDigits(v))"
      />
    </div>

    <div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <Label :for="ids.confirm" class="sm:w-28 shrink-0 sm:text-right whitespace-nowrap">새 PIN 확인</Label>
      <Input
        :id="ids.confirm"
        ref="confirmInput"
        type="password"
        autocomplete="new-password"
        :ariaInvalid="errorField === 'confirm'"
        :ariaDescribedby="describedBy('confirm')"
        inputmode="numeric"
        :maxlength="4"
        :model-value="confirmPin"
        class="w-full sm:w-40" placeholder="4자리 숫자 확인"
        @update:model-value="(v: string) => (confirmPin = onlyDigits(v))"
      />
    </div>

    <div v-if="error" :id="ERROR_ID">
      <Alert variant="destructive">
        <AlertCircle class="h-4 w-4" />
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>
    </div>

    <Alert v-if="success" class="border-primary bg-primary/10">
      <CheckCircle2 class="h-4 w-4 text-primary-strong" />
      <AlertDescription class="text-primary-strong">PIN 변경 완료 · 다음 로그인부터 새 PIN 사용 · 다른 기기는 로그아웃됨</AlertDescription>
    </Alert>

    <Button type="submit" class="w-full" :disabled="loading">
      {{ loading ? '저장 중…' : 'PIN 변경' }}
    </Button>
  </form>
</template>
