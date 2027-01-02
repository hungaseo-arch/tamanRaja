<script setup lang="ts">
/**
 * 산정결과 상세 창(RowDetailDialog)의 한 줄. 왼쪽은 산식 단계 번호(①~⑨)와 항목 이름, 오른쪽은 값.
 * 번호는 버튼이다. 누르면 정책 본문 2번 섹션의 같은 단계 카드로 이동한다(부모가 창을 닫고 이동).
 * 번호가 없는 줄(요약·비교값·상태)은 DetailItem 과 같은 모양의 일반 줄이다.
 * sub 슬롯은 값 아래 보조 줄 : 그 단계에 들어간 입력값(가중 시상횟수, 참석률 등). 짧은 값 한두 개용(오른쪽 정렬).
 * note 슬롯은 줄 전체 폭 안내 문장(왼쪽 정렬) : 여러 낱말이 이어지는 상태 안내(확정 후 수정 등)를 오른쪽 정렬로 접지 않게 둔다.
 * formula 는 본문 2번 섹션 산식 한 줄(원문, 또는 정책 화면 FORMULA_STEPS 의 창 전용 문구 detailFormula). 창을 닫지 않고 값과 산식을 같이 대조하게 줄 아래에 둔다.
 * 번호 없는 줄은 번호 원 폭만큼 빈 자리를 두어 모든 줄의 라벨이 같은 세로선에서 시작한다.
 */
interface Props {
  label: string;
  /** 표시 번호 (예: '①'). 비우면 번호 없는 줄. */
  no?: string;
  /** 단계 순번 1~9. 화면 낭독용 이름과 이동 대상에 쓴다. */
  step?: number;
  /** 결과 값 줄 강조 (요약·27년 기준). */
  strong?: boolean;
  /** 본문 산식 원문 (정책 화면 FORMULA_STEPS 의 formula). 비우면 산식 줄 없음. */
  formula?: string;
}
const props = withDefaults(defineProps<Props>(), { no: '', step: 0, strong: false, formula: '' });
const emit = defineEmits<{ (e: 'jump', step: number): void }>();
</script>

<template>
  <div class="hds-row" :class="{ 'hds-strong': props.strong }">
    <dt class="hds-label">
      <button
        v-if="props.no"
        :id="`hds-step-${props.step}`"
        type="button"
        class="hds-no"
        @click="emit('jump', props.step)"
      >
        <!-- 이름은 보이는 번호(①)로 시작한다(WCAG 2.5.3 label-in-name). 음성 조작으로 "①"을 불러도 눌린다. -->
        {{ props.no }}<span class="sr-only"> 산식 {{ props.step }}단계 설명으로 이동</span>
      </button>
      <span v-else class="hds-no-space" aria-hidden="true"></span>
      <span>{{ props.label }}</span>
    </dt>
    <dd class="hds-value">
      <slot><span class="text-muted-foreground">—</span></slot>
      <span v-if="$slots.sub" class="hds-sub"><slot name="sub" /></span>
    </dd>
    <dd v-if="$slots.note" class="hds-note"><slot name="note" /></dd>
    <dd v-if="props.formula" class="hds-formula"><span class="sr-only">산식 : </span>{{ props.formula }}</dd>
  </div>
</template>

<style scoped>
@layer components {
  .hds-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.125rem 0.75rem;
    padding: 0.5rem 0.75rem;
  }
  .hds-strong {
    background: var(--muted);
  }
  .hds-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    min-height: 1.75rem;
    font-size: 0.875rem;
    color: var(--muted-foreground);
  }
  .hds-strong .hds-label {
    color: var(--foreground);
    font-weight: 700;
  }
  /* 본문 2번 섹션 단계 카드의 번호와 같은 글자. 보이는 원은 28px, 눌리는 범위는 ::after 로 44px. */
  .hds-no {
    position: relative;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border: 1px solid var(--primary);
    border-radius: 999px;
    color: var(--primary);
    font-size: 0.875rem;
    font-weight: 700;
    cursor: pointer;
  }
  .hds-no::after {
    content: '';
    position: absolute;
    inset: -0.5rem;
  }
  /* 번호 없는 줄의 자리 맞춤. 번호 원과 같은 폭이라 라벨 시작선이 번호 줄과 같다. */
  .hds-no-space {
    flex: none;
    width: 1.75rem;
  }
  /* hover 바탕은 primary 10% 틴트. 본인 행 의미 토큰(--row-self)과 섞지 않는다. */
  .hds-no:hover {
    background: color-mix(in oklch, var(--primary) 10%, transparent);
    color: var(--primary-strong);
  }
  .hds-no:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }
  .hds-value {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    min-width: 0;
    margin: 0;
    padding-top: 0.125rem;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.875rem;
    font-weight: 500;
    text-align: right;
  }
  .hds-sub {
    margin-top: 0.125rem;
    font-family: var(--font-sans);
    font-size: 0.8125rem;
    font-weight: 400;
    line-height: 1.35;
    color: var(--muted-foreground);
  }
  /* 안내 문장 줄. 산식 줄과 같은 라벨 시작선에서 왼쪽 정렬로 시작하고, 인용선은 두지 않는다. */
  .hds-note {
    flex: 1 0 calc(100% - 2.25rem);
    margin: 0.125rem 0 0 2.25rem;
    font-size: 0.8125rem;
    line-height: 1.4;
    color: var(--muted-foreground);
  }
  /* 산식 한 줄. 라벨 시작선(번호 원 1.75rem + 간격 0.5rem)에서 시작하고 나머지 폭을 쓴다.
     값 아래 보조 줄(.hds-sub, 오른쪽 정렬)과 구분되도록 1px 세로선 + 들여쓰기로 "인용된 식" 모양을 준다. */
  .hds-formula {
    flex: 1 0 calc(100% - 2.25rem);
    margin: 0.125rem 0 0 2.25rem;
    padding-left: 0.5rem;
    border-left: 1px solid var(--input);
    font-size: 0.8125rem;
    line-height: 1.4;
    color: var(--muted-foreground);
    font-variant-numeric: tabular-nums;
  }
  .hds-strong .hds-formula {
    color: var(--foreground);
  }
}
</style>
