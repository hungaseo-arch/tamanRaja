<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { RefreshCw } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import { errorCause } from '@/lib/errors';

// 불러오는 중 / 실패 / 내용 없음 을 한 곳에서 같은 모양으로 그린다.
// 화면마다 제각각 문구를 두면 어떤 화면은 아무 말도 없이 비어 보인다.
interface Props {
  loading?: boolean;
  /** 실패 사유. 사용자에게 그대로 보여주므로 서버 메시지를 넣어도 된다. */
  error?: string | null;
  /** 불러오기는 끝났는데 보여줄 내용이 없는 경우 */
  empty?: boolean;
  /** 무엇을 불러오는지. "연간 랭킹" → "연간 랭킹을 불러오는 중" */
  label?: string;
  /** 로딩 중 그릴 표 골격 줄 수. 0 이면 문구만 (표가 아닌 화면). */
  skeletonRows?: number;
  emptyTitle?: string;
  /** 비어 있을 때 다음에 무엇을 하면 되는지 알려준다. */
  emptyHint?: string;
  /** 로딩·오류·빈 상태 화면에만 붙는 여백 클래스. 정상일 때는 슬롯만 나가므로
      여기에 준 클래스가 페이지 레이아웃을 건드리지 않는다. */
  containerClass?: string;
}

const props = defineProps<Props>();

// 정상일 때 내보내는 것은 슬롯뿐이라 루트 엘리먼트가 없다. 물려받은 속성을
// 그대로 두면 Vue 가 "붙일 곳이 없다"고 경고한다. 여백은 containerClass 로 받는다.
defineOptions({ inheritAttrs: false });

const emit = defineEmits<{ retry: [] }>();

// 다시 시도를 누르면 그 버튼은 로딩 블록으로 바뀌며 사라진다. 그대로 두면 키보드·
// 화면 낭독기 초점이 문서 맨 앞(body)으로 떨어지므로, 누른 직후에는 로딩 블록에
// 초점을 두고, 다시 실패하면 새로 그려진 다시 시도 버튼으로 돌려준다.
// 성공하면 내용(슬롯)이 그 자리에 오고 초점은 강제로 옮기지 않는다.
const loadingEl = ref<HTMLElement | null>(null);
const retryWrap = ref<HTMLElement | null>(null);
let retryPending = false;

const loadingText = computed(() => (props.label ? `${props.label} 불러오는 중` : '불러오는 중'));
const errorTitle = computed(() => (props.label ? `${props.label} 불러오기 실패` : '불러오기 실패'));
/** 로딩이 오류를 덮으므로 낭독도 로딩 중에는 오류를 말하지 않는다. */
const showError = computed(() => !props.loading && !!props.error);

function onRetry() {
  retryPending = true;
  emit('retry');
}

watch(
  () => [props.loading, props.error] as const,
  async ([loading, error]) => {
    if (!retryPending) return;
    await nextTick();
    if (loading) {
      loadingEl.value?.focus();
      return;
    }
    retryPending = false;
    if (error) retryWrap.value?.querySelector('button')?.focus();
  },
);
</script>

<template>
  <!-- 늘 있는 라이브 틀 : 일부 낭독기(iOS VoiceOver·구형 NVDA)는 나중에 삽입된 role=status·alert 를
       읽지 않는다. 틀은 상태와 상관없이 늘 두고 안의 내용만 바꾼다. 비어 있으면 sr-only 로 자리 차지 없음. -->
  <!-- 로딩이 오류를 덮는다. 다시 시도를 누른 직후에는 이전 오류가 아니라
       "다시 불러오는 중"이 보여야 누른 게 먹혔는지 알 수 있다. -->
  <div role="status" aria-live="polite" aria-atomic="true" class="empty:sr-only">
    <div
      v-if="props.loading"
      ref="loadingEl"
      tabindex="-1"
      :class="['py-6 focus:outline-none', props.containerClass]"
    >
      <span class="sr-only">{{ loadingText }}</span>
      <template v-if="props.skeletonRows">
        <!-- 표 골격. 화면 전체를 문구로 덮으면 내용이 도착할 때 레이아웃이 튄다. -->
        <div class="space-y-2" aria-hidden="true">
          <div class="h-9 rounded bg-muted animate-pulse" />
          <div
            v-for="i in props.skeletonRows"
            :key="i"
            class="h-8 rounded bg-muted/60 animate-pulse"
            :style="{ animationDelay: `${i * 60}ms` }"
          />
        </div>
      </template>
      <!-- 낭독은 위 sr-only 한 번으로. 보이는 문구까지 읽으면 같은 말을 두 번 듣는다. -->
      <p v-else class="text-center text-muted-foreground animate-pulse py-8" aria-hidden="true">
        {{ loadingText }}…
      </p>
    </div>
  </div>

  <!-- 오류 낭독 전용 틀. 다시 시도 버튼은 이 틀 밖(아래 보이는 블록)에 두어 버튼 이름까지
       알림으로 읽히지 않게 한다. 보이는 제목·원인은 같은 말이 두 번 읽히지 않도록 aria-hidden. -->
  <div role="alert" aria-atomic="true" class="sr-only">
    <template v-if="showError">{{ errorTitle }} · {{ errorCause(props.error!) }}</template>
  </div>

  <!-- 로딩 블록은 위 status 틀 안에 있다. 로딩 중에는 오류·빈 상태·내용 모두 내지 않는다. -->
  <template v-if="props.loading" />

  <div
    v-else-if="props.error"
    :class="['flex flex-col items-center justify-center gap-3 py-10 px-4 text-center', props.containerClass]"
  >
    <p class="font-medium text-foreground" aria-hidden="true">{{ errorTitle }}</p>
    <!-- 원인을 감추지 않는다. "오류가 발생했습니다"만 보면 기다려야 할지
         새로고침해야 할지 판단할 수가 없다. 제목이 이미 "불러오기 실패"라고 말하므로
         오류 문구 앞의 같은 접두는 떼고 원인·조치만 남긴다(errorCause). -->
    <p class="text-sm text-destructive wrap-break-word max-w-md" aria-hidden="true">{{ errorCause(props.error) }}</p>
    <div ref="retryWrap">
      <Button variant="outline" size="sm" class="gap-1.5" @click="onRetry">
        <RefreshCw class="w-4 h-4" aria-hidden="true" />
        다시 시도
      </Button>
    </div>
  </div>

  <div
    v-else-if="props.empty"
    :class="['flex flex-col items-center justify-center gap-1.5 py-10 px-4 text-center', props.containerClass]"
  >
    <p class="text-muted-foreground">{{ props.emptyTitle ?? '표시할 기록 없음' }}</p>
    <p v-if="props.emptyHint" class="text-sm text-muted-foreground">{{ props.emptyHint }}</p>
    <slot name="empty-action" />
  </div>

  <slot v-else />
</template>
