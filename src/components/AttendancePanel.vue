<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { CalendarDays, Check, CircleCheck, CircleHelp, CircleX } from 'lucide-vue-next';
import { nextRovingIndex } from '@/components/ui/roving';
import type { SessionMember } from '@/lib/session';
import { formatValue, formatYearMonth } from '@/lib/format';
import { GOLF_COURSES, MEETINGS, MONTHLY_HANDICAPS, firstSaturday, resolveHandicap } from '@/data';
import Button from '@/components/ui/Button.vue';
import DialogFooter from '@/components/ui/DialogFooter.vue';

/**
 * 참석 확인 패널. 예전에는 자기 Dialog 를 가진 창이었지만, 계정 창과 탭으로
 * 합치면서 본문만 남겼다. 창을 여닫고 알림을 띄우는 일은 바깥이 맡는다.
 */
interface Props {
  /**
   * 이 패널은 로그인한 본인의 참석만 다룬다. 명단의 Member 가 아니라 세션이
   * 들고 있는 회원이 넘어오고, 여기서 쓰는 것도 id 와 name 뿐이다.
   */
  member: SessionMember;
  /** 참석 확인 대상 year_month (getAttendanceMonth) */
  yearMonth: string;
  /**
   * 저장된 참석 값. true 참석 · false 불참 · null 미정(미정이라고 답함).
   * undefined 는 아직 답하지 않은 상태(미응답)라 아무 것도 선택하지 않은 채로 연다.
   */
  currentAttended?: boolean | null;
  /** 바깥이 서버에 보내는 중. 저장이 끝난 뒤 창을 닫는 것도 바깥이 한다. */
  saving?: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'save', attended: boolean | null): void;
  (e: 'cancel'): void;
}>();

// 창이 닫히면 Dialog 가 내용을 통째로 지우므로(v-if), 이 패널은 열릴 때마다
// 새로 만들어진다. 현재 값은 여기서 한 번만 받아 두면 된다.
const attended = ref<boolean | null | undefined>(props.currentAttended);
// 미응답(undefined)이면 고르기 전에는 저장할 값이 없다. 고르지 않고 저장하면
// 미응답이 조용히 '미정' 으로 바뀌므로 저장을 막는다.
const hasChoice = computed(() => attended.value !== undefined);

// 참석/미정/불참 라디오. 미정(null)도 하나의 값이다. 미응답이면 선택된 버튼이 없으므로
// 첫 버튼이 tabindex 0 을 받아 키보드로 들어올 수 있다.
const options: { value: boolean | null; label: string; icon: typeof Check }[] = [
  { value: true, label: '참석', icon: CircleCheck },
  { value: null, label: '미정', icon: CircleHelp },
  { value: false, label: '불참', icon: CircleX },
];
const radioRefs = ref<HTMLButtonElement[]>([]);

function onRadioKeydown(e: KeyboardEvent): void {
  const current = options.findIndex((o) => o.value === attended.value);
  const next = nextRovingIndex(e.key, current < 0 ? 0 : current, options.length);
  if (next === null) return;
  e.preventDefault();
  attended.value = options[next].value;
  void nextTick(() => radioRefs.value[next]?.focus());
}

const monthLabel = computed(() => formatYearMonth(props.yearMonth));

// ── 모임 날짜·골프장 ──────────────────────────────────────────────────────────
// 참석 여부는 날짜와 장소를 보고 정한다. 계정 창에서 열면 뒤에 월간 표가 없어
// 여기 말고는 알 길이 없다. 모임 행이 아직 없으면 첫째 주 토요일을 예정일로 적는다.
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
function shortDate(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}월 ${d.getDate()}일(${WEEKDAYS[d.getDay()]})`;
}
// 응답 마감. 모임 날이 지나면(또는 결과가 저장되면) 참석 확인 대상이 다음 달로 넘어가
// 이 달 응답은 바꿀 수 없다 (getAttendanceMonth·canAnswerAttendance). 날짜가 없으면 첫째 주 토요일 기준.
const deadlineLine = computed(() => {
  const meeting = MEETINGS.find((m) => m.year_month === props.yearMonth);
  const date = shortDate(meeting?.meeting_date || firstSaturday(props.yearMonth));
  return date ? `응답 변경 ${date} 모임 당일까지 · 이후 변경 불가` : '';
});
const meetingLine = computed(() => {
  const meeting = MEETINGS.find((m) => m.year_month === props.yearMonth);
  const date = meeting?.meeting_date ? shortDate(meeting.meeting_date) : '';
  const course = meeting
    ? GOLF_COURSES.find((c) => c.id === meeting.golf_course_id)?.name?.trim() ?? ''
    : '';
  const when = date || `${shortDate(firstSaturday(props.yearMonth))} 예정`;
  return `${when} · ${course || '골프장 미정'}`;
});

// ── 핸디 ──────────────────────────────────────────────────────────────────────
// 대상 달 기준으로 읽는다. 직전 달로 읽으면 1월 창에 지난해 기준핸디가 나와,
// 새해 당월 핸디와 서로 다른 해의 값이 한 상자에 놓인다. 대상 달 행이 없으면
// resolveHandicap 이 직전 행으로 채우므로, 1월에 그 경우면 지난해 값임을 적는다.
const handicap = computed(() => resolveHandicap(props.member.id, props.yearMonth));
const stdFromLastYear = computed(() =>
  props.yearMonth.endsWith('-01')
  && !MONTHLY_HANDICAPS.some((h) => h.member_id === props.member.id && h.year_month === props.yearMonth),
);
const targetYear = computed(() => Number(props.yearMonth.slice(0, 4)));

// 저장 결과를 아는 쪽은 바깥이다. 여기서 미리 "저장 완료"를 띄우고 창을 닫으면
// 서버가 거절해도 성공한 것처럼 보인다.
function handleSubmit(e: Event): void {
  e.preventDefault();
  if (props.saving || attended.value === undefined) return;
  emit('save', attended.value);
}
</script>

<template>
  <form class="space-y-4" @submit="handleSubmit">
    <!-- 참석 / 미정 / 불참 선택 -->
    <div class="space-y-1 text-center">
      <p class="text-lg font-bold m-0">{{ monthLabel }} 모임에 참석하시나요?</p>
      <p class="m-0 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <CalendarDays class="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ meetingLine }}</span>
      </p>
    </div>
    <div
      class="grid grid-cols-3 gap-2"
      role="radiogroup"
      :aria-label="`${monthLabel} 참석 여부`"
      @keydown="onRadioKeydown"
    >
      <button
        v-for="(opt, i) in options"
        :key="String(opt.value)"
        :ref="(el) => { if (el) radioRefs[i] = el as HTMLButtonElement; }"
        type="button"
        role="radio"
        :aria-checked="attended === opt.value"
        :tabindex="attended === opt.value || (!hasChoice && i === 0) ? 0 : -1"
        class="relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border p-3 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        :class="[
          attended === opt.value
            ? opt.value === true
              ? 'border-primary bg-primary/10 text-primary-strong font-semibold'
              : opt.value === null
                ? 'border-warning-border bg-warning-surface text-warning font-semibold'
                : 'border-destructive bg-destructive/10 text-destructive font-semibold'
            : 'border-border hover:bg-muted/30',
        ]"
        @click="attended = opt.value"
      >
        <Check
          v-if="attended === opt.value"
          class="absolute right-1.5 top-1.5 h-4 w-4"
          aria-hidden="true"
        />
        <component :is="opt.icon" class="h-6 w-6" aria-hidden="true" />
        <div class="text-sm font-medium">{{ opt.label }}</div>
      </button>
    </div>

    <!-- 핸디캡 정보 -->
    <div v-if="handicap" class="rounded-lg border border-border bg-muted/40 p-3">
      <div class="grid grid-cols-2 gap-4">
        <div class="text-center">
          <div class="text-muted-foreground text-sm mb-1">
            {{ stdFromLastYear ? `${targetYear - 1}년 기준핸디` : '기준핸디' }}
          </div>
          <div class="font-mono font-bold text-xl">{{ formatValue(handicap.std_hc) }}</div>
        </div>
        <div class="text-center">
          <div class="text-muted-foreground text-sm mb-1">당월 핸디</div>
          <!-- 표와 같은 무채색. 초록은 바로 위 '참석' 선택 상태의 색이다. -->
          <div :class="handicap.app_hc === null ? 'text-base font-medium text-muted-foreground leading-7' : 'font-mono font-bold text-xl'">
            {{ formatValue(handicap.app_hc, '산정 전') }}
          </div>
        </div>
      </div>
      <p v-if="stdFromLastYear" class="m-0 mt-2 text-sm text-muted-foreground text-center">
        {{ targetYear }}년 기준핸디 산정 후 갱신
      </p>
    </div>
    <div v-else class="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground text-center">
      <p class="m-0">핸디 정보 없음</p>
      <p class="m-0 mt-1">직전 달 핸디가 등록되면 표시</p>
    </div>

    <p v-if="!hasChoice" class="m-0 text-sm text-muted-foreground text-center">응답 전 · 하나 선택 필요</p>
    <p v-if="deadlineLine" class="m-0 text-sm text-muted-foreground text-center">{{ deadlineLine }}</p>

    <DialogFooter>
      <Button type="button" variant="outline" :disabled="saving" @click="emit('cancel')">취소</Button>
      <!-- 저장 중에는 눌러도 반응이 없어야 한다. 결과 알림은 바깥 토스트가 맡는다. 참석 확인을 두 번 보내면
           두 번째 요청이 첫 번째를 덮어써 순서가 뒤집힐 수 있다. -->
      <Button type="submit" :disabled="saving || !hasChoice">
        {{ saving ? '저장 중…' : '저장' }}
      </Button>
    </DialogFooter>
  </form>
</template>
