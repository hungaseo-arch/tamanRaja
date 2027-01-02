<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useEventListener, useResizeObserver } from '@vueuse/core';
import { ArrowUp, CalendarCheck, Check, ChevronDown, ChevronsUpDown, CircleHelp, Copy, Download, LockOpen, PenLine } from 'lucide-vue-next';
import type { MonthlyRow, ResultRank, ResultGroup } from '@/lib';
import { formatDate, formatMeetingHeading, formatYearMonth } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  attendedNoScore,
  changedScores,
  droppedScores,
  hasDangerLine,
  missingHcText,
  prevMonthLabel,
  rankHeldByOther,
  scoreRangeText,
  summarizeNotices,
  SAVE_RECOVERY_TEXT,
  type ConfirmLine,
  type SaveRecovery,
} from '@/components/monthly/saveErrors';
import { computeResults, isRankName, isStdResetMonth, type ScoredRow } from '@/lib/rank';
import { GOLF_COURSES, setting } from '@/data';
import { useAuth } from '@/composables/useAuth';
import { useAttendance } from '@/composables/useAttendance';
import { useRecordExport } from '@/composables/useRecordExport';
import { useCompactTable } from '@/composables/useCompactTable';
import { EDIT_GRACE_DAYS, editDeadlineLabel as deadlineLabelOf } from '@/components/monthly/editDeadline';
import Select from '@/components/ui/Select.vue';
import Input from '@/components/ui/Input.vue';
import Textarea from '@/components/ui/Textarea.vue';
import GroupBadge from '@/components/ui/GroupBadge.vue';
import type { SelectOption } from '@/components/ui/Select.vue';
import Card from '@/components/ui/Card.vue';
import CardTitle from '@/components/ui/CardTitle.vue';
import CardContent from '@/components/ui/CardContent.vue';
import Badge from '@/components/ui/Badge.vue';
import RankBadge from '@/components/ui/RankBadge.vue';
import Button from '@/components/ui/Button.vue';
import Table from '@/components/ui/Table.vue';
import TableHeader from '@/components/ui/TableHeader.vue';
import TableBody from '@/components/ui/TableBody.vue';
import TableRow from '@/components/ui/TableRow.vue';
import TableHead from '@/components/ui/TableHead.vue';
import TableCell from '@/components/ui/TableCell.vue';
import AsyncState from '@/components/ui/AsyncState.vue';
import RowDetailDialog from '@/components/ui/RowDetailDialog.vue';
import RowDetailButton from '@/components/ui/RowDetailButton.vue';
import DetailItem from '@/components/ui/DetailItem.vue';
import Dialog from '@/components/ui/Dialog.vue';
import DialogTitle from '@/components/ui/DialogTitle.vue';
import DialogFooter from '@/components/ui/DialogFooter.vue';

export interface SavePayload {
  scores: Record<string, string>;
  groups: Record<string, string>;
  ranks: Record<string, string>;
  attendance: Record<string, boolean | null>;
  /** 잠금 해제 후 수정일 때 그 사유 (4-2). 저장이 끝나면 meetings.notes 에 덧붙인다. */
  unlockReason?: string;
}

interface Props {
  yearMonth: string;
  monthlyData: MonthlyRow[];
  meetingDate: string;
  /** 모임 행이 없어 meetingDate 가 추정값(첫째 토요일)인지. 참석 창처럼 '예정'을 붙인다. */
  meetingDateTentative?: boolean;
  courseName: string;
  isFutureMonth?: boolean;
  /**
   * 모임일이 지났는데 결과(스코어)가 아직 없는 달(Monthly.vue awaitingResults). isFutureMonth 와 함께 참이다.
   * 표의 응답은 실제 참석이 아니라 사전 응답이라 '결과 입력 전' 한 줄과 '사전 응답' 표기로 가른다.
   */
  awaitingResults?: boolean;
  isEditable?: boolean;
  isManager?: boolean;
  /** 입력 담당(전월 Host) 이름. 결과 대기 안내에 적는다. 없으면 'Host'. */
  prevHostName?: string;
  /** 보는 회원이 입력 담당(전월 Host)인지 */
  selfIsPrevHost?: boolean;
  /** 기한(모임일+3일)이 지난 달을 잠금 해제해 고칠 수 있는지 — 관리자 한정 (4-2). */
  canUnlock?: boolean;
  selectedMonth: string;
  monthOptions: SelectOption[];
  selectedYear: string;
  yearOptions: SelectOption[];
  manualDate: string;
  manualCourse: string;
  /**
   * 부모의 저장 진행 상태. 'saving' → 'idle' 로 끝나야 편집 모드를 닫는다.
   * 'error' 로 끝나면 입력값을 그대로 둔 채 편집 모드를 유지한다 —
   * 저장에 실패했는데 화면이 읽기 모드로 돌아가면 방금 친 값이 사라진 것처럼 보인다.
   */
  saveState?: 'idle' | 'saving' | 'error';
  /** 저장 실패 문구. 하단 고정 저장 줄에 saveState 가 'error' 일 때 보인다. */
  saveError?: string | null;
  /** 저장 실패 뒤 입력을 살리는 복구 경로(monthly/saveErrors.ts SaveRecovery). 저장 줄 둘째 줄을 고른다. */
  saveRecovery?: SaveRecovery;
  /**
   * 부모가 편집을 닫지 않고 최신 기록을 다시 받는 중인지. 그동안 달 판정(isFutureMonth)이 바뀌어도
   * 입력값을 비우지 않는다.
   */
  reloading?: boolean;
  /**
   * 참석 창을 열 수 있는 줄(로그인한 본인)의 회원 id. 참석 창은 아직 답할 수
   * 있는 달의 본인 참석만 바꾸므로, 부모가 그런 달을 보고 있을 때만 넘긴다. 그 외에는 null.
   */
  attendanceMemberId?: string | null;
  /**
   * 연·월 선택 칸을 다시 그리는 번호. 변경분 때문에 월 전환을 취소하면 부모는 달을
   * 그대로 두는데, 네이티브 select 는 고른 값이 화면에 남는다. 번호가 바뀌면 칸을
   * 새로 만들어 실제 달로 되돌린다.
   */
  selectRevision?: number;
}

const props = defineProps<Props>();
const { isAdmin, currentMember } = useAuth();

const emit = defineEmits<{
  (e: 'save', data: SavePayload): void;
  (e: 'update:selectedMonth', value: string): void;
  (e: 'update:selectedYear', value: string): void;
  (e: 'update:manualDate', value: string): void;
  (e: 'update:manualCourse', value: string): void;
  (e: 'open-attendance'): void;
  /** 저장하지 않은 입력이 있는지. 부모가 월 전환·새로고침 경고에 쓴다. */
  (e: 'dirty-change', dirty: boolean): void;
  /** 편집 진입·종료 때 지난 저장 실패 표시를 지우라고 부모에 알린다. */
  (e: 'clear-save-error'): void;
  /** 저장 실패(최신 기록과 다름) 뒤 입력을 유지한 채 최신 기록만 다시 불러 달라고 알린다. */
  (e: 'reload-keep-input'): void;
}>();

// 편집 모드. 어느 달이든 조회 상태로 열고, 편집 권한이 있으면 '기록 입력'·'수정' 버튼으로 들어간다.
// 아직 치르지 않은 달을 조회만 하러 온 관리자·전월 Host 에게 날짜·골프장 입력과 저장 줄이
// 상시로 뜨던 문제. (권한 없는 회원에게는 버튼도 입력 칸도 보이지 않는다 — 서버 RLS 가 최종 차단)
const isEditing = ref(false);

// 입력값 — watch보다 먼저 선언해야 immediate watch의 TDZ 에러 방지
const localScores = reactive<Record<string, string>>({});
const localGroups = reactive<Record<string, string>>({});
const localRanks = reactive<Record<string, string>>({});
const localNextHc = reactive<Record<string, number>>({});
const localAttendance = reactive<Record<string, boolean | null>>({});
// 불참으로 바꾸며 지운 스코어·조·시상. 참석 칸 오터치로 입력값이 조용히 사라지지 않게
// 보관했다가 다시 참석으로 켜면 되살린다. 편집을 닫거나 달을 바꾸면 버린다.
interface ClearedEntry {
  score?: string;
  group?: string;
  rank?: string;
  manualGroup: boolean;
  manualRank: boolean;
}
const clearedOnAbsent = reactive<Record<string, ClearedEntry>>({});
// 저장을 눌렀을 때 '-' 만 남아 있던 칸. 그 칸을 다시 고치면(setScore) 표시를 거둔다.
const signFlagged = reactive(new Set<string>());
// 참석으로 되돌렸는데 그사이 다른 회원이 같은 시상을 직접 받아 시상을 되살리지 못한 회원과
// 되살리려던 시상. 안내는 기록 시점이 아니라 지금 상태로 판정한다(attendanceNote) — 그 회원의
// 직접 지정이 나중에 풀리면 안내도 사라진다. 복원 판정과 안내가 같은 rankHeldByOther 를 쓴다.
const rankNotRestored = reactive<Record<string, string>>({});
// 다른 회원에게 시상을 옮기며 비운 회원과 비운 시상. 칸 아래 '이동으로 비움'으로 손으로 비운 칸('직접 지정')과 가른다.
const vacatedRanks = reactive<Record<string, string>>({});
// 마지막 시상 이동 문장. 낭독(announce)과 같은 문장을 저장 줄에 보인다 — 비워진 회원이 화면 밖 줄이어도
// 모바일 편집 중 눈으로 확인한다. 다음 시상 선택·편집 종료 때 지운다.
const rankMoveNote = ref('');
// 입력값 복사(copyInput) 결과. clearLocal 이 즉시 실행 감시자에서 부르므로 여기서 먼저 선언한다.
const copyState = ref<'idle' | 'done'>('idle');
// 컴포넌트 안에 항상 있는 낭독 영역. 시상 미복원 안내가 생길 때 포커스는 참석 버튼에 있어
// aria-describedby 변경이 읽히지 않으므로 여기에 한 번 적어 알린다.
const liveNote = ref('');
function announce(text: string): void {
  // 같은 문구를 다시 넣어도 읽히도록 비운 뒤 다음 틱에 채운다.
  liveNote.value = '';
  void nextTick(() => { liveNote.value = text; });
}

// 관리자가 조·시상 칸을 직접 고친 회원. 점수를 더 입력해도 자동 계산이 이 칸을 덮지 않는다.
const manualGroups = reactive<Record<string, boolean>>({});
const manualRanks = reactive<Record<string, boolean>>({});
// 편집 진입 때 저장값이 자동 계산과 달라 직접 지정으로 되살린 칸 수. 안내 줄에 따로 적는다.
const storedManualCount = ref(0);
// 변경 없이 저장을 눌렀는지. 저장 줄 문장을 굵게 해 누른 반응을 눈으로도 보인다.
const unlockNoChangeTried = ref(false);
// 아직 치르지 않은 달에서 미응답 회원을 표 위쪽으로 올려 본다. 달을 바꾸면 이름순으로 돌아간다.
const unansweredFirst = ref(false);

const { getAttendance } = useAttendance();
// 회원 참석 응답(참석 확인 창). 편집 중의 참석 값(localAttendance)과 따로 둔다 —
// 관리자가 '참석 응답 후 불참'을 불참으로 고쳐도 응답 자체는 그대로다.
const responses = computed(() => getAttendance(props.yearMonth));

// 편집 가능 여부: 미래월(기획) 또는 모임일 +3일 이내(당월 수정) — 관리자 한정
// 잠금 해제(4-2): 기한이 지난 달을 관리자가 사유를 남기고 다시 연다. 달을 바꾸면 다시 잠긴다.
const unlockReason = ref<string | null>(null);
// 편집 중에는 붙잡아 둔다 — 화면을 띄워 둔 채 수정 기한이 지나 isEditable 이 거짓이 되어도 입력값이
// 조용히 지워지지 않게 한다. 기한 뒤 저장은 부모(Monthly.vue deadlineBlock)가 저장 직전에 막는다.
const canManage = computed(() =>
  ((props.isEditable ?? props.isFutureMonth ?? false) || unlockReason.value !== null || isEditing.value)
    && (props.isManager ?? false)
);

// ── 편집 전환 뒤 초점 ─────────────────────────────────────────────────────────
// 편집 진입·종료 때 누른 버튼이 v-if 로 사라져 초점이 body 로 빠진다(WCAG 2.4.3).
// 진입: 좁은 화면·터치 기기는 표 스크롤 영역(자판이 뜨지 않게), 그 밖은 첫 입력 칸(치르기 전 달은
// 모임 날짜, 치른 달은 첫 스코어 칸). 종료: 다시 나타난 '기록 입력/수정'(또는 잠금 해제) 버튼, 없으면 제목.
function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}
// 공용 컴포넌트(Button·CardTitle)는 strictTemplates 로 임의 속성을 받지 않아 ref 의 $el 로 찾는다.
type ElRef = { $el: HTMLElement } | null;
const headingRef = ref<ElRef>(null);
const editEntryRef = ref<ElRef>(null);
const saveBarSaveRef = ref<ElRef>(null);
// 제목은 버튼이 없을 때의 마지막 자리다. 탭 순서에는 넣지 않고 스크립트 초점만 받게 한다.
function focusHeading(): void {
  const h = headingRef.value?.$el;
  if (!h) return;
  h.setAttribute('tabindex', '-1');
  h.focus();
}
function focusEditStart(): void {
  void nextTick(() => {
    const root = rootEl.value;
    if (!root) return;
    const region = root.querySelector<HTMLElement>('[role="region"]');
    const target = isCoarsePointer() || tableScrolls.value
      ? region
      : (props.isFutureMonth ? root.querySelector<HTMLElement>('#monthly-edit-date') : null)
        ?? root.querySelector<HTMLElement>('input[data-score-input]');
    if (target) target.focus();
    else focusHeading();
  });
}
function focusEditExit(): void {
  void nextTick(() => {
    const btn = editEntryRef.value?.$el;
    if (btn) btn.focus();
    else focusHeading();
  });
}

function clearLocal(): void {
  [localScores, localGroups, localRanks, localNextHc].forEach((map) =>
    Object.keys(map).forEach((k) => delete map[k]),
  );
  Object.keys(localAttendance).forEach((k) => delete localAttendance[k]);
  [manualGroups, manualRanks].forEach((map) => Object.keys(map).forEach((k) => delete map[k]));
  Object.keys(clearedOnAbsent).forEach((k) => delete clearedOnAbsent[k]);
  signFlagged.clear();
  unlockNoChangeTried.value = false;
  Object.keys(rankNotRestored).forEach((k) => delete rankNotRestored[k]);
  Object.keys(vacatedRanks).forEach((k) => delete vacatedRanks[k]);
  rankMoveNote.value = '';
  copyState.value = 'idle';
  liveNote.value = '';
  storedManualCount.value = 0;
}

// ── 저장하지 않은 입력 감지 ───────────────────────────────────────────────────
// 편집 모드로 들어선 직후(시드·자동 계산이 끝난 뒤)의 값을 기준으로 삼고, 지금 값과
// 다르면 변경분이 있는 것이다. 비운 칸('')과 아예 없는 칸은 같게 본다.
function snapshot(): string {
  const entries = (o: Record<string, unknown>) =>
    Object.keys(o)
      .filter((k) => o[k] !== '' && o[k] !== undefined)
      .sort()
      .map((k) => [k, o[k]]);
  return JSON.stringify([
    entries(localScores), entries(localGroups), entries(localRanks), entries(localAttendance),
    props.manualDate, props.manualCourse,
  ]);
}
const baseline = ref('');
let baselineDate = '';
let baselineCourse = '';
function captureBaseline(): void {
  baseline.value = snapshot();
  baselineDate = props.manualDate;
  baselineCourse = props.manualCourse;
}
// 입력 한 번에 직렬화를 한 번만 한다(isDirty·errorStale 이 같은 값을 나눠 쓴다). 편집 중이 아니면 비운다.
const currentSnapshot = computed(() => (isEditing.value ? snapshot() : ''));
const isDirty = computed(() => isEditing.value && currentSnapshot.value !== baseline.value);
watch(isDirty, (v) => emit('dirty-change', v));

// 최신 기록을 다시 받은 뒤 당월 핸디가 바뀌었을 수 있어 조·시상·차월 핸디를 다시 계산한다.
watch(
  () => props.reloading,
  (now, before) => {
    if (before && !now && isEditing.value) computeAutoFields();
  },
);

// 저장 실패 당시 입력. 그 뒤 입력이 바뀌면 실패 문구를 '지난 저장 실패' 보조 줄로 낮추고
// 실시간 상태(범위 오류·변경 여부)와 주의(저장 시 스코어 삭제)를 다시 보인다.
const errorSnapshot = ref('');
const errorStale = computed(() => props.saveState === 'error' && currentSnapshot.value !== errorSnapshot.value);

// 다른 달로 옮기면 잠금 해제도 풀린다 — 사유는 그 달 하나에 대한 것이다.
watch(() => props.yearMonth, () => { unlockReason.value = null; });

watch(
  () => [props.yearMonth, props.isFutureMonth, canManage.value] as const,
  (now, before) => {
    // 저장 실패 뒤 '최신 기록 불러오기' 중에는 같은 달·편집 권한 그대로면 입력을 지우지 않는다.
    // 다른 사람이 그사이 스코어를 저장해 달 판정이 바뀌어도 관리자가 친 값은 남아야 한다.
    if (before && props.reloading && isEditing.value && now[0] === before[0] && now[2]) return;
    isEditing.value = false;
    clearLocal();
    unansweredFirst.value = false;
    // 입력값 감시자(computeAutoFields)까지 돈 뒤에 기준을 잡는다.
    void nextTick(captureBaseline);
  },
  { immediate: true },
);

// 편집 진입. 아직 치르지 않은 달(결과 입력 전)은 회원 참석 응답을, 치른 달(사후 수정)은
// 저장된 참석·스코어를 시드한다. 참석 값은 true/false 둘뿐이다 — 미정·미응답은 불참으로
// 시작하고, 관리자가 참석 칸을 켜거나 스코어를 넣으면 참석이 된다.
// 사후 수정은 기존 저장 데이터로 로컬 입력값을 시드한 뒤 편집 모드 전환.
// 점수를 시드하면 computeAutoFields가 조/시상/차월핸디를 자동 재계산한다. 그런데 저장돼 있던
// 조·시상이 그 계산과 다르면 관리자가 손으로 지정한 값이므로 그대로 두고 수동 지정으로 표시한다.
// (그러지 않으면 저장 한 번에 수동 지정이 조용히 자동값으로 바뀐다.)
function enterEdit(): void {
  emit('clear-save-error');
  clearLocal();
  if (props.isFutureMonth) {
    const res = responses.value;
    for (const row of props.monthlyData) localAttendance[row.member_id] = res[row.member_id] === true;
  } else {
    // 참석 판정은 읽기 화면과 같은 isPresent(참석 표시 또는 스코어 있음)다. attended 가 false 인데 스코어가
    // 있는 예전 행을 불참·빈 스코어로 시드하면 손대지 않아도 '저장 시 스코어 삭제'가 뜬다.
    for (const row of props.monthlyData) {
      localAttendance[row.member_id] = isPresent(row);
      if (row.score !== null) {
        localScores[row.member_id] = String(row.score);
      }
    }
    computeAutoFields();
    preserveStoredManual();
    storedManualCount.value = manualCount.value;
    // 되살린 시상은 한 명씩이라, 같은 시상을 받은 다른 회원의 자동값을 다시 비운다.
    computeAutoFields();
  }
  isEditing.value = true;
  void nextTick(captureBaseline);
  focusEditStart();
}

// 좁은 폭 보조 줄의 차월 핸디. 편집 중이면 입력으로 계산한 값, 아니면 저장된 값이다.
function miniNextHc(row: MonthlyRow): number | null {
  if (isEditing.value) return localNextHc[row.member_id] ?? null;
  // 읽기 칸(차월 핸디 열)과 같은 기준: 스코어가 있으면 곧 참석(isPresent).
  return row.score !== null ? row.next_hc : null;
}

function getLocalNet(row: MonthlyRow): string {
  const raw = localScores[row.member_id];
  if (!raw) return '';
  if (row.app_hc === null) return '';
  const score = parseScore(raw);
  if (score === null) return '';
  const net = score - row.app_hc;
  return (net >= 0 ? '+' : '') + net;
}

// 서버(save_meeting_results)와 같은 규칙: 스코어가 있으면 참석이다. 스코어를 넣는 순간
// 참석 칸도 켠다. 불참으로 바꾸면 그 회원의 스코어·조·시상을 비운다(서버도 불참 행의
// 스코어·조·시상을 버린다).
// 부호만 친 입력 중간 상태('-'). ±를 먼저 누르거나 '-'부터 치는 음수 입력의 첫 단계다.
// 숫자 전이라 참석을 켜지 않고 범위 오류도 띄우지 않는다. 저장을 누르면 그때 오류로 막는다(signFlagged).
function isSignOnly(raw: string | undefined): boolean {
  return (raw ?? '').trim() === '-';
}
// 스코어 칸에 값이 들어 있는지(입력 중간 상태 '-' 는 빈 칸으로 본다). 참석·인원 집계용.
function hasScoreInput(raw: string | undefined): boolean {
  const t = (raw ?? '').trim();
  return t !== '' && !isSignOnly(t);
}
function setScore(memberId: string, value: string): void {
  localScores[memberId] = value;
  signFlagged.delete(memberId);
  if (hasScoreInput(value)) {
    localAttendance[memberId] = true;
    // 새 스코어를 넣었으면 불참 때 보관한 값은 더 이상 되살리지 않는다.
    delete clearedOnAbsent[memberId];
  }
}

function clearedSummary(memberId: string): string | null {
  const c = clearedOnAbsent[memberId];
  if (!c) return null;
  // 좁은 칸(112px) 아래에 붙는 글자라 1~2줄로 짧게 쓴다. 조·시상은 스코어를 되살리면 함께 돌아온다.
  // 보관은 편집 중에만 유효하다. 불참인 채 저장하면 서버도 그 값을 버린다는 사실은
  // 하단 저장 줄(droppedScoreList)에 한 줄로 모아 적는다.
  return `${c.score !== undefined ? `스코어 ${c.score}` : '조·시상'} 보관 · 참석 시 복원`;
}

// 참석 칸 아래 주의 글자 한 줄. 보관(불참 중)과 시상 미복원(참석으로 되돌린 직후)은 동시에 생기지 않는다.
// 시상 미복원은 되살리려던 시상을 지금도 다른 회원이 직접 지정으로 갖고 있을 때만 적는다.
function attendanceNote(memberId: string): string | null {
  if (rankHeldByOther(memberId, rankNotRestored[memberId], localRanks, manualRanks)) return '시상 미복원 · 다른 회원 지정됨';
  return clearedSummary(memberId);
}

// 서버에 저장된 스코어가 이번 저장으로 실제로 지워지는 회원(불참 전환·스코어 지움).
// 새로 입력만 하고 저장하지 않은 스코어는 세지 않는다. 저장 줄 인원과 확인 창 인원이 같은 목록을 쓴다.
const droppedScoreList = computed(() => droppedScores(sortedMonthlyData.value, localScores, localAttendance));

// 저장 줄 주의. 중요도 순(기록이 지워지는 삭제가 먼저)으로 모아 가장 중요한 1건 + "외 N건"만 보인다.
// 전체 문장은 낭독용 sr-only 로 두고, 같은 내용이 저장 확인 창에도 모두 나온다.
const saveBarNotice = computed(() => {
  const notices: string[] = [];
  if (droppedScoreList.value.length) notices.push(`저장 시 스코어 삭제 ${droppedScoreList.value.length}명`);
  if (vacantRanks.value.length) notices.push(`${vacantRanks.value.join('·')} 미정 · 시상 칸 지정 필요`);
  if (attendedNoScoreNames.value.length) {
    notices.push(`참석·스코어 없음 ${attendedNoScoreNames.value.length}명(${namesBrief(attendedNoScoreNames.value)}) · 불참이면 참석 해제`);
  }
  return summarizeNotices(notices);
});


function setPresent(memberId: string, present: boolean): void {
  localAttendance[memberId] = present;
  // 시상 미복원 안내는 바로 직전 복원에 대한 것이라 다시 누르면 지운다.
  delete rankNotRestored[memberId];
  if (present) {
    restoreCleared(memberId);
    return;
  }
  const score = localScores[memberId]?.trim();
  const group = localGroups[memberId];
  const rank = localRanks[memberId];
  if (score || group || rank) {
    clearedOnAbsent[memberId] = {
      score: score || undefined,
      group: group || undefined,
      rank: rank || undefined,
      manualGroup: !!manualGroups[memberId],
      manualRank: !!manualRanks[memberId],
    };
  }
  delete localScores[memberId];
  delete manualGroups[memberId];
  delete manualRanks[memberId];
  delete vacatedRanks[memberId];
  delete localGroups[memberId];
  delete localRanks[memberId];
  delete localNextHc[memberId];
}

// 보관값 되살리기. 자동 계산 조·시상은 스코어만 되살리면 다시 계산된다. 직접 지정한 칸만
// 값과 표시를 되돌린다. 그사이 다른 회원이 같은 시상을 직접 받았으면 시상은 되살리지 않는다
// (자동 계산으로 간 시상은 직접 지정이 밀어낸다).
function restoreCleared(memberId: string): void {
  const c = clearedOnAbsent[memberId];
  if (!c) return;
  delete clearedOnAbsent[memberId];
  if (c.score !== undefined && !localScores[memberId]?.trim()) localScores[memberId] = c.score;
  if (c.manualGroup && c.group) {
    localGroups[memberId] = c.group;
    manualGroups[memberId] = true;
  }
  const rankTaken = rankHeldByOther(memberId, c.rank, localRanks, manualRanks);
  if (c.manualRank && c.rank && !rankTaken) {
    localRanks[memberId] = c.rank;
    manualRanks[memberId] = true;
  } else if (c.manualRank && c.rank && rankTaken) {
    rankNotRestored[memberId] = c.rank;
    const name = props.monthlyData.find((row) => row.member_id === memberId)?.member_name ?? '';
    announce(`${name} ${c.rank} 미복원 · 다른 회원 지정됨`);
  }
  computeAutoFields();
}

// 참석으로 표시됐는데 스코어가 없는 회원(판정 기준은 attendedNoScore 주석).
// 서버 스코어를 지운 회원은 '저장 시 스코어 삭제'에만 센다.
const attendedNoScoreNames = computed(() =>
  isEditing.value ? attendedNoScore(sortedMonthlyData.value, localScores, localAttendance) : [],
);

// 점수 칸에서 Enter 를 누르면 표 순서대로 다음 회원 점수 칸으로 간다. 한글 조합 중 Enter 는 건너뛴다.
function onScoreKeydown(e: KeyboardEvent): void {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  const inputs = [...(rootEl.value?.querySelectorAll<HTMLInputElement>('input[data-score-input]') ?? [])];
  const next = inputs[inputs.indexOf(e.target as HTMLInputElement) + 1];
  if (next) {
    next.focus();
    next.select();
  } else {
    // 마지막 회원 칸. 다음 할 일(저장)로 초점을 옮겨 입력 흐름을 끝낸다. 저장 줄이 없으면 칸만 벗어난다.
    const save = saveBarSaveRef.value?.$el as HTMLElement | undefined;
    if (save) save.focus();
    else (e.target as HTMLInputElement).blur();
  }
}

// iOS 숫자 자판에는 '-' 가 없다. 터치 기기에서만 부호 바꾸기 버튼을 둔다.
function toggleSign(memberId: string): void {
  const raw = (localScores[memberId] ?? '').trim();
  setScore(memberId, raw.startsWith('-') ? raw.slice(1) : `-${raw}`);
}

// 자동 계산 대상(적용 핸디 있고 스코어가 숫자인 회원). computeAutoFields 와 시상 미정 판정(vacantRanks)이 같이 쓴다.
function scoredRows(): ScoredRow[] {
  return props.monthlyData
    .filter((row) => {
      // 적용 핸디가 없으면 Net 을 낼 수 없다. 0 으로 두고 계산하면 Net 이
      // 스코어와 같아져 조 편성·Winner 판정까지 어긋나므로 아예 뺀다.
      if (row.app_hc === null) return false;
      const val = localScores[row.member_id];
      return parseScore(val) !== null;
    })
    .map((row) => ({
      member_id: row.member_id,
      std_hc: row.std_hc,
      app_hc: row.app_hc as number,
      prev_result_group: row.prev_result_group,
      score: parseScore(localScores[row.member_id]) as number,
    }));
}

function computeAutoFields(): void {
  const scored = scoredRows();

  // 계산 대상에서 빠진 회원의 자동 계산값 초기화.
  // - 스코어 빈 칸 : 수동 지정까지 모두 비운다.
  // - 스코어가 '-'·범위 밖·"5.0" 처럼 parseScore 를 통과하지 못했거나 당월 핸디가 없는 칸 :
  //   직전 계산의 조·시상·차월 핸디가 남으면 Winner 2명·거짓 '시상 중복'이 생긴다. 자동값은 비우고,
  //   손으로 고른 조·시상은 입력을 고치는 동안 잃지 않도록 남긴다(한 명씩 규칙은 heldRanks 가 지킨다).
  const scoredIds = new Set(scored.map((r) => r.member_id));
  for (const row of props.monthlyData) {
    const id = row.member_id;
    if (!localScores[id]?.trim()) {
      delete localGroups[id];
      delete localNextHc[id];
      delete localRanks[id];
      delete manualGroups[id];
      delete manualRanks[id];
      delete vacatedRanks[id];
    } else if (!scoredIds.has(id)) {
      delete localNextHc[id];
      if (!manualGroups[id]) delete localGroups[id];
      if (!manualRanks[id]) delete localRanks[id];
    }
  }

  // 손으로 고른 시상(Winner·Medalist·Host 는 한 명씩)은 자동 계산이 다른 회원에게 같은 시상을
  // 또 주지 못하게 값을 비워 둔다.
  const heldRanks = new Set(
    Object.keys(manualRanks).map((id) => localRanks[id]).filter((v): v is string => !!v),
  );

  for (const [memberId, r] of Object.entries(computeResults(scored, { resetToStd: isStdResetMonth(props.yearMonth) }))) {
    // 수동 칸은 건드리지 않는다. 차월 핸디는 계산값이라 항상 갱신한다.
    if (!manualGroups[memberId]) localGroups[memberId] = r.result_group;
    localNextHc[memberId] = r.next_hc;
    if (!manualRanks[memberId]) {
      if (heldRanks.has(r.result_rank)) delete localRanks[memberId];
      else localRanks[memberId] = r.result_rank;
    }
  }
}

// 저장된 조·시상이 자동 계산과 다르면 저장값을 되살리고 수동 지정으로 표시한다.
// 저장값이 비어 있으면 자동 계산에 맡긴다(없는 값을 만들어 내지 않는다).
function preserveStoredManual(): void {
  for (const row of props.monthlyData) {
    // 시드(enterEdit)와 같은 기준: 스코어가 있는 행(isPresent)만 본다.
    if (row.score === null) continue;
    const id = row.member_id;
    // 공백 차이만 있는 저장값은 계산과 같은 값으로 본다(수동 지정 오탐 방지).
    if (row.result_group?.trim() && row.result_group.trim() !== localGroups[id]) {
      localGroups[id] = row.result_group.trim();
      manualGroups[id] = true;
    }
    const storedRank = row.result_rank?.trim();
    if (isRankName(storedRank) && storedRank !== localRanks[id]) {
      localRanks[id] = storedRank;
      manualRanks[id] = true;
    }
  }
}

function setManualGroup(memberId: string, value: string): void {
  localGroups[memberId] = value;
  manualGroups[memberId] = true;
}

// Winner·Medalist 는 한 달에 1명(2027-01-02 결정). Host 도 1명이다(서버 save_meeting_results 'Host 는 한 명만',
// 다음 달 입력 담당이 한 명으로 정해져야 함). 다른 회원이 이미 가진 시상을 고르면 그 회원의 시상을 비우고
// 옮긴다. 중복이 표에 남아 확인 창을 지나 서버 거절로 처음 알게 되는 일을 없앤다.
const SINGLE_RANKS: readonly string[] = ['Winner', 'Medalist', 'Host'];

function setManualRank(memberId: string, value: string): void {
  if (SINGLE_RANKS.includes(value)) {
    const moved: string[] = [];
    for (const row of props.monthlyData) {
      const id = row.member_id;
      if (id === memberId || localRanks[id] !== value) continue;
      delete localRanks[id];
      // 비운 회원은 직접 지정(빈 값)으로 둔다. 자동 계산이 같은 시상을 되돌려 주지 않게 한다.
      manualRanks[id] = true;
      vacatedRanks[id] = value;
      moved.push(row.member_name);
    }
    if (moved.length) {
      const to = props.monthlyData.find((row) => row.member_id === memberId)?.member_name ?? '';
      const text = `${value} 이동: ${moved.join(', ')} → ${to} · 월 1명`;
      announce(text);
      rankMoveNote.value = text;
    } else {
      rankMoveNote.value = '';
    }
  } else {
    rankMoveNote.value = '';
  }
  // 덮어쓴 시상(예: Medalist 보유자에게 Winner)은 자동 계산이 다른 회원에게 다시 주지 않는다 — 직접 지정한
  // 회원은 자동 계산이 건드리지 않기 때문이다. 비어 버린 시상은 vacantRanks 가 저장 줄 주의로 알린다.
  localRanks[memberId] = value;
  manualRanks[memberId] = true;
  delete vacatedRanks[memberId];
  // 관리자가 시상을 직접 다시 골랐으면 미복원 안내는 끝난 일이다.
  delete rankNotRestored[memberId];
}

const manualCount = computed(() => Object.keys(manualGroups).length + Object.keys(manualRanks).length);

// 수동 지정을 모두 풀고 자동 계산값으로 되돌린다.
function resetManual(): void {
  [manualGroups, manualRanks].forEach((map) => Object.keys(map).forEach((k) => delete map[k]));
  storedManualCount.value = 0;
  [localGroups, localRanks].forEach((map) => Object.keys(map).forEach((k) => delete map[k]));
  Object.keys(vacatedRanks).forEach((k) => delete vacatedRanks[k]);
  rankMoveNote.value = '';
  computeAutoFields();
  announce('직접 지정 해제 · 자동 계산값 적용');
  // 눌렀던 버튼(안내 줄)은 직접 지정이 0칸이 되며 사라진다. 초점을 저장 버튼으로 옮긴다.
  void nextTick(() => saveBarSaveRef.value?.$el?.focus());
}

// 편집 진입 때 되살린 저장값 직접 지정까지 지우는 되돌리기는 실행 취소가 없어 한 번 묻는다.
// 이번 편집에서 고른 칸만 있으면 바로 되돌린다(다시 고르면 된다).
function requestResetManual(): void {
  if (storedManualCount.value === 0) {
    resetManual();
    return;
  }
  const names = props.monthlyData
    .filter((row) => manualGroups[row.member_id] || manualRanks[row.member_id])
    .map((row) => row.member_name)
    .sort((a, b) => a.localeCompare(b, 'ko'));
  askConfirm({
    title: '자동 계산으로 되돌리기',
    lines: [
      { text: `저장값 직접 지정 ${storedManualCount.value}칸 포함 해제`, danger: true },
      `대상 회원: ${names.join(', ')}`,
      '조·시상을 자동 계산값으로 변경 · 저장 전까지 기록 유지',
    ],
    okLabel: '직접 지정 해제',
    cancelLabel: '돌아가기',
    destructive: true,
    onOk: resetManual,
  });
}

// ── 스코어 입력 검증 ──────────────────────────────────────────────────────────
// 여기 스코어는 총타수가 아니라 오버파 기준값이라 실제 기록은 한 자리~두 자리다.
// 자릿수를 잘못 눌러 세 자리가 들어가면 조 편성·차월 핸디까지 통째로 어긋나므로
// 저장 전에 막는다.
const SCORE_MIN = -20;
const SCORE_MAX = 60;
// 서버(save_meeting_results)는 손질한 원문 문자열을 ^-?\d{1,3}$ 로 검사한다. 화면 검증·Net·조 계산도
// 같은 규칙 하나로 읽어야 "5.0"·"+5"·"1e1" 처럼 화면에서 통과하고 저장에서 거절되는 값이 생기지 않는다.
const SCORE_PATTERN = /^-?\d{1,3}$/;
function parseScore(raw: string | undefined): number | null {
  const t = (raw ?? '').trim();
  if (!SCORE_PATTERN.test(t)) return null;
  const n = Number(t);
  return n < SCORE_MIN || n > SCORE_MAX ? null : n;
}

// '-' 만 친 칸은 저장을 눌러 보기 전까지(signFlagged) 오류로 보이지 않는다.
function isScoreInvalid(memberId: string): boolean {
  const raw = localScores[memberId];
  if (!hasScoreInput(raw) && !(isSignOnly(raw) && signFlagged.has(memberId))) return false;
  return parseScore(raw) === null;
}

// 표와 같은 이름순이라 첫 이름이 곧 표에서 첫 오류 칸이다.
const invalidScoreNames = computed(() =>
  props.monthlyData
    .filter((row) => isScoreInvalid(row.member_id))
    .map((row) => row.member_name)
    .sort((a, b) => a.localeCompare(b, 'ko')),
);

// 하단 저장 줄은 한 줄이라 첫 이름과 나머지 인원만 적는다.
function namesBrief(names: string[]): string {
  if (names.length === 0) return '';
  return names.length === 1 ? names[0] : `${names[0]} 외 ${names.length - 1}명`;
}

// 저장을 막은 칸으로 바로 데려간다. 하단 줄에서 눌렀으면 이름 목록이 스크롤 밖 위쪽이다.
const rootEl = ref<HTMLElement | null>(null);
function focusFirstInvalid(): void {
  void nextTick(() => {
    rootEl.value?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
  });
}

// 저장을 눌러 범위 오류에 걸렸는지. 문구는 평소 힌트와 같은 한 벌(scoreRangeText)이고 굵기만 바꾼다.
const validationError = ref(false);
const scoreHintText = computed(() => scoreRangeText(SCORE_MIN, SCORE_MAX, invalidScoreNames.value));

// 당월 핸디가 없는 회원 (3-4). 서버 save_meeting_results 의 no_handicap 과 같은
// 규칙이다 — 스코어가 저장된 적 없는 달은 전원, 이미 저장된 달(사후 수정)은
// 참석·스코어 행만 본다. 직전 달이 미확정이면 resolveHandicap 이 app_hc 를
// null 로 주므로 그 경우도 여기 걸린다. 눌러 봐야 서버가 거절하니 버튼을 잠근다.
const missingHcNames = computed(() =>
  props.monthlyData
    .filter((row) => row.app_hc === null)
    .filter((row) =>
      props.isFutureMonth
      || localAttendance[row.member_id] === true
      || hasScoreInput(localScores[row.member_id]),
    )
    .map((row) => row.member_name),
);
// 표 위 문단·저장 줄·진입 전 안내 공용 문구. 전원 해당(직전 달 결과 미저장)이면 이름 대신 원인 한 줄이다.
const missingHc = computed(() =>
  missingHcText(missingHcNames.value, props.monthlyData.length, prevMonthLabel(props.yearMonth)),
);
// '기록 입력' 버튼을 누르기 전에 저장 가능 여부를 알린다. 치르기 전 달에서 막힐 일을 편집에 들어간 뒤에야
// 알게 되지 않게 한다. 진입은 막지 않는다(참석 응답·날짜 확인은 가능). 저장은 handleSave 가 막는다.
const entryHcNote = computed(() =>
  canManage.value && !isEditing.value && props.isFutureMonth ? missingHc.value.text : '',
);

// Winner·Medalist·Host 는 월 1명. 예전 저장값이 겹쳐 들어온 경우처럼 편집 중 중복이 남아 있으면 저장을 막는다.
const duplicateRankText = computed(() => {
  if (!isEditing.value) return '';
  return SINGLE_RANKS.map((rank) => {
    const names = rankHolderNames(rank);
    return names.length > 1 ? `${rank} ${names.length}명 지정(${names.join(', ')})` : '';
  }).filter(Boolean).join(' · ');
});

watch(
  localScores,
  () => {
    computeAutoFields();
    // 고치는 즉시 경고를 거둔다. 남겨 두면 이미 고친 뒤에도 야단맞는 것처럼 보인다.
    if (validationError.value && invalidScoreNames.value.length === 0) validationError.value = false;
  },
  { deep: true },
);

// 자동 계산이라면 누군가 받았을 시상인데 지금 아무도 갖지 않은 시상. 직접 지정으로 덮어써(예: Medalist
// 보유자에게 Winner) 비거나, 손으로 비운 경우다. 저장은 막지 않고(시상 없는 달도 저장 가능) 저장 줄 주의로 알린다.
const vacantRanks = computed<string[]>(() => {
  if (!isEditing.value) return [];
  const expected = new Set<string>(
    Object.values(computeResults(scoredRows(), { resetToStd: isStdResetMonth(props.yearMonth) }))
      .map((r) => r.result_rank)
      .filter(Boolean),
  );
  return SINGLE_RANKS.filter((rank) => expected.has(rank) && rankHolderIds(rank).length === 0);
});

// 저장을 막는 사유 문단 id. 막힌 저장 버튼(aria-disabled)이 이 문단을 설명으로 잇는다.
const saveBlockedBy = computed<string | undefined>(() => {
  if (missingHcNames.value.length > 0) return 'monthly-missing-hc';
  if (duplicateRankText.value) return 'monthly-dup-rank';
  // 잠금 해제 편집에서 바뀐 값이 없으면 저장할 것이 없다. 눈으로도 막힌 버튼(흐림)과 저장 줄 문장으로 보인다.
  if (unlockReason.value && !isDirty.value) return 'monthly-unlock-no-change';
  return undefined;
});

// 표 위 저장 막힘 문단(오류색). 여러 건이 겹치면 한 상자에 모아 가장 중요한 1건만 보이고 나머지는 '외 N건'으로 접는다.
// 순서는 저장 줄 상태 문장·handleSave 검사 순서와 같다(당월 핸디 > 스코어 범위 > 시상 중복).
// 접힌 문단도 DOM 에 남는다(v-show). 저장 버튼·스코어 칸의 aria-describedby 는 숨은 문단도 설명으로 읽는다.
const blockNoteIds = computed<string[]>(() => {
  if (!isEditing.value) return [];
  const ids: string[] = [];
  if (missingHcNames.value.length > 0) ids.push('monthly-missing-hc');
  if (invalidScoreNames.value.length > 0) ids.push('monthly-score-hint');
  if (duplicateRankText.value) ids.push('monthly-dup-rank');
  return ids;
});
const blockNotesExpanded = ref(false);
watch(() => blockNoteIds.value.length, (n) => {
  if (n <= 1) blockNotesExpanded.value = false;
});
function blockNoteVisible(id: string): boolean {
  return blockNotesExpanded.value || blockNoteIds.value[0] === id;
}

const UNLOCK_NO_CHANGE_TEXT ='변경 없음 · 저장 불필요(수정 사유 미기록) · 취소로 편집 종료';

// 저장 단축키(Ctrl/⌘+S). 편집 중에만 브라우저 '페이지 저장' 창 대신 저장 버튼과 같은 handleSave 로 간다.
// 확인 창 등 모달이 열려 있으면 그 창이 키보드를 맡는다. 한글 입력 상태에서도 잡히도록 key 대신 code 를 본다.
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (!isEditing.value || !canManage.value) return;
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.code !== 'KeyS') return;
  e.preventDefault();
  if (e.isComposing || document.querySelector('[aria-modal="true"]')) return;
  handleSave();
});
const SAVE_SHORTCUT = 'Control+S Meta+S';

// 막힌 저장 버튼 모양. disabled 가 아니라 aria-disabled 라 초점은 받는다.
const SAVE_BLOCKED_CLASS = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

function handleSave(): void {
  if (props.saveState === 'saving') return;
  // aria-disabled 버튼은 눌린다. 반응 없이 끝나지 않게 막힌 사유를 한 번 더 읽힌다.
  if (missingHcNames.value.length > 0) {
    announce(missingHc.value.all ? missingHc.value.text : '당월 핸디 없어 저장 불가 · 직전 달 결과 저장 후 저장 가능');
    return;
  }
  // 부호만 남은 칸('-')도 저장에서는 범위 오류다. 표시를 켜고 그 칸으로 데려간다.
  for (const row of props.monthlyData) {
    if (isSignOnly(localScores[row.member_id])) signFlagged.add(row.member_id);
  }
  if (invalidScoreNames.value.length > 0) {
    validationError.value = true;
    focusFirstInvalid();
    return;
  }
  if (duplicateRankText.value) {
    announce(`${duplicateRankText.value} · 1명만 남기고 저장`);
    return;
  }
  // 잠금 해제 편집에서 바뀐 값 없이 저장하면 '수정했다'는 사유만 모임 메모에 남는다. 저장하지 않는다.
  if (unlockReason.value && !isDirty.value) {
    unlockNoChangeTried.value = true;
    announce(UNLOCK_NO_CHANGE_TEXT);
    return;
  }
  validationError.value = false;
  const lines = saveSummaryLines();
  // 변경 없이 누른 저장. 차월 핸디 재계산 등으로 다시 저장할 수는 있어 막지 않고, 확인 창 첫 줄에 알린다.
  if (!isDirty.value) lines.unshift('변경 없음 · 같은 값으로 다시 저장');
  const hasDelete = hasDangerLine(lines);
  askConfirm({
    title: '저장 확인',
    lines,
    // 기록이 지워지는 저장이면 확인 버튼도 위험 표시로 바꾼다. 색만으로 가르지 않도록 문구도 바꾼다.
    destructive: hasDelete,
    okLabel: hasDelete ? '삭제 포함 저장' : '저장',
    cancelLabel: '돌아가기',
    onOk: doSave,
  });
}

// 저장 전 요약 — 화면에 이미 나와 있는 입력값(참석·스코어·시상 칸)을 그대로 읽는다.
// 시상은 computeAutoFields 가 채운 localRanks 에서 이름만 찾는다.
// 서버에 스코어가 저장돼 있던 회원 중 이번 저장으로 스코어가 빠지는 회원.
// 불참 전환(칸 아래 '보관'은 편집 중에만 유효)과 참석인 채 스코어 칸을 지운 경우 둘 다
// 저장하면 서버 기록에서 지워진다. 이름 뒤에 사유를 붙인다.
function droppedScoreNames(): string[] {
  return droppedScoreList.value.map((d) => `${d.name}(${d.reason})`);
}

function saveSummaryLines(): ConfirmLine[] {
  const attended = props.monthlyData.filter(
    (row) => localAttendance[row.member_id] === true || !!localScores[row.member_id]?.trim(),
  ).length;
  // 같은 시상이 둘 이상에게 가 있으면 모두 적고 인원을 붙인다. Winner·Medalist·Host 중복은
  // handleSave 가 먼저 막으므로 여기서는 실제로 나오지 않는다(방어용 표기).
  const nameOf = (rank: string): string => {
    const names = rankHolderNames(rank);
    if (names.length === 0) return '미정';
    return names.length === 1 ? names[0] : `${names.join(', ')} (${names.length}명)`;
  };
  const countGroup = (g: string): number => Object.values(localGroups).filter((v) => v === g).length;
  // 스코어를 한 명도 넣지 않은 저장(모임 전 날짜·골프장·참석만 정하는 계획 저장)은 결과 줄이
  // 모두 '미정·0명'이라 읽을 거리만 늘린다. Host 만 직접 정할 수 있으므로 정해졌을 때만 적는다.
  const hasScores = props.monthlyData.some((row) => !!localScores[row.member_id]?.trim());
  const result: ConfirmLine[] = hasScores
    ? [
        `${attended}명 참석`,
        `Winner ${nameOf('Winner')}`,
        `Medalist ${nameOf('Medalist')}`,
        `Host ${nameOf('Host')}`,
        `1등조 ${countGroup('1등조')}명 · 2등조 ${countGroup('2등조')}명`,
        `차월 핸디 ${Object.keys(localNextHc).length}명 산정`,
      ]
    : [
        `${attended}명 참석`,
        ...(rankHolderNames('Host').length ? [`Host ${nameOf('Host')}`] : []),
      ];
  // 주의 : 저장하면 기록이 지워지거나(오류색) 참석으로만 남는 회원. 결과보다 먼저 읽힌다.
  const warn: ConfirmLine[] = [];
  const deleted = droppedScoreNames();
  if (deleted.length) warn.push({ text: `저장 시 스코어 삭제 ${deleted.length}명: ${deleted.join(', ')}`, danger: true });
  if (attendedNoScoreNames.value.length) {
    warn.push(`참석·스코어 없음 ${attendedNoScoreNames.value.length}명: ${namesBrief(attendedNoScoreNames.value)} (참석으로 저장)`);
  }
  // 변경 : 회원 단위 변경 목록(저장값 이전→새 값)·직접 지정·수정 사유. 앞 3명 + '외 N명'만 적는다.
  const change: ConfirmLine[] = [];
  const changed = changedScores(props.monthlyData, localScores);
  if (changed.length) {
    const shown = changed.slice(0, 3).join(', ');
    const rest = changed.length > 3 ? ` 외 ${changed.length - 3}명` : '';
    change.push(`스코어 변경 ${changed.length}명: ${shown}${rest}`);
  }
  const manualNames = props.monthlyData
    .filter((row) => manualGroups[row.member_id] || manualRanks[row.member_id])
    .map((row) => row.member_name);
  // 보조 줄은 이름 1명 + '외 N명'으로 줄인다. 전체 이름은 표(직접 지정 표시·참석 칸)에 있다.
  if (manualNames.length) change.push(`직접 지정한 조·시상 ${manualNames.length}명: ${namesBrief(manualNames)}`);
  if (unlockReason.value) change.push(`수정 사유: ${unlockReason.value}`);
  // 결과만 있는 짧은 저장은 소제목 없이 그대로. 묶음이 둘 이상일 때만 주의·결과·변경 소제목으로 나눈다.
  const grouped = warn.length > 0 || change.length > 0;
  return [
    heading.value,
    ...(warn.length ? [{ text: '주의', section: true } as const, ...warn] : []),
    ...(grouped ? [{ text: '저장 결과', section: true } as const] : []),
    ...result,
    ...(change.length ? [{ text: '변경', section: true } as const, ...change] : []),
  ];
}

function doSave(): void {
  if (props.saveState === 'saving') return;
  emit('save', {
    scores: { ...localScores },
    groups: { ...localGroups },
    ranks: { ...localRanks },
    attendance: { ...localAttendance },
    unlockReason: unlockReason.value ?? undefined,
  });
}

// 저장이 실제로 끝난 뒤에만 편집 모드를 닫는다.
watch(
  () => props.saveState,
  (now, before) => {
    if (before === 'saving' && now === 'idle') {
      isEditing.value = false;
      unlockReason.value = null; // 한 번 저장하면 다시 잠근다. 또 고치려면 사유를 새로 적는다.
      focusEditExit();
    } else if (now === 'error') {
      errorSnapshot.value = snapshot();
      // 저장 중 잠긴 버튼에 있던 초점은 body 로 빠진다. 다시 저장할 버튼으로 옮기고, 버튼 설명으로
      // 실패 사유를 잇는다(alert 낭독이 초점 이동에 끊겨도 버튼에서 다시 읽힌다).
      void nextTick(() => saveBarSaveRef.value?.$el?.focus());
    }
  },
);

// ── 잠금 해제 (4-2) ──────────────────────────────────────────────────────────
const unlockOpen = ref(false);
const unlockInput = ref('');
const unlockError = ref<string | null>(null);
const showUnlock = computed(() => !!props.canUnlock && (props.isManager ?? false) && unlockReason.value === null);

function openUnlock(): void {
  unlockInput.value = '';
  unlockError.value = null;
  unlockOpen.value = true;
}

function confirmUnlock(): void {
  const reason = unlockInput.value.trim();
  if (!reason) {
    unlockError.value = '수정 사유 입력 필요';
    return;
  }
  unlockReason.value = reason;
  unlockOpen.value = false;
  // 편집 중 수정 기한이 지나 저장이 막힌 경우(recovery 'unlock'): 입력을 그대로 두고 사유만 붙인다.
  // 취소 → 잠금 해제 → 재입력을 시키지 않는다. 저장 줄의 실패 문구는 지우고 저장 버튼으로 초점을 옮긴다.
  if (isEditing.value) {
    emit('clear-save-error');
    announce('잠금 해제 · 입력값 유지 · 저장 가능');
    void nextTick(() => saveBarSaveRef.value?.$el?.focus());
    return;
  }
  // canManage 가 참이 된 뒤 watch 가 입력값을 비우므로, 그다음에 시드한다.
  void nextTick(enterEdit);
}

// ── 입력값 복사 (재로그인·수정 기한 지남) ─────────────────────────────────────
// 재로그인·취소는 입력을 지운다. 손으로 옮겨 적지 않도록 지금 입력을 표 모양 글자(탭 구분)로 복사한다.
// 엑셀·메모·메신저에 그대로 붙여 넣을 수 있다. 클립보드를 쓸 수 없으면 글자 상자 창을 띄워 직접 고르게 한다.
const copyFallbackOpen = ref(false);
const copyText = ref('');
function inputAsText(): string {
  const lines = [heading.value, ['이름', '참석', '스코어', '결과조', '시상'].join('\t')];
  for (const row of sortedMonthlyData.value) {
    const id = row.member_id;
    const score = localScores[id]?.trim() ?? '';
    const present = localAttendance[id] === true || score !== '';
    lines.push([row.member_name, present ? '참석' : '불참', score, localGroups[id] ?? '', localRanks[id] ?? ''].join('\t'));
  }
  return lines.join('\n');
}
async function copyInput(): Promise<void> {
  copyText.value = inputAsText();
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
    await navigator.clipboard.writeText(copyText.value);
    copyState.value = 'done';
    announce('입력값 복사 완료 · 메모·메신저에 붙여 넣어 보관');
  } catch {
    copyFallbackOpen.value = true;
  }
}

function cancelEdit(): void {
  clearLocal();
  if (props.manualDate !== baselineDate) emit('update:manualDate', baselineDate);
  if (props.manualCourse !== baselineCourse) emit('update:manualCourse', baselineCourse);
  isEditing.value = false;
  unlockReason.value = null;
  emit('clear-save-error');
  focusEditExit();
}

// 변경분이 있으면 한 번 더 묻는다. 없으면 바로 닫는다.
function requestCancel(): void {
  if (!isDirty.value) {
    cancelEdit();
    return;
  }
  askConfirm({
    title: '수정 취소',
    lines: ['저장하지 않은 입력 있음. 취소하면 입력한 내용 삭제'],
    okLabel: '입력 폐기',
    cancelLabel: '계속 수정',
    destructive: true,
    onOk: cancelEdit,
  });
}

// ── 확인 창 (저장 전 요약·입력 폐기 공용) ─────────────────────────────────────
// 기록이 지워지는 줄은 danger 로 표시해 오류색으로 그린다(ConfirmLine, monthly/saveErrors.ts).
const confirmDlg = reactive({
  open: false,
  title: '',
  lines: [] as ConfirmLine[],
  okLabel: '',
  cancelLabel: '',
  destructive: false,
  onOk: null as (() => void) | null,
});

function askConfirm(opts: {
  title: string; lines: ConfirmLine[]; okLabel: string; cancelLabel: string; onOk: () => void; destructive?: boolean;
}): void {
  Object.assign(confirmDlg, { destructive: false }, opts, { open: true });
}

function acceptConfirm(): void {
  const run = confirmDlg.onOk;
  confirmDlg.open = false;
  confirmDlg.onOk = null;
  run?.();
}

// ── 줄 상세 (디스클로저) ─────────────────────────────────────────────────────
// 좁은 화면에서는 기준핸디·차월 핸디·결과조 열이 숨는다. 회원 이름을
// 누르면 그 회원의 값을 숨은 것까지 모아 보여 준다.
// md 부터는 열이 전부 보여 창을 열어도 표와 같은 내용이라 아예 열지 않는다.
// detailRow 는 창을 닫아도 비우지 않는다 — 닫히는 동안 내용이 사라지면
// 사라지는 애니메이션이 빈 상자로 보인다.
const compact = useCompactTable('md');

// 그달까지의 연간 순위 표기. 규칙(평균 스코어·참석 50% 미만 제외·동점 공동)은 랭킹 화면과 같고
// (data getMonthlyData → lib/ranking ranksFromRounds), 같은 순위가 둘 이상이면 랭킹·나의 기록처럼 '공동'을 붙인다.
// 누구에게도 순위가 없으면(0회 연도 순위 차단 등) 제외 안내도 하지 않는다.
const yearlyRankCounts = computed(() => {
  const counts = new Map<number, number>();
  for (const row of props.monthlyData) {
    if (row.yearly_rank !== null) counts.set(row.yearly_rank, (counts.get(row.yearly_rank) ?? 0) + 1);
  }
  return counts;
});
function isYearlyTied(row: MonthlyRow): boolean {
  return row.yearly_rank !== null && (yearlyRankCounts.value.get(row.yearly_rank) ?? 0) > 1;
}
// 스코어가 있는데 순위가 없으면 참석 기준 미달로 빠진 회원이다.
function isYearlyExcluded(row: MonthlyRow): boolean {
  return row.score !== null && row.yearly_rank === null && yearlyRankCounts.value.size > 0;
}
const YEARLY_EXCLUDED_TEXT = '순위 제외 · 참석 50% 미만';
// 좁은 화면의 편집 모드에서는 표가 가로 스크롤을 맡는다. (3-3)
const tableScrolls = computed(() => isEditing.value && compact.value);

// 좁은 화면 편집 모드의 표 상자 높이. 표 상자는 main(스크롤 영역) 안에서 하단 고정 저장 줄과
// 겹치지 않아야 마지막 회원 줄이 가리지 않는다. main 높이 = 화면 − 상단 헤더(h-14, sm 이상 h-16)
// − 하단 탭 바(h-14 + 안전 영역) − 두 테두리(Layout.vue). 큰 쪽(4rem + 3.5rem)에 테두리·여유 0.25rem을
// 더해 7.75rem 을 빼고, 저장 줄은 실패 사유·주의 문구로 줄 수가 바뀌므로 실제 높이를 재서 뺀다.
// 재기 전(첫 그림)에는 한 줄짜리 저장 줄 높이(약 4rem)로 둔다.
const saveBarEl = ref<HTMLElement | null>(null);
const saveBarHeight = ref(0);
useResizeObserver(saveBarEl, (entries) => {
  const entry = entries[0];
  if (!entry) return;
  saveBarHeight.value = Math.ceil(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
});
const tableMaxHeightStyle = computed(() => ({
  '--monthly-table-max-h': `calc(100dvh - 7.75rem - env(safe-area-inset-bottom, 0px) - ${
    saveBarHeight.value > 0 ? `${saveBarHeight.value}px` : '4rem'
  })`,
}));
// 저장 줄에 상태 한 줄 말고 실패·시상 이동·주의 문구가 붙었는지. 좁은 화면에서는 글 칸을 한 줄 전체로 펴고
// 버튼 줄을 아래로 내린다(버튼 옆 약 200px 에서 문구가 여러 줄로 접혀 표 상자 높이를 먹던 문제).
// 좁은 화면 저장 줄은 문장 층을 줄인다. 우선순위: 저장 실패 > 저장 막힘 > 시상 이동 > 주의.
// 시상 이동 문장은 바로 낭독(announce)되고 표의 시상 칸에도 '이동으로 비움'이 남으므로, 실패·막힘·주의가
// 함께 있으면 좁은 화면에서만 감춘다. 주의 줄(저장 시 스코어 삭제 등)은 실패 중에도 남긴다(9차 결정).
const barBlocked = computed(() =>
  invalidScoreNames.value.length > 0 || missingHcNames.value.length > 0 || !!duplicateRankText.value,
);
const moveNoteYields = computed(() =>
  (props.saveState === 'error' && !errorStale.value) || barBlocked.value || !!saveBarNotice.value.brief,
);
const barStacked = computed(() =>
  props.saveState === 'error' || (!!rankMoveNote.value && !moveNoteYields.value) || !!saveBarNotice.value.brief,
);
// 좁은 화면 저장 줄 글 칸 높이 상한: 약 4줄(5rem), 낮은 가로 화면은 화면 높이의 20%. 넘치면 칸 안에서 스크롤한다.
const BAR_TEXT_CAP = 'max-md:basis-full max-md:max-h-[min(5rem,20dvh)] max-md:overflow-y-auto';
// 높이 상한에 걸려 안내가 넘칠 때만 글 칸을 Tab 정지·이름 있는 영역으로 둔다(키보드로 칸 안 스크롤).
// 넘치지 않는데 초점을 받으면 빈 정지가 하나 는다. 글 칸 문구를 만드는 값이 바뀐 뒤(DOM 반영 후 1회)와
// 칸 크기가 바뀔 때만 다시 잰다. 컴포넌트 갱신마다(점수 한 글자마다) 재면 매번 강제 레이아웃이 일어난다.
const barTextEl = ref<HTMLElement | null>(null);
const barTextOverflows = ref(false);
function measureBarText(): void {
  const el = barTextEl.value;
  const next = !!el && el.scrollHeight > el.clientHeight + 1;
  if (next !== barTextOverflows.value) barTextOverflows.value = next;
}
// 좁은 화면 저장 실패 중 복구 안내 펼침. 실패 사유 한 줄만 보이고 복구 문구는 낭독용으로 남긴다(alert 안).
const barRecoveryOpen = ref(false);
const barCondensed = computed(() => props.saveState === 'error' && !errorStale.value);
watch(() => props.saveState, (state) => {
  if (state !== 'error') barRecoveryOpen.value = false;
});
// 아직 치르지 않은 달의 읽기 화면은 차월 핸디·스코어·Net·결과가 전부 '-' 라 열을 뺀다.
const showResultCols = computed(() => !props.isFutureMonth || isEditing.value);

// 핸디 규칙 도움말. 차월 핸디 열은 좁은 화면에서 숨겨지므로 열 제목이 아니라
// 항상 보이는 컨트롤 줄에 둔다.
const showHcHelp = ref(false);
const detailRow = ref<MonthlyRow | null>(null);
const detailOpen = ref(false);

// 본인 줄의 이름·참석 칸. 이름 칸은 상세가 아니라 참석 창이 열리므로, 상세(점선·회색)와
// 달리 실선·초록·달력 아이콘으로 구분한다.
// 모바일은 줄 높이를 늘리지 않고 칸 여백(py-2)을 버튼이 먹어 44px 를 채운다.
// 분기점은 상세 버튼(RowDetailButton compact-below="md")·useCompactTable('md')와 같은 md.
// 가로 휴대폰(640~767px)에서도 두 버튼이 44px·같은 음수 여백이라 줄 높이가 갈리지 않는다.
// 포커스 링 offset 0: 밑줄 텍스트 버튼은 표 칸·문단 안에 붙어 있어 offset 2px 링이 옆 칸·글자를 덮는다.
// DESIGN.md "Focus: offset 2px" 의 예외("자동 계산으로 되돌리기" 버튼도 같다).
const ATTENDANCE_BUTTON_CLASS =
  '-mx-1 -my-2 md:my-0 md:pointer-coarse:-my-2 inline-flex min-h-11 md:min-h-8 md:pointer-coarse:min-h-11 items-center gap-1 rounded-sm px-1 py-1 text-left underline decoration-solid decoration-primary underline-offset-4 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring';

// 표 위 안내 문단 속 글자 버튼('자동 계산으로 되돌리기'·'외 N건 보기'). 모바일과 sm 이상 터치 태블릿은 44px,
// sm 이상 마우스는 글자 높이. 포커스 링 offset 0 은 위 예외와 같은 이유다.
const INLINE_TEXT_BUTTON_CLASS =
  'inline-flex min-h-11 items-center rounded-sm px-1 font-medium underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:pointer-coarse:min-h-11';

// 본인 표시 "나" 배지. 내 상태 줄과 표의 본인 줄 두 곳이 같은 모양을 쓴다(연간 랭킹과 같은 테두리 배지).
const SELF_BADGE_CLASS =
  'inline-flex items-center rounded-sm border border-primary px-1 text-[13px] font-bold leading-5 text-primary-strong';

// 편집 모드 참석 토글(Button size="cell" variant="outline" 위에 덮는 상태 색).
// 참석은 초록 테두리·옅은 초록 바탕·짙은 초록 글자, 불참은 입력 테두리·보통 굵기·흐린 글자.
// outline 의 호버(accent 면·글자색)는 상태 색을 바꾸므로 상태마다 호버를 다시 정한다.
// sm 이상이라도 터치 기기(태블릿)는 표 칸 조작을 44px 로 둔다. cell 규격(sm 이상 28px)은 마우스 기준이다.
// 핸디 정책 표 인간미 칸과 같은 sm:pointer-coarse 규칙이다.
const CELL_TOUCH = 'sm:pointer-coarse:h-11';
// 하단 저장 줄 버튼(size="bar", sm 이상 28px)도 터치 태블릿에서는 표 칸과 같은 44px 로 되돌린다.
const BAR_TOUCH = 'sm:pointer-coarse:h-11';
const ATTENDANCE_TOGGLE_BASE = `min-w-16 gap-1 font-semibold ${CELL_TOUCH}`;
const ATTENDANCE_TOGGLE_ON_CLASS = `${ATTENDANCE_TOGGLE_BASE} border-primary bg-primary/10 text-primary-strong hover:bg-primary/10 hover:text-primary-strong`;
const ATTENDANCE_TOGGLE_OFF_CLASS = `${ATTENDANCE_TOGGLE_BASE} font-normal text-muted-foreground hover:bg-muted/50 hover:text-muted-foreground`;

function openDetail(row: MonthlyRow): void {
  detailRow.value = row;
  detailOpen.value = true;
}

// 창을 열어 둔 채 화면을 넓히면 뒤의 표에 같은 값이 드러난다 — 그때는 닫는다.
watch(compact, (isCompact) => {
  if (!isCompact) detailOpen.value = false;
});

// 참석 표기는 표와 상세가 같아야 한다.
// 편집 중에는 관리자가 고친 값(저장될 값), 아직 치르지 않은 달은 회원 응답, 치른 달은 저장값이다.
// 치른 달의 참석 판정. 서버(save_meeting_results)와 같은 규칙: 참석 표시 또는 스코어 있음.
// 헤더 참석 인원·내 상태·상세 창·저장 토스트가 모두 이 기준을 쓴다. 스코어 유무는 따로 적는다.
function isPresent(row: MonthlyRow): boolean {
  return row.attended || row.score !== null;
}
// 표 줄 안 주의 글자. --warning 은 카드 위 4.66:1 이라 Winner 틴트·호버가 얹히면 4.5 밑으로 내려간다.
// 같은 호박색을 먹색 쪽으로 12% 당긴 전역 토큰(--warning-text, index.css)으로 어느 줄 바탕에서도 4.9:1 이상을 지킨다.
// 파생색은 :root 한 곳에만 둔다(DESIGN.md 토큰 단일 출처).
const ROW_WARNING_TEXT = 'text-warning-text';
function responseLabel(v: boolean | null | undefined): { text: string; class: string } {
  if (v === true) return { text: '참석', class: 'text-primary-strong' };
  if (v === null) return { text: '미정', class: ROW_WARNING_TEXT };
  // 불참은 잘못이 아니다. 빨강(오류·파괴 전용) 대신 치른 달·편집 칸의 '불참'과 같은 흐린 잉크로 둔다.
  // 미응답(보통 굵기)과는 굵기와 글자로 가른다.
  if (v === false) return { text: '불참', class: 'text-muted-foreground' };
  return { text: '미응답', class: 'text-muted-foreground font-normal' };
}
function attendanceLabel(row: MonthlyRow): { text: string; class: string } {
  if (isEditing.value) {
    return localAttendance[row.member_id] === true
      ? { text: '참석', class: 'text-primary-strong' }
      : { text: '불참', class: 'text-muted-foreground font-normal' };
  }
  if (props.isFutureMonth) return responseLabel(responses.value[row.member_id]);
  return isPresent(row)
    ? { text: '참석', class: 'text-primary-strong' }
    : { text: '불참', class: 'text-muted-foreground font-normal' };
}
// 참석 토글 설명: 보관·미복원 안내와 회원 응답 메모. 버튼 단위로 이동하는 낭독기도 응답과 다르게 입력 중인지 듣는다.
function attendanceDescribedBy(row: MonthlyRow): string | undefined {
  const ids = [
    attendanceNote(row.member_id) ? `monthly-cleared-${row.member_id}` : '',
    responseNote(row) ? `monthly-response-${row.member_id}` : '',
  ].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}
// 편집 칸 아래에 적는 회원 응답. 편집 값과 같으면 적지 않는다.
function responseNote(row: MonthlyRow): string | null {
  if (!props.isFutureMonth) return null;
  const v = responses.value[row.member_id];
  if ((v === true) === (localAttendance[row.member_id] === true)) return null;
  // 미응답 회원은 "응답 미응답"이 아니라 "응답 없음"이다.
  return v === undefined ? '응답 없음' : `응답 ${responseLabel(v).text}`;
}
// 골프장이 아직 없으면 구분자('-')를 아예 붙이지 않는다 — "2026년 8월 1일 - "
// 처럼 구분자만 남는 문제 (P1-1)
// 한 줄짜리 표제. 빈 화면 문구와 상세 창의 부제에 쓴다.
const heading = computed(() =>
  formatMeetingHeading(props.selectedMonth, props.meetingDate, props.courseName),
);

// h1 은 날짜가 주인공이고 골프장은 딸린 설명이다 — 나의 기록의
// "나의 기록 — 홍길동 님" 과 같은 짜임으로 맞춘다.
const headingDate = computed(() => formatDate(props.meetingDate) || formatYearMonth(props.selectedMonth));
// 모임 행이 없는 달의 날짜는 첫째 토요일로 잡은 추정값이다. 참석 창(AttendancePanel)과 같이 '예정'을 붙여
// 확정된 날짜로 읽히지 않게 한다. 날짜가 없어 연월만 보일 때는 붙이지 않는다.
const headingTentative = computed(() => !!props.meetingDateTentative && !!formatDate(props.meetingDate));
// 표 caption·빈 화면·상세 창 부제에 쓰는 표제. 저장 확인 창은 저장할 값이라 heading 그대로 쓴다.
const displayHeading = computed(() => {
  if (!headingTentative.value) return heading.value;
  const course = props.courseName?.trim();
  return `${headingDate.value} 예정${course ? ` - ${course}` : ''}`;
});
const headingCourse = computed(() => props.courseName?.trim() ?? '');

// 치른 달 읽기 모드는 Net 낮은 순으로도 볼 수 있다(열 제목 버튼). 기본은 이름순이고,
// 편집 중에는 입력 순서가 흔들리지 않게 이름순으로 고정한다. Net 없는 회원(불참·스코어 없음)은 뒤로 보낸다.
const sortByNet = ref(false);
const netSortActive = computed(() => sortByNet.value && !isEditing.value && !props.isFutureMonth);
const canSortByNet = computed(() => !isEditing.value && !props.isFutureMonth);

const sortedMonthlyData = computed(() => {
  const byName = [...props.monthlyData].sort((a, b) => a.member_name.localeCompare(b.member_name, 'ko'));
  if (netSortActive.value) {
    const net = (row: MonthlyRow): number => row.net_score ?? Number.POSITIVE_INFINITY;
    return byName.sort((a, b) => net(a) - net(b));
  }
  if (!unansweredFirst.value || !props.isFutureMonth) return byName;
  const res = responses.value;
  const unanswered = (row: MonthlyRow): number => (res[row.member_id] === undefined ? 0 : 1);
  return byName.sort((a, b) => unanswered(a) - unanswered(b));
});

// ── 내 상태 ────────────────────────────────────────────────────────────────────
// 회원이 이 화면에서 가장 먼저 찾는 것은 자기 줄이다. 표 위 한 줄에 모으고 표에서도 본인 줄을 칠한다.
const selfId = computed(() => (currentMember.value ? String(currentMember.value.id) : null));
const selfRow = computed(() => props.monthlyData.find((row) => row.member_id === selfId.value) ?? null);
const isSelf = (row: MonthlyRow): boolean => row.member_id === selfId.value;

// 줄 바탕. 본인 줄이 Winner 강조보다 앞선다. 고정 열(회원)은 불투명 바탕 위에 ::before 로 같은 틴트를 얹는다.
// 틴트 농도는 그 위 의미색 글자 대비로 정한다(card 위 합성값).
//  - Winner 줄 primary 5%: Net 4.64·4.66, 주의(ROW_WARNING_TEXT) 5.3. 호버로 더 짙게 하지 않는다(10% 는 Net 4.34).
//  - 일반 줄 호버 muted 30%: 주의 원색(--warning) 4.54, Net 4.8 이상. 50% 는 주의 4.46 이라 미달.
const ROW_TINT_WINNER = 'bg-primary/5 transition-colors';
const ROW_TINT_HOVER = 'hover:bg-muted/30 transition-colors';
function rowClass(row: MonthlyRow): string {
  if (isSelf(row)) return 'bg-row-self transition-colors';
  if (winnerIds.value.has(row.member_id)) return ROW_TINT_WINNER;
  return ROW_TINT_HOVER;
}
function stickyTint(row: MonthlyRow): string {
  if (isSelf(row)) return 'before:bg-row-self';
  if (winnerIds.value.has(row.member_id)) return 'before:bg-primary/5';
  return 'group-hover:before:bg-muted/30';
}

// ── 아직 치르지 않은 달의 응답 분포 ─────────────────────────────────────────────
const responseCounts = computed(() => {
  const c = { attend: 0, undecided: 0, absent: 0, none: 0 };
  const res = responses.value;
  for (const row of props.monthlyData) {
    const v = res[row.member_id];
    if (v === true) c.attend++;
    else if (v === null) c.undecided++;
    else if (v === false) c.absent++;
    else c.none++;
  }
  return c;
});

// ── 편집 기한 ─────────────────────────────────────────────────────────────────
// Monthly.vue isEditableMonth 와 같은 규칙: 모임일 + 3일 23:59 까지. 그 뒤 전월 Host 는 고칠 수 없고
// 관리자는 잠금 해제(사유 기록)로만 고친다. 규칙은 monthly/editDeadline.ts 한 곳에서 가져온다.
const editDeadlineLabel = computed(() => deadlineLabelOf(props.meetingDate));

// 모임일이 지났는데 결과가 아직 없는 달의 상태 한 줄. 사전 응답을 참석 기록으로 읽지 않게 한다.
const awaitingNote = computed(() => {
  if (!props.awaitingResults || isEditing.value) return '';
  if (!editDeadlineLabel.value) return '결과 입력 전';
  // 기한이 지난 뒤에는 지난 날짜를 '까지'로 보이지 않는다. 그 뒤 입력은 관리자 잠금 해제(사유 기록)로만 된다.
  return props.isEditable
    ? props.selfIsPrevHost
      ? `결과 입력 전 · 내 입력 차례(전월 Host) · ${editDeadlineLabel.value}까지`
      : `결과 입력 전 · ${editDeadlineLabel.value}까지 ${props.prevHostName ? `${props.prevHostName}(전월 Host)` : '전월 Host'} 입력`
    : `결과 입력 전 · 입력 기한 ${editDeadlineLabel.value} 지남 · 관리자 잠금 해제로 입력`;
});
const editRuleNote = computed(() => {
  if (props.isFutureMonth || isEditing.value || !editDeadlineLabel.value) return '';
  if (canManage.value) return `수정 기한 ${editDeadlineLabel.value}까지(모임일+${EDIT_GRACE_DAYS}일)`;
  if (showUnlock.value) return `수정 기한(모임일+${EDIT_GRACE_DAYS}일) 지남 · 잠금 해제 후 사유 기록과 함께 수정`;
  if (props.isManager) return `수정 기한 ${editDeadlineLabel.value} 지남(모임일+${EDIT_GRACE_DAYS}일) · 수정은 관리자에게 요청`;
  // 일반 회원: 기한 안에는 Host·관리자가 스코어·시상을 고칠 수 있어 순위·시상이 바뀔 수 있다. 기한 뒤에는 적지 않는다.
  if (props.isEditable) return `기록 확정 전 · ${editDeadlineLabel.value}까지 Host·관리자 수정 가능(순위·시상 변동 가능)`;
  return '';
});

// 모임 날짜는 그 달 안에서만 고른다. 다른 달 날짜가 들어가면 편집 기한·기본 달 전환 계산이 어긋난다.
const monthDateMin = computed(() => `${props.selectedMonth}-01`);
const monthDateMax = computed(() => {
  const [y, m] = props.selectedMonth.split('-').map(Number);
  return `${props.selectedMonth}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
});

// 시상 받은 회원. 편집 중에는 저장될 값(localRanks), 읽기 모드는 저장값이다.
// 줄 틴트·머리 요약·저장 확인 창이 모두 이 한 기준을 읽어, 편집 중 표의 시상 칸과 어긋나지 않는다.
function rankHolderIds(rank: string): string[] {
  return isEditing.value
    ? props.monthlyData.filter((r) => localRanks[r.member_id] === rank).map((r) => r.member_id)
    : props.monthlyData.filter((r) => r.result_rank === rank).map((r) => r.member_id);
}
function rankHolderNames(rank: string): string[] {
  const ids = new Set(rankHolderIds(rank));
  return props.monthlyData
    .filter((r) => ids.has(r.member_id))
    .map((r) => r.member_name)
    .sort((a, b) => a.localeCompare(b, 'ko'));
}
const winnerIds = computed(() => new Set(rankHolderIds('Winner')));

const localSelectedYear = computed({
  get: () => props.selectedYear,
  set: (v: string) => emit('update:selectedYear', v),
});
const localSelectedMonth = computed({
  get: () => props.selectedMonth,
  set: (v: string) => emit('update:selectedMonth', v),
});

const localManualDate = computed({
  get: () => props.manualDate,
  set: (v: string) => emit('update:manualDate', v),
});

// ── 골프장 선택 ───────────────────────────────────────────────────────────────
// 값은 계속 이름 문자열 하나(props.manualCourse)로 오간다. 화면에서만
// "목록에서 고르기 / 신규 추가" 두 갈래로 나눠 보여준다.
const NEW_COURSE = '__new__';
const courseChoice = ref('');
const newCourseName = ref('');
const newCourseInput = ref<InstanceType<typeof Input> | null>(null);

// 표 안 조·시상 칸. '-' 는 비움이다.
const GROUP_OPTIONS: SelectOption[] = [
  { value: '', label: '-' },
  { value: '1등조', label: '1등조' },
  { value: '2등조', label: '2등조' },
];
const RANK_OPTIONS: SelectOption[] = [
  { value: '', label: '-' },
  { value: 'Winner', label: 'Winner' },
  { value: 'Medalist', label: 'Medalist' },
  { value: 'Host', label: 'Host' },
];
// 표 안 편집 칸 공통 규격. 모바일은 터치 44px·16px(iOS 확대 방지), sm 이상은 줄 높이에 맞춘 28px.
// Input 의 props 에 없는 속성은 루트 <input> 으로 그대로 내려간다(타입 검사는 객체 바인딩으로 우회).
const SCORE_INPUT_ATTRS = { enterkeyhint: 'next', 'data-score-input': '' } as Record<string, string>;

const courseOptions = computed<SelectOption[]>(() => [
  ...GOLF_COURSES.map((c) => ({ value: c.name, label: c.name })),
  { value: NEW_COURSE, label: '+ 신규 추가' },
]);

const resolvedCourse = computed(() =>
  courseChoice.value === NEW_COURSE ? newCourseName.value.trim() : courseChoice.value,
);

// 바깥에서 값이 바뀐 경우(달 전환 등)만 두 갈래로 되돌려 놓는다.
// 우리가 올린 값이 그대로 되돌아온 것이면 건드리지 않는다 — 신규 입력 도중
// 글자를 지웠을 때 셀렉트가 제멋대로 '선택 안 함' 으로 튀는 걸 막는다.
watch(
  () => props.manualCourse,
  (name) => {
    if (resolvedCourse.value === name) return;
    if (!name) {
      courseChoice.value = '';
      newCourseName.value = '';
    } else if (GOLF_COURSES.some((c) => c.name === name)) {
      courseChoice.value = name;
      newCourseName.value = '';
    } else {
      // 목록에 없는 이름이 이미 저장돼 있던 경우 (예전 자유 입력분)
      courseChoice.value = NEW_COURSE;
      newCourseName.value = name;
    }
  },
  { immediate: true },
);

watch(resolvedCourse, (v) => {
  if (v !== props.manualCourse) emit('update:manualCourse', v);
});

watch(courseChoice, async (v) => {
  if (v !== NEW_COURSE) return;
  await nextTick();
  newCourseInput.value?.focus();
});

// 참석 인원은 저장 토스트(Monthly.vue)와 같은 기준(참석 또는 스코어 있음)으로 센다.
// 스코어 없는 참석이 있으면 스코어 인원을 따로 적어 두 수가 왜 다른지 보인다.
// 편집 중에는 저장될 값(참석 토글·스코어 칸·시상 칸)으로 센다. 표의 입력 칸과 머리 요약이 같은 값을 보인다.
const stats = computed(() => {
  let attendedCount = 0, scoredCount = 0;
  for (const d of props.monthlyData) {
    const hasScore = isEditing.value ? hasScoreInput(localScores[d.member_id]) : d.score !== null;
    const present = isEditing.value ? localAttendance[d.member_id] === true || hasScore : isPresent(d);
    if (present) attendedCount++;
    if (hasScore) scoredCount++;
  }
  const names = (rank: string): string => rankHolderNames(rank).join(', ') || '-';
  return { attendedCount, scoredCount, winnerName: names('Winner'), medalistName: names('Medalist') };
});

// ── 엑셀(CSV) 다운로드 ────────────────────────────────────────────────────────
// 결과 알림(성공·빈 데이터)은 useRecordExport 안에서 처리한다.
const { exportYearlyRecords } = useRecordExport();

const exportYear = computed(() => props.selectedMonth.substring(0, 4));
// 저장 줄 글 칸 재측정. 감시 대상(saveBarNotice → sortedMonthlyData 등)이 모두 선언된 뒤에 둔다.
// 감시자는 만들 때 대상 값을 한 번 읽으므로, 앞에 두면 선언 전 접근(TDZ)으로 setup 이 멈춰 표 전체가 비었다(21차 배포 회귀).
watch(
  [
    barTextEl,
    () => props.saveState,
    () => props.saveError,
    () => props.saveRecovery,
    errorStale,
    barStacked,
    barRecoveryOpen,
    rankMoveNote,
    () => saveBarNotice.value.brief,
    () => missingHcNames.value.join('|'),
    () => invalidScoreNames.value.join('|'),
    duplicateRankText,
    isDirty,
    unlockReason,
  ],
  measureBarText,
  { flush: 'post' },
);
useResizeObserver(barTextEl, measureBarText);
</script>

<template>
  <div ref="rootEl" class="space-y-3" :style="tableScrolls ? tableMaxHeightStyle : undefined">
    <!-- 항상 있는 낭독 영역(시상 미복원 알림). 내용과 함께 새로 넣는 live 영역은 일부 낭독기가 읽지 않는다.
         space-y 간격을 받지 않도록 absolute 인 sr-only 로 둔다. -->
    <p role="status" class="sr-only">{{ liveNote }}</p>
    <!-- 표제 줄. 연간 랭킹·나의 기록과 같은 "제목 + 오른쪽 컨트롤" 한 줄이다.
         sticky 로 붙잡지 않는다 — 붙잡힌 바 위로 표의 고정 셀이 지나가 겹쳤다.
         화면 위에 남는 것은 표의 열 제목뿐이다. -->
    <div class="space-y-2 pt-1">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <!-- 연월 (제목) — 이 화면의 h1 이다. 사이트 이름은 헤더의 일반 텍스트다. -->
        <!-- 편집을 마친 뒤 돌아갈 버튼이 없을 때 초점을 받는 자리(focusHeading). -->
        <CardTitle ref="headingRef" as="h1" class="px-0 min-w-0 wrap-break-word text-lg font-bold text-foreground">
          {{ headingDate }}<span v-if="headingTentative" class="text-sm font-medium text-muted-foreground"> 예정</span>
          <span v-if="headingCourse" class="text-sm font-medium text-muted-foreground">· {{ headingCourse }}</span>
        </CardTitle>

        <!-- 그달 요약. sm 이상에서는 sm:ml-auto 로 컨트롤 쪽(오른쪽)에 붙는다.
             좁은 화면에서는 줄이 접혀 제목 아래로 내려간다. Winner·Medalist 는 편집 중에만 sm 미만에서 숨는다.
             아직 치르지 않은 달은 응답 분포 네 수(참석·미정·불참·미응답)다. sm 미만은 참석·미응답 두 수만
             보이고 미정·불참은 낭독용(max-sm:sr-only)으로 남긴다. 두 수는 표 '참석 여부' 열에도 있어
             첫 회원 줄이 첫 화면 안에 들어오게 요약을 한 줄로 줄인다. -->
        <div v-if="isFutureMonth" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:ml-auto sm:justify-end">
          <!-- 모임일이 지난 달의 네 수는 실제 참석이 아니라 사전 응답이다. 묶음 앞에 이름을 붙인다. -->
          <span v-if="awaitingResults" class="font-medium text-muted-foreground whitespace-nowrap">사전 응답</span>
          <span class="flex items-center gap-1 whitespace-nowrap"><span class="text-muted-foreground">참석</span><span class="font-bold font-mono">{{ responseCounts.attend }}</span>명</span>
          <span class="flex items-center gap-1 whitespace-nowrap max-sm:sr-only"><span class="text-muted-foreground">미정</span><span class="font-bold font-mono">{{ responseCounts.undecided }}</span>명</span>
          <span class="flex items-center gap-1 whitespace-nowrap max-sm:sr-only"><span class="text-muted-foreground">불참</span><span class="font-bold font-mono">{{ responseCounts.absent }}</span>명</span>
          <span class="flex items-center gap-1 whitespace-nowrap"><span class="text-muted-foreground">미응답</span><span class="font-bold font-mono">{{ responseCounts.none }}</span>명</span>
          <Button
            v-if="responseCounts.none > 0"
            type="button"
            size="xs"
            variant="outline"
            :aria-pressed="unansweredFirst"
            :class="cn('shrink-0 gap-1', unansweredFirst && 'border-primary text-primary-strong')"
            @click="unansweredFirst = !unansweredFirst"
          ><Check v-if="unansweredFirst" class="h-4 w-4" aria-hidden="true" />미응답 먼저</Button>
        </div>
        <div v-else class="flex flex-wrap items-center justify-start gap-x-3 gap-y-1 text-sm sm:ml-auto sm:justify-end">
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="font-medium text-muted-foreground whitespace-nowrap">참석 인원</span>
            <span class="font-bold"><span class="font-mono">{{ stats.attendedCount }}</span>명</span>
            <span v-if="stats.scoredCount !== stats.attendedCount" class="whitespace-nowrap text-muted-foreground">(스코어 {{ stats.scoredCount }}명)</span>
          </div>
          <div :class="cn('items-center gap-1.5 min-w-0', isEditing ? 'hidden sm:flex' : 'flex')">
            <RankBadge rank="Winner" class="shrink-0" />
            <span class="font-semibold truncate">{{ stats.winnerName }}</span>
          </div>
          <div :class="cn('items-center gap-1.5 min-w-0', isEditing ? 'hidden sm:flex' : 'flex')">
            <RankBadge rank="Medalist" class="shrink-0" />
            <span class="font-semibold truncate">{{ stats.medalistName }}</span>
          </div>
        </div>

        <!-- 컨트롤은 한 덩어리다. 낱개로 두면 좁은 폭에서 줄이 접힐 때
             왼쪽으로 흩어져 제목 아래에 아무렇게나 붙는다.
             입력 칸·선택 상자·버튼 모두 xs 규격(모바일 32px·16px, sm 이상 28px·13px)이다. -->
        <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
        <!-- 모임 날짜 / 골프장 (치르기 전 달 편집 중) / 저장·취소·기록 입력·수정 (관리자·전월 Host) -->
        <template v-if="canManage">
          <template v-if="isEditing && isFutureMonth">
            <Input
              v-model="localManualDate"
              type="date"
              size="xs"
              :min="monthDateMin"
              :max="monthDateMax"
              ariaLabel="모임일"
              id="monthly-edit-date"
              class="font-mono max-sm:w-[10.25rem] max-sm:shrink-0 sm:w-auto"
            />
            <!-- 골프장은 목록에서 고르는 것이 기본이다. datalist 는 제안일 뿐이라
                 오타가 그대로 저장돼 같은 골프장이 두 개로 갈라졌다. 새 골프장은
                 '신규 추가' 를 고른 뒤 명시적으로 입력한다.
                 좁은 화면: 모임일은 날짜가 다 보이는 고정 폭, 골프장은 그 옆 남은 폭 전체(최소 8rem).
                 모임일이 한 줄을 다 차지하면 골프장이 연·월 줄로 밀려 한 글자 폭까지 줄었다. -->
            <Select
              v-model="courseChoice"
              :options="courseOptions"
              placeholder="골프장 선택"
              aria-label="골프장"
              size="xs"
              class="flex-1 min-w-[8rem] sm:flex-initial sm:w-32 sm:min-w-0"
            />
            <Input
              v-if="courseChoice === NEW_COURSE"
              ref="newCourseInput"
              v-model="newCourseName"
              size="xs"
              ariaLabel="새 골프장명"
              placeholder="새 골프장명"
              class="min-w-0 sm:w-28"
            />
          </template>
          <!-- 저장 중 재클릭은 meeting_results 를 지웠다 다시 넣는 과정을
               겹쳐 돌려 기록이 어긋날 수 있다. 끝날 때까지 잠근다. -->
          <!-- sm 미만은 하단 고정 저장 줄이 저장·취소를 맡는다. 같은 버튼 두 벌이 좁은 툴바를
               차지하고 낭독기에도 두 번 읽힌다. -->
          <!-- 당월 핸디가 빠져 저장할 수 없을 때는 disabled 대신 aria-disabled 로 막는다. 초점이 남아야
               키보드·낭독기 사용자도 버튼에서 막힌 사유(aria-describedby)를 듣는다(DESIGN.md 막힌 항목 규칙).
               누르면 handleSave 가 조기 반환한다. 저장 중에만 disabled 로 잠근다. -->
          <Button
            v-if="isEditing"
            size="xs"
            :class="cn('shrink-0 max-sm:hidden', SAVE_BLOCKED_CLASS)"
            :disabled="props.saveState === 'saving'"
            :aria-disabled="!!saveBlockedBy || undefined"
            :aria-describedby="saveBlockedBy ?? (props.saveState === 'error' ? 'monthly-save-error' : undefined)"
            :aria-keyshortcuts="SAVE_SHORTCUT"
            @click="handleSave"
          >{{ props.saveState === 'saving' ? '저장 중…' : '저장' }}</Button>
          <!-- 취소는 모든 편집 모드에 둔다. 변경분이 있으면 폐기 확인을 거친다. -->
          <Button
            v-if="isEditing"
            size="xs"
            variant="outline"
            class="shrink-0 max-sm:hidden"
            :disabled="props.saveState === 'saving'"
            @click="requestCancel"
          >취소</Button>
          <!-- 아직 치르지 않은 달은 조회 상태로 열고 이 버튼으로 입력에 들어간다. -->
          <Button
            v-else
            size="xs"
            variant="outline"
            class="flex-1 gap-1 sm:flex-none"
            ref="editEntryRef"
            :aria-describedby="entryHcNote ? 'monthly-entry-hc' : undefined"
            @click="enterEdit"
          >
            <PenLine class="h-4 w-4" aria-hidden="true" />{{ isFutureMonth ? '기록 입력' : '수정' }}
          </Button>
        </template>
        <!-- 기한이 지난 달의 관리자 수정. 일반 수정과 구분되게 자물쇠 아이콘을 붙이고,
             아래 안내 줄(editRuleNote)이 기한이 지났다는 것과 사유 기록을 알린다. -->
        <Button
          v-else-if="showUnlock"
          size="xs"
          variant="outline"
          class="flex-2 gap-1 sm:flex-none"
          aria-label="잠금 해제 후 수정"
          aria-describedby="monthly-edit-rule"
          ref="editEntryRef"
          @click="openUnlock"
        >
          <LockOpen class="h-4 w-4" aria-hidden="true" />잠금 해제
        </Button>

        <!-- 연도·월 선택. 연간 랭킹의 연도 선택과 같은 자리·같은 배색이다.
             고를 연도가 하나뿐이면 연도 상자는 띄우지 않는다 (연간 랭킹과 같다). -->
        <template v-if="yearOptions.length > 1">
          <label for="monthly-year" class="sr-only">조회할 연도</label>
          <Select
            id="monthly-year"
            :key="`year-${props.selectRevision ?? 0}`"
            v-model="localSelectedYear"
            :options="yearOptions"
            placeholder=""
            size="xs"
            class="min-w-24 flex-1 sm:w-20 sm:min-w-0 sm:flex-none"
          />
        </template>
        <!-- 넓은 화면 xs 는 좌 12px · 꺾임쇠 자리 36px 이라 w-16(64px)이면 "12월"이 꺾임쇠와 겹친다. 연도와 같은 w-20. -->
        <label for="monthly-month" class="sr-only">조회할 월</label>
        <Select
          id="monthly-month"
          :key="`month-${props.selectRevision ?? 0}`"
          v-model="localSelectedMonth"
          :options="monthOptions"
          placeholder="월 선택"
          size="xs"
          class="min-w-20 flex-1 sm:w-20 sm:min-w-0 sm:flex-none"
        />

        <!-- 엑셀(CSV) 다운로드 — 해당 연도 전체 기록. sm 이상은 'CSV' 글자를 붙인다. 375px 툴바는
             연·월·핸디 규칙과 한 줄에 들도록 아이콘만 둔다. 접근 이름은 보이는 'CSV'를 포함한다(WCAG 2.5.3).
             편집 중 모바일에서는 숨긴다. -->
        <Button
          variant="outline"
          size="xs"
          :class="cn('shrink-0 gap-1', isEditing && 'max-sm:hidden')"
          :title="`${exportYear}년 전체 기록 CSV 다운로드(엑셀용)`"
          :aria-label="`${exportYear}년 전체 기록 CSV 다운로드(엑셀용)`"
          @click="exportYearlyRecords(props.selectedMonth)"
        >
          <Download class="w-4 h-4" aria-hidden="true" /><span class="max-sm:hidden">CSV</span>
        </Button>

        <!-- 핸디 규칙 도움말. 물음표 아이콘만으로는 무엇을 여는지 읽히지 않아 모든 폭에서 글자를 붙인다.
             보이는 글자가 곧 접근 이름이다. -->
        <Button
          variant="outline"
          size="xs"
          class="shrink-0 gap-1"
          aria-haspopup="dialog"
          @click="showHcHelp = true"
        >
          <CircleHelp class="w-4 h-4" aria-hidden="true" />핸디 규칙
        </Button>
        </div>
      </div>

      <!-- 참고 안내(보조 글자) 한 줄 묶음. 층이 쌓여 표가 밀리던 문제로 문단 셋을 한 문단 안 조각으로 합친다.
           - 편집 기한 규칙 : '수정' 버튼이 사라지거나 잠금 해제로 바뀌는 이유
           - 결과 대기 : 모임일이 지났는데 결과가 아직 없는 달
           - 진입 전 저장 가능 여부 : '기록 입력' 버튼이 aria-describedby 로 잇는다
           각 조각 id 는 그대로 두어 버튼의 aria-describedby 가 계속 가리킨다. -->
      <p
        v-if="editRuleNote || awaitingNote || entryHcNote"
        class="m-0 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted-foreground"
      >
        <span v-if="editRuleNote" id="monthly-edit-rule">{{ editRuleNote }}</span>
        <span v-if="awaitingNote" id="monthly-awaiting">{{ awaitingNote }}</span>
        <span v-if="entryHcNote" id="monthly-entry-hc">{{ entryHcNote }}</span>
      </p>

      <!-- 저장을 막은 이유는 저장 버튼 가까이 둔다. 표 아래에 있으면 화면이 긴
           달에서는 눌러 놓고 아무 반응이 없는 것처럼 보인다.
           낭독 안내는 하단 저장 줄의 polite 영역 하나가 맡는다. 여기 문단은 시각 안내이고,
           오류 칸의 aria-describedby 가 가리키는 id 는 저장 시도 전후 모두 같은 문단에 남는다.
           같은 종류(저장 막힘) 문단은 한 묶음으로 두고, 2건 이상이면 1건 + '외 N건 보기'로 접는다(blockNoteIds). -->
      <!-- 편집 중 표 위 안내는 한 블록(저장 막힘 → 편집 상태 순서 고정)이다. 따로 떨어진 층 사이 간격(space-y)을
           없애 툴바에서 첫 편집 칸까지 거리를 줄인다. 참고 안내 문단(편집 기한·결과 대기·진입 전 안내)은 편집 중에 비어 나오지 않는다. -->
      <div v-if="blockNoteIds.length > 0 || (isEditing && (unlockReason || manualCount > 0))" class="flex flex-col gap-1 text-sm">
        <div v-if="blockNoteIds.length > 0" class="flex flex-col gap-0.5 text-destructive">
          <p
            v-if="isEditing && missingHcNames.length > 0"
            v-show="blockNoteVisible('monthly-missing-hc')"
            id="monthly-missing-hc"
            class="m-0"
          >
            {{ missingHc.text }}
          </p>
          <p
            v-if="isEditing && invalidScoreNames.length > 0"
            v-show="blockNoteVisible('monthly-score-hint')"
            id="monthly-score-hint"
            :class="cn('m-0', validationError && 'font-semibold')"
          >
            {{ scoreHintText }}
          </p>
          <!-- 시상 중복(예전 저장값이 겹쳐 들어온 경우). 막힌 저장 버튼이 aria-describedby 로 잇는다. -->
          <p
            v-if="isEditing && duplicateRankText"
            v-show="blockNoteVisible('monthly-dup-rank')"
            id="monthly-dup-rank"
            class="m-0"
          >
            시상 중복 · 월 1명: {{ duplicateRankText }} · 1명만 남기고 저장
          </p>
          <button
            v-if="blockNoteIds.length > 1"
            type="button"
            :aria-expanded="blockNotesExpanded"
            :class="cn(INLINE_TEXT_BUTTON_CLASS, 'self-start text-destructive')"
            @click="blockNotesExpanded = !blockNotesExpanded"
          >{{ blockNotesExpanded ? '접기' : `저장 막힘 외 ${blockNoteIds.length - 1}건 보기` }}</button>
        </div>

        <!-- 편집 상태 한 줄(보조 글자): 잠금 해제 사유와 직접 지정 칸 수를 같은 줄에 모은다.
             잠금 해제 사유는 저장 확인 창에서만 보이던 것을 여기 둔다. -->
        <div
          v-if="isEditing && (unlockReason || manualCount > 0)"
          class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted-foreground"
        >
          <p v-if="unlockReason" class="m-0 flex min-w-0 items-start gap-1.5">
            <LockOpen class="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span class="min-w-0 wrap-break-word"><span class="font-semibold text-foreground">잠금 해제 중</span> · 사유: {{ unlockReason }}</span>
          </p>
          <p v-if="manualCount > 0" class="m-0">
            <span class="font-semibold text-foreground">직접 지정 {{ manualCount }}칸</span><template v-if="storedManualCount > 0"> (저장값 {{ storedManualCount }}칸 유지)</template>
            · 점수를 더 입력해도 변경 없음
            <button
              type="button"
              :class="cn(INLINE_TEXT_BUTTON_CLASS, 'ml-1 text-primary')"
              @click="requestResetManual"
            >자동 계산으로 되돌리기</button>
          </p>
        </div>
      </div>

      <!-- 내 상태. 회원이 가장 먼저 찾는 자기 참석·핸디·결과를 표 위 한 줄에 모은다.
           바탕은 표의 본인 줄과 같은 row-self 다. -->
      <div
        v-if="selfRow && !isEditing"
        class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border bg-row-self px-3 py-2 text-sm"
      >
        <span :class="SELF_BADGE_CLASS">나</span>
        <span class="sr-only">내 상태</span>
        <template v-if="isFutureMonth">
          <!-- sm 미만은 이름표(응답·당월)를 낭독용으로 낮춰 '나 참석 · 핸디 12 · 참석 바꾸기' 한 줄에 담는다. -->
          <span class="whitespace-nowrap"><span class="max-sm:sr-only">{{ awaitingResults ? '사전 응답' : '응답' }} </span><span :class="cn('font-semibold', responseLabel(responses[selfRow.member_id]).class)">{{ responseLabel(responses[selfRow.member_id]).text }}</span></span>
          <span class="whitespace-nowrap"><span class="max-sm:sr-only">당월 </span>핸디 <span class="font-mono font-semibold">{{ selfRow.app_hc ?? '산정 전' }}</span></span>
          <Button
            v-if="attendanceMemberId === selfRow.member_id"
            type="button"
            size="xs"
            variant="outline"
            class="ml-auto shrink-0 gap-1"
            aria-haspopup="dialog"
            @click="emit('open-attendance')"
          ><CalendarCheck class="h-4 w-4" aria-hidden="true" />참석 바꾸기</Button>
          <span v-else class="ml-auto text-muted-foreground">{{ awaitingResults ? '결과 입력 대기' : '응답 마감' }}</span>
        </template>
        <!-- 참석 판정은 상세 창(attendanceLabel)과 같다. 스코어 없이 참석으로 저장된 달은 '참석'에 '스코어 없음'을 붙인다. -->
        <!-- sm 미만은 Net·(시상)·차월 핸디·연간 순위만 보인다. 참석·스코어는 낭독용, 조는 표 본인 줄·상세 창에 있다. -->
        <template v-else-if="selfRow.score !== null">
          <span class="font-semibold text-primary-strong max-sm:sr-only">참석</span>
          <span class="whitespace-nowrap max-sm:sr-only">스코어 <span class="font-mono font-semibold">{{ selfRow.score }}</span></span>
          <span v-if="selfRow.net_score !== null" class="whitespace-nowrap">Net <span :class="cn('font-mono', selfRow.net_score >= 0 ? 'text-net-plus font-semibold' : 'text-net-minus')">{{ selfRow.net_score >= 0 ? '+' : '' }}{{ selfRow.net_score }}</span></span>
          <GroupBadge v-if="selfRow.result_group" :group="selfRow.result_group" class="max-sm:hidden" />
          <RankBadge v-if="isRankName(selfRow.result_rank)" :rank="selfRow.result_rank" />
          <span v-if="selfRow.next_hc !== null" class="whitespace-nowrap">차월 핸디 <span class="font-mono font-semibold">{{ selfRow.next_hc }}</span></span>
          <!-- 그달까지 연간 순위. 상세 창은 좁은 화면에만 열려 넓은 화면에서는 여기서만 본다. -->
          <span v-if="selfRow.yearly_rank !== null" class="whitespace-nowrap">연간 <template v-if="isYearlyTied(selfRow)">공동 </template><span class="font-mono font-semibold">{{ selfRow.yearly_rank }}</span>위<span class="text-[13px] text-muted-foreground max-sm:sr-only"> (그달까지 평균 스코어 순)</span></span>
          <span v-else-if="isYearlyExcluded(selfRow)" class="whitespace-nowrap text-muted-foreground">연간 {{ YEARLY_EXCLUDED_TEXT }}</span>
        </template>
        <template v-else>
          <span :class="cn('font-semibold', attendanceLabel(selfRow).class)">{{ attendanceLabel(selfRow).text }}</span>
          <span v-if="isPresent(selfRow)" class="text-muted-foreground">스코어 없음</span>
          <span class="whitespace-nowrap">당월 핸디 <span class="font-mono font-semibold">{{ selfRow.app_hc ?? '산정 전' }}</span></span>
        </template>
      </div>
    </div>

    <!-- 월별 기록 테이블 -->
    <!-- 카드가 표를 감싼다: 표는 좁은 화면에서 줄일 수 없는 최소 폭이 있고
         평소 가로 스크롤은 main 이 맡는다. 카드 폭을 그 최소 폭(w-min)에 맞춰야
         테두리·배경이 표 오른쪽 끝까지 따라간다. 넓은 화면에서는
         min-w-full 이 이겨서 예전과 똑같이 폭을 가득 채운다.
         표가 스스로 스크롤할 때(tableScrolls)는 카드가 화면 폭에 머문다. -->
    <Card :class="tableScrolls ? 'w-full' : 'w-min min-w-full'">
      <CardContent class="px-2 max-[359px]:px-1 sm:px-6">
        <div class="pt-4">
          <!-- 위의 월 선택·엑셀은 밖에 둔다. 기록이 없는 달이라도 다른 달로
               넘어갈 수단은 남아 있어야 한다. -->
          <AsyncState
            :empty="props.monthlyData.length === 0"
            :empty-title="`${displayHeading} 기록 없음`"
            :empty-hint="canManage ? '다른 달 선택 또는 기록 입력으로 결과 저장' : '다른 달 선택'"
          >
          <!-- 평소에는 스크롤을 페이지가 한다. 그래야 위쪽 표제 줄이 함께
               밀려 올라가고, 열 제목만 화면 맨 위에 남는다.
               좁은 화면의 편집 모드만 표가 스스로 옆으로 민다 — 입력칸이 붙어
               최소 폭이 화면보다 넓어지는데, 페이지째 밀리면 저장 버튼까지
               화면 밖으로 나간다. 회원 열은 sticky 라 그대로 남는다. (3-3)
               이때 표 상자가 세로 스크롤까지 맡지 않으면 열 제목(sticky top)이 표와 함께
               화면 밖으로 밀려 20여 줄을 입력하는 동안 어느 칸이 스코어인지 잃는다.
               그래서 상자 높이를 화면(헤더·하단 탭·저장 줄을 뺀 높이, tableMaxHeightStyle)에 맞춰 묶고,
               열 제목을 그 상자 맨 위에 붙인다. 이 화면 이 모드에만 쓰는 예외다. -->
          <Table
            :scroll="tableScrolls"
            :max-height-class="tableScrolls ? 'max-h-(--monthly-table-max-h)' : undefined"
            class="text-sm [&_thead_th]:bg-muted [&_thead_th]:text-foreground max-[359px]:[&_td]:px-1 max-[359px]:[&_th]:px-1"
            :caption="`${displayHeading} 회원별 핸디·스코어 기록`"
          >
            <TableHeader>
              <TableRow>
                <!-- 가로 스크롤에도 회원명은 남는다 — 어느 행인지 잃지 않도록 -->
                <TableHead
                  class="font-bold text-foreground whitespace-nowrap sticky left-0 z-30 bg-card"
                >회원</TableHead>
                <TableHead v-if="isFutureMonth || isEditing" class="font-bold text-center whitespace-nowrap">{{ isEditing ? '참석' : awaitingResults ? '사전 응답' : '참석 여부' }}</TableHead>
                <TableHead class="font-bold text-center hidden sm:table-cell">기준핸디</TableHead>
                <!-- 모바일 14px 에서 열이 가로로 넘치므로 당월 핸디는 좁은 폭에서 숨긴다.
                     좁은 폭에서는 이름 아래 보조 줄(당월 · 차월)에 둔다. -->
                <!-- 열 제목 아래 짧은 부제로 뜻을 적는다. 도움말 창을 열지 않아도 읽힌다. -->
                <TableHead class="font-bold text-center whitespace-nowrap hidden sm:table-cell">
                  당월 핸디<span class="block text-[13px] font-normal text-muted-foreground">이달 적용</span>
                </TableHead>
                <template v-if="showResultCols">
                  <TableHead class="font-bold text-center whitespace-nowrap hidden sm:table-cell">
                    차월 핸디<span class="block text-[13px] font-normal text-muted-foreground">다음 달 적용</span>
                  </TableHead>
                  <TableHead class="font-bold text-center whitespace-nowrap">
                    스코어<span class="block text-[13px] font-normal text-muted-foreground">오버파</span>
                  </TableHead>
                  <!-- 치른 달 읽기 모드만 Net 낮은 순 정렬 버튼을 둔다(연간 랭킹 표와 같은 열 제목 버튼·aria-sort).
                       한 번 더 누르면 이름순. 접근 이름은 보이는 'Net'으로 시작한다(WCAG 2.5.3). -->
                  <TableHead
                    v-if="canSortByNet"
                    class="p-0 font-bold text-center whitespace-nowrap"
                    :aria-sort="netSortActive ? 'ascending' : 'none'"
                  >
                    <!-- 정렬 중이면 아이콘만이 아니라 칸 바탕(muted)·글자색(primary-strong)으로도 현재 기준이 Net 임을 보인다. -->
                    <button
                      type="button"
                      :class="cn('inline-flex h-full min-h-11 w-full flex-col items-center justify-center px-2 py-1.5 select-none hover:text-primary-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 sm:min-h-0 sm:pointer-coarse:min-h-11', netSortActive && 'bg-primary/10 text-primary-strong')"
                      @click="sortByNet = !sortByNet"
                    >
                      <span class="inline-flex items-center gap-1">Net<component
                        :is="netSortActive ? ArrowUp : ChevronsUpDown"
                        :class="cn('h-3.5 w-3.5', netSortActive ? 'text-primary-strong' : 'text-muted-foreground')"
                        aria-hidden="true"
                      /></span>
                      <span class="block text-[13px] font-normal text-muted-foreground">스코어−당월</span>
                      <span class="sr-only">{{ netSortActive ? ' 낮은 순 정렬됨 · 눌러 이름순' : ' 낮은 순 정렬' }}</span>
                    </button>
                  </TableHead>
                  <TableHead v-else class="font-bold text-center whitespace-nowrap">
                    Net<span class="block text-[13px] font-normal text-muted-foreground">스코어−당월</span>
                  </TableHead>
                  <!-- 편집 중에는 좁은 폭에서도 결과조 칸을 둔다. 표가 가로로 밀리므로 조를 직접 고칠 수 있다. -->
                  <TableHead :class="cn('font-bold text-center whitespace-nowrap', !isEditing && 'hidden md:table-cell')">결과조</TableHead>
                  <TableHead class="font-bold text-center whitespace-nowrap">시상</TableHead>
                </template>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow
                v-for="row in sortedMonthlyData"
                :key="row.member_id"
                :class="cn('group', rowClass(row))"
              >
                <!-- 고정 열은 밑을 지나가는 셀을 가리려 불투명 bg-card 를 깐다.
                     그러면 tr 의 반투명 강조·hover 틴트가 이 열에서만 사라지므로
                     isolate + 음수 z-index ::before 로 다시 얹는다.
                     relative 는 넣지 말 것 — cn 이 sticky 와 같은 그룹으로 보고 덮어쓴다. -->
                <TableCell
                  row-header
                  :class="cn('font-medium whitespace-nowrap sticky left-0 z-10 bg-card isolate',
                    'before:absolute before:inset-0 before:-z-10 before:transition-colors',
                    stickyTint(row))"
                >
                  <!-- 편집 중에는 열지 않는다. 상세는 저장된 값을 보여주므로
                       아직 저장하지 않은 입력값과 어긋나 보인다. -->
                  <!-- 본인 줄은 상세 대신 참석 창을 연다. 편집 중에는 열지 않는다 — 옆 칸의 참석 토글과
                       같은 줄에 '참석' 조작이 둘이 되고, 고정 이름 칸은 스크롤 중 자주 닿아 오터치로 창이 뜬다.
                       응답 변경은 편집을 마친 뒤 내 상태 줄의 '참석 바꾸기'로 한다. -->
                  <button
                    v-if="row.member_id === attendanceMemberId && !isEditing"
                    type="button"
                    aria-haspopup="dialog"
                    :aria-label="`${row.member_name} 참석 여부 바꾸기`"
                    :class="ATTENDANCE_BUTTON_CLASS"
                    @click="emit('open-attendance')"
                  >{{ row.member_name }}<CalendarCheck class="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /></button>
                  <RowDetailButton v-else-if="!isEditing" :label="row.member_name" :enabled="compact" compact-below="md" :class="compact ? '-my-2 md:my-0' : undefined" @click="openDetail(row)">{{ row.member_name }}</RowDetailButton>
                  <template v-else>{{ row.member_name }}</template>
                  <!-- 본인 줄 : 바탕색 말고도 글자로 알린다 (연간 랭킹과 같은 테두리 배지) -->
                  <span v-if="isSelf(row)" :class="cn('ml-1.5', SELF_BADGE_CLASS)">나</span>
                  <!-- 좁은 폭(sm 미만)의 보조 줄: 숨은 당월·차월 핸디 열을 대신해 이름 아래에 보인다.
                       읽기 모드는 저장된 값, 편집 모드는 저장될 값이라 점수를 넣으면 바로 바뀐다.
                       차월 핸디가 아직 없으면(불참·미입력·미래 달) 적지 않는다.
                       보이는 줄임 글자는 낭독기에서 숨기고 풀어 쓴 문장을 따로 둔다. -->
                  <span
                    class="block text-sm font-normal font-mono leading-tight text-muted-foreground mt-0.5 sm:hidden"
                  >
                    <span class="sm:hidden">
                      <span aria-hidden="true">당월 {{ row.app_hc ?? '산정 전' }}<template v-if="miniNextHc(row) !== null"><span class="max-[389px]:hidden"> · </span><br class="hidden max-[389px]:inline" />차월 {{ miniNextHc(row) }}</template></span>
                      <span class="sr-only">당월 핸디 {{ row.app_hc ?? '산정 전' }}<template v-if="miniNextHc(row) !== null">, 차월 핸디 {{ miniNextHc(row) }}</template></span>
                    </span>
                    <span v-if="isAdmin && !isEditing && row.score !== null && row.next_hc_mismatch" class="block font-sans text-[13px] text-warning-text">※ 차월 저장값 불일치<span class="sr-only">(관리자 확인 필요)</span></span>
                  </span>
                </TableCell>

                <!-- 참석 여부. 읽기 모드는 아직 치르지 않은 달의 회원 응답, 편집 모드는 실제 참석 토글이다.
                     토글은 서버 규칙(참석 또는 스코어 있음 = 참석)과 같다: 스코어를 넣으면 켜지고,
                     끄면 그 회원의 스코어·조·시상이 비워진다. 지운 값은 보관해 두고 칸 아래에 보이는 글자로
                     "보관 · 참석 시 복원"을 적는다(hover title 은 터치에서 안 보인다). 다시 켜면 되살린다.
                     저장 시 삭제는 하단 저장 줄에 모아 적는다. 되살리다 시상이 다른 회원에게 가 있으면
                     같은 자리에 "시상 미복원 · 다른 회원 지정됨"을 적는다. 응답과 다르면 칸 아래에 응답을 적는다. -->
                <TableCell v-if="isEditing" class="py-1 text-center">
                  <!-- 접근 이름은 "홍길동 참석 여부 불참"처럼 보이는 글자(참석/불참)를 그대로 포함한다(WCAG 2.5.3).
                       상태는 글자가 말하므로 aria-pressed 는 두지 않는다 — "참석" 이름에 눌림 꺼짐이 붙으면
                       보이는 "불참"과 어긋난다. -->
                  <Button
                    size="cell"
                    variant="outline"
                    :aria-describedby="attendanceDescribedBy(row)"
                    :class="localAttendance[row.member_id] === true
                      ? ATTENDANCE_TOGGLE_ON_CLASS
                      : ATTENDANCE_TOGGLE_OFF_CLASS"
                    @click="setPresent(row.member_id, localAttendance[row.member_id] !== true)"
                  >
                    <Check v-if="localAttendance[row.member_id] === true" class="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span class="sr-only">{{ row.member_name }} 참석 여부 </span>{{ localAttendance[row.member_id] === true ? '참석' : '불참' }}
                  </Button>
                  <span
                    v-if="attendanceNote(row.member_id)"
                    :id="`monthly-cleared-${row.member_id}`"
                    :class="cn('mx-auto mt-0.5 block max-w-28 text-[13px] leading-tight', ROW_WARNING_TEXT)"
                  >{{ attendanceNote(row.member_id) }}</span>
                  <span v-if="responseNote(row)" :id="`monthly-response-${row.member_id}`" class="block text-[13px] leading-tight text-muted-foreground mt-0.5">{{ responseNote(row) }}</span>
                </TableCell>
                <TableCell v-else-if="isFutureMonth" class="text-center">
                  <button
                    v-if="row.member_id === attendanceMemberId"
                    type="button"
                    aria-haspopup="dialog"
                    :aria-label="`${awaitingResults ? '사전 응답' : '참석 여부'} ${attendanceLabel(row).text} · 눌러 바꾸기`"
                    :class="cn(ATTENDANCE_BUTTON_CLASS, 'text-sm font-semibold whitespace-nowrap', attendanceLabel(row).class)"
                    @click="emit('open-attendance')"
                  >{{ attendanceLabel(row).text }}</button>
                  <span v-else :class="cn('text-sm font-semibold whitespace-nowrap', attendanceLabel(row).class)">{{ attendanceLabel(row).text }}</span>
                </TableCell>

                <TableCell class="text-center font-mono hidden sm:table-cell">{{ row.std_hc }}</TableCell>
                <TableCell class="text-center font-mono hidden sm:table-cell">
                  <template v-if="row.app_hc !== null">{{ row.app_hc }}</template>
                  <span v-else class="text-[13px] text-muted-foreground">산정 전</span>
                </TableCell>
                <template v-if="showResultCols">
                <TableCell class="text-center font-mono hidden sm:table-cell">
                  <!-- 읽기 셀: 스코어가 있으면 곧 참석(isPresent)이라 스코어·Net 칸은 스코어 유무만 본다. -->
                  <template v-if="isEditing && localNextHc[row.member_id] != null">{{ localNextHc[row.member_id] }}</template>
                  <template v-else-if="!isEditing && row.score !== null">{{ row.next_hc }}<span v-if="isAdmin && row.next_hc_mismatch" class="block font-sans text-[13px] text-warning-text">※ 저장값 불일치<span class="sr-only">(관리자 확인 필요)</span></span></template>
                  <span v-else class="text-muted-foreground">-</span>
                </TableCell>

                <!-- Score -->
                <!-- 편집 칸이 든 셀은 여백을 줄인다 — 칸 높이(sm 이상 h-7, 모바일은 터치용 h-11)와 기본 여백(py-2)이
                     겹치면 그 줄만 연간 랭킹 표보다 한참 두꺼워진다. -->
                <TableCell :class="cn('text-center font-mono', isEditing && 'py-1')">
                  <template v-if="isEditing">
                    <!-- type="number" 는 모바일에서 스피너가 붙어 스크롤 한 번에 값이 바뀐다. text + 숫자 자판(numeric)이고
                         형식·범위는 isScoreInvalid 가 지킨다. iOS 숫자 자판에는 '-' 가 없어 터치 기기에서만 부호 버튼(±)을 둔다.
                         Enter(자판의 '다음')는 표 순서대로 다음 회원 칸으로 간다. -->
                    <span class="inline-flex items-center gap-1">
                      <Input
                        :model-value="localScores[row.member_id] ?? ''"
                        v-bind="SCORE_INPUT_ATTRS"
                        inputmode="numeric"
                        autocomplete="off"
                        :maxlength="4"
                        placeholder=""
                        :ariaLabel="`${row.member_name} 스코어`"
                        :ariaInvalid="isScoreInvalid(row.member_id) || undefined"
                        :ariaDescribedby="isScoreInvalid(row.member_id) ? 'monthly-score-hint' : undefined"
                        size="cell"
                        :class="cn('w-14 text-center font-mono', CELL_TOUCH,
                          isScoreInvalid(row.member_id) && 'text-destructive focus-visible:ring-destructive')"
                        @update:model-value="(v: string) => setScore(row.member_id, v)"
                        @keydown="onScoreKeydown"
                      />
                      <Button
                        size="cell"
                        variant="outline"
                        :aria-label="`${row.member_name} 스코어 부호 바꾸기`"
                        :class="cn('hidden pointer-coarse:inline-flex w-11 shrink-0 px-0 font-mono text-base font-normal', CELL_TOUCH)"
                        @click="toggleSign(row.member_id)"
                      >±</Button>
                    </span>
                  </template>
                  <template v-else-if="row.score !== null">{{ row.score }}</template>
                  <!-- 치른 달 읽기 표에는 참석 열이 없다. 모든 칸이 '-' 인 줄이 불참인지 참석·스코어 없음인지
                       글자로 가른다(열을 늘리지 않아 375px 폭 유지). 판정은 상세 창·내 상태와 같은 isPresent. -->
                  <span v-else-if="!isFutureMonth" class="inline-block max-w-16 font-sans text-[13px] leading-tight text-muted-foreground">{{ isPresent(row) ? '스코어 없음' : '불참' }}</span>
                  <span v-else class="text-muted-foreground">-</span>
                </TableCell>

                <!-- Net Score -->
                <TableCell class="text-center font-mono">
                  <template v-if="isEditing">
                    <span
                      v-if="getLocalNet(row)"
                      :class="getLocalNet(row).startsWith('-')
                        ? 'text-net-minus'
                        : 'text-net-plus font-semibold'"
                    >
                      {{ getLocalNet(row) }}
                    </span>
                    <span v-else class="text-muted-foreground">-</span>
                  </template>
                  <template v-else-if="row.net_score !== null">
                    <span
                      :class="row.net_score >= 0
                        ? 'text-net-plus font-semibold'
                        : 'text-net-minus'"
                    >
                      {{ row.net_score >= 0 ? '+' : '' }}{{ row.net_score }}
                    </span>
                  </template>
                  <span v-else class="text-muted-foreground">-</span>
                </TableCell>

                <!-- 결과 Group -->
                <TableCell :class="cn('text-center', isEditing ? 'py-1' : 'hidden md:table-cell')">
                  <template v-if="isEditing">
                    <!-- 직접 지정 칸은 점선 테두리 + '직접 지정' 글자로 자동 계산 칸과 구분한다.
                         낭독기는 aria-label 로 같은 뜻을 읽으므로 글자는 숨긴다. -->
                    <Select
                      :model-value="localGroups[row.member_id] ?? ''"
                      :options="GROUP_OPTIONS"
                      placeholder=""
                      :aria-label="`${row.member_name} 결과 조${manualGroups[row.member_id] ? ' (직접 지정)' : ''}`"
                      class="w-20"
                      size="cell"
                      :select-class="cn(CELL_TOUCH, manualGroups[row.member_id] ? 'border-dashed border-foreground' : 'border-input')"
                      @update:model-value="(v: string) => setManualGroup(row.member_id, v)"
                    />
                    <span v-if="manualGroups[row.member_id]" class="block text-[13px] font-medium leading-tight text-foreground mt-0.5" aria-hidden="true">직접 지정</span>
                  </template>
                  <GroupBadge v-else-if="row.result_group" :group="row.result_group" />
                  <span v-else class="text-muted-foreground">-</span>
                </TableCell>

                <!-- 결과 -->
                <TableCell :class="cn('text-center', isEditing && 'py-1')">
                  <template v-if="isEditing">
                    <Select
                      :model-value="localRanks[row.member_id] ?? ''"
                      :options="RANK_OPTIONS"
                      placeholder=""
                      :aria-label="`${row.member_name} 시상${vacatedRanks[row.member_id] ? ` (${vacatedRanks[row.member_id]} 이동으로 비움)` : manualRanks[row.member_id] ? ' (직접 지정)' : ''}`"
                      class="w-24"
                      size="cell"
                      :select-class="cn(CELL_TOUCH, manualRanks[row.member_id] ? 'border-dashed border-foreground' : 'border-input')"
                      @update:model-value="(v: string) => setManualRank(row.member_id, v)"
                    />
                    <!-- 다른 회원에게 옮기며 비운 칸은 '직접 지정'이 아니라 '이동으로 비움'으로 가른다(손으로 비운 칸과 다름). -->
                    <span v-if="vacatedRanks[row.member_id]" class="block text-[13px] font-medium leading-tight text-foreground mt-0.5" aria-hidden="true">이동으로 비움</span>
                    <span v-else-if="manualRanks[row.member_id]" class="block text-[13px] font-medium leading-tight text-foreground mt-0.5" aria-hidden="true">직접 지정</span>
                  </template>
                  <template v-else-if="isRankName(row.result_rank)">
                    <RankBadge :rank="row.result_rank" />
                    <!-- 결과조 열이 숨는 폭에서는 배지에 가려 조가 사라진다 (5-5) -->
                    <span v-if="row.result_group" class="md:hidden block text-sm leading-tight text-muted-foreground mt-0.5">{{ row.result_group }}</span>
                  </template>
                  <!-- 순위 없는 회원: 작은 화면(결과조 컬럼 숨김)에서만 그룹 표시 -->
                  <GroupBadge v-else-if="row.result_group" :group="row.result_group" class="md:hidden" />
                </TableCell>
                </template>
              </TableRow>
            </TableBody>
          </Table>
          <p v-if="setting('handicap_notice')" class="text-[13px] text-muted-foreground mt-2 px-2">
            {{ setting('handicap_notice') }}
          </p>
          </AsyncState>
        </div>
      </CardContent>
    </Card>

    <!-- 편집 모드 하단 고정 저장 줄. 긴 표를 입력하는 동안에도 저장·취소가 엄지 닿는 곳에
         남는다. main 이 스크롤을 맡으므로 sticky bottom-0 이 하단 탭 바로 위에 붙는다.
         sm 이상은 위쪽 툴바의 저장·취소도 함께 둔다. 그림자 대신 테두리로 표와 구분한다.
         상태 문구는 항상 있는 polite 영역이고, 저장 실패만 alert 노드를 새로 넣어 바로 읽힌다.
         좁은 화면(md 미만, 표가 스스로 스크롤하는 폭)에서 실패·주의 문구가 붙으면(barStacked) 글 칸을
         버튼 옆 약 200px 에 묶지 않고 한 줄 전체로 펴고, 버튼 줄(복구·취소·저장)을 그 아래로 내린다.
         글 칸은 높이 상한(BAR_TEXT_CAP, 넘치면 칸 안 스크롤)을 둬 표 상자 높이(--monthly-table-max-h)를 지킨다. -->
    <div
      v-if="canManage && isEditing"
      ref="saveBarEl"
      :class="cn('sticky bottom-0 z-20 -mx-1 flex items-center gap-2 rounded-md border border-input bg-card px-3 py-2', barStacked && 'max-md:flex-wrap')"
    >
      <div
        ref="barTextEl"
        :class="cn('min-w-0 flex-1 text-sm', barStacked && BAR_TEXT_CAP)"
        :tabindex="barTextOverflows ? 0 : undefined"
        :role="barTextOverflows ? 'region' : undefined"
        :aria-label="barTextOverflows ? '저장 안내' : undefined"
      >
        <!-- 오류·상태·주의를 따로 둔다. 실패 사유 아래에 복구 경로(saveRecovery)를 적는다 — 입력이 지워지는
             행동(새로고침·재로그인·취소)을 먼저 권하지 않는다. 실패 뒤 입력을 고치면(errorStale) 실패 문구는
             '지난 저장 실패' 보조 줄로 낮추고 아래 실시간 상태 줄을 다시 보인다. 주의 줄은 실패 중에도 남는다. -->
        <!-- 알림 틀은 상시 둔다(관리·로그인 화면과 같은 규칙). 틀이 오류 시점에 생기면 일부 스크린리더가
             첫 안내를 놓친다. 저장을 다시 누르면 saveState 가 saving 을 거쳐 내용이 비었다 다시 채워져
             같은 문구의 재실패도 다시 읽힌다. 비었을 때는 empty:sr-only 로 자리를 차지하지 않는다. -->
        <!-- 좁은 화면(md 미만)의 새 실패는 사유 한 줄 + '복구 방법' 펼치기만 보인다. 실패 직후 고칠 칸이 저장 줄에
             가리지 않게 한다. 복구 문구는 alert 안에 남아 접힌 동안에도 낭독되고, 복구 버튼은 아래 버튼 줄에 그대로 있다. -->
        <div class="flex items-center gap-x-2">
          <div role="alert" aria-atomic="true" class="m-0 min-w-0 flex-1 empty:sr-only">
            <template v-if="props.saveState === 'error' && !errorStale">
              <p id="monthly-save-error" class="m-0 font-semibold text-destructive wrap-break-word">{{ props.saveError || '저장 실패' }}</p>
              <p
                id="monthly-save-recovery"
                :class="cn('m-0 text-muted-foreground', !barRecoveryOpen && 'max-md:sr-only')"
              >{{ SAVE_RECOVERY_TEXT[props.saveRecovery ?? 'retry'] }}</p>
            </template>
          </div>
          <button
            v-if="barCondensed"
            type="button"
            aria-controls="monthly-save-recovery"
            :aria-expanded="barRecoveryOpen"
            :class="cn(INLINE_TEXT_BUTTON_CLASS, 'shrink-0 text-primary md:hidden')"
            @click="barRecoveryOpen = !barRecoveryOpen"
          >{{ barRecoveryOpen ? '접기' : '복구 방법' }}</button>
        </div>
        <p
          v-if="props.saveState === 'error' && errorStale"
          id="monthly-save-error"
          class="m-0 text-muted-foreground wrap-break-word"
        >지난 저장 실패: {{ props.saveError || '저장 실패' }}</p>
        <p
          v-show="props.saveState !== 'error' || errorStale"
          class="m-0"
          :class="barBlocked ? 'text-destructive' : 'text-muted-foreground'"
          aria-live="polite"
        >
          <template v-if="props.saveState === 'saving'">저장 중…</template>
          <!-- 이름은 낭독에서 뺀다. 스코어를 칠 때마다 이름이 바뀌어 polite 영역이 끼어들지 않게,
               상태(막힘·오류 있음)가 바뀔 때만 읽힌다. 이름 전체는 표 위 문단(aria-describedby 대상)에 있다.
               전원 해당(직전 달 결과 미저장)이면 이름 대신 원인 한 줄(missingHc.bar)이다. -->
          <template v-else-if="missingHc.all">{{ missingHc.bar }}</template>
          <template v-else-if="missingHcNames.length">당월 핸디 없어 저장 불가<span aria-hidden="true">: {{ namesBrief(missingHcNames) }}</span></template>
          <template v-else-if="invalidScoreNames.length">스코어 범위 오류<span aria-hidden="true">: {{ namesBrief(invalidScoreNames) }}</span></template>
          <template v-else-if="duplicateRankText">시상 중복 · 월 1명<span aria-hidden="true">: {{ duplicateRankText }}</span></template>
          <template v-else-if="isDirty">저장하지 않은 입력 있음</template>
          <!-- 잠금 해제 편집은 변경 없이 저장하지 않는다(handleSave). 사유만 메모에 남는 일을 막는다. -->
          <!-- 막힌 저장 버튼(saveBlockedBy)이 이 문장을 설명으로 잇는다. 취소로 끝낸다는 안내까지 눈으로 보인다. -->
          <span
            v-else-if="unlockReason"
            id="monthly-unlock-no-change"
            :class="unlockNoChangeTried && 'font-semibold text-foreground'"
          >{{ UNLOCK_NO_CHANGE_TEXT }}</span>
          <template v-else>변경 없음</template>
        </p>
        <!-- 주의 한 줄. 좁은 화면에서 저장 줄이 늘면 편집 표가 그만큼 줄어든다.
             가장 중요한 1건 + "외 N건"만 보이고(saveBarNotice), 낭독기는 전체 문장을 읽는다.
             전체 내용은 저장 확인 창에도 모두 나온다. 주의라서 오류색이 아니라 warning 이다.
             - 저장 시 스코어 삭제 : 서버에 저장된 스코어가 이대로 저장하면 지워지는 회원 수.
               확인 창의 '저장 시 스코어 삭제 N명'과 같은 목록(droppedScoreList)이다.
             - 참석·스코어 없음 : 저장은 막지 않는다(참석으로 저장). 오지 않았다면 참석 칸을 끄라고 알린다. -->
        <!-- 시상 이동. 낭독(announce)과 같은 문장을 눈으로도 보인다 — 비워진 회원이 화면 밖 줄이어도 알 수 있다. -->
        <p
          v-if="rankMoveNote"
          :class="cn('m-0 font-medium text-foreground wrap-break-word', moveNoteYields && 'max-md:hidden')"
        >{{ rankMoveNote }}</p>
        <p
          v-if="saveBarNotice.brief"
          class="m-0 text-warning-text"
        >
          <span aria-hidden="true">{{ saveBarNotice.brief }}</span>
          <span class="sr-only">{{ saveBarNotice.full }}</span>
        </p>
        <!-- 주의가 새로 생기거나 바뀌면 낭독한다. 늘 DOM 에 있는 polite 영역에 요약(1건 + 외 N건)만 바꿔 넣어
             스코어를 칠 때마다 끼어들지 않게 한다. 전체 문장은 위 sr-only 와 저장 확인 창에 있다. -->
        <p class="sr-only" aria-live="polite">{{ isEditing ? saveBarNotice.brief : '' }}</p>
      </div>
      <!-- 버튼 줄. 복구 버튼은 글 칸 안이 아니라 취소·저장 옆에 둔다 — 글 칸 높이 상한에 밀려 가려지지 않고,
           좁은 화면에서도 별도 줄을 차지하지 않는다. 복구 안내 문구는 버튼 이름('최신 기록 불러오기' 등)으로 가리킨다. -->
      <div class="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
        <Button
          v-if="props.saveState === 'error' && props.saveRecovery === 'reload'"
          size="bar"
          variant="outline"
          :aria-disabled="props.reloading || undefined"
          :class="cn(BAR_TOUCH, SAVE_BLOCKED_CLASS)"
          @click="!props.reloading && emit('reload-keep-input')"
        >{{ props.reloading ? '불러오는 중…' : '최신 기록 불러오기' }}</Button>
        <!-- 수정 기한 지남(관리자): 입력을 그대로 둔 채 사유만 적고 다시 저장한다. 취소 후 재입력을 시키지 않는다. -->
        <Button
          v-if="props.saveState === 'error' && props.saveRecovery === 'unlock' && showUnlock"
          size="bar"
          variant="outline"
          :class="cn('gap-1', BAR_TOUCH)"
          @click="openUnlock"
        ><LockOpen class="h-4 w-4" aria-hidden="true" />잠금 해제 후 저장</Button>
        <!-- 재로그인·기한 지남(전월 Host): 입력이 지워지기 전에 글자로 복사해 둔다. 손으로 옮겨 적지 않는다. -->
        <Button
          v-if="props.saveState === 'error' && (props.saveRecovery === 'relogin' || props.saveRecovery === 'blocked')"
          size="bar"
          variant="outline"
          :class="cn('gap-1', BAR_TOUCH)"
          @click="copyInput"
        ><Copy class="h-4 w-4" aria-hidden="true" />{{ copyState === 'done' ? '복사 완료 · 다시 복사' : '입력값 복사' }}</Button>
        <Button
          size="bar"
          variant="outline"
          :class="cn('shrink-0', BAR_TOUCH)"
          :disabled="props.saveState === 'saving'"
          @click="requestCancel"
        >취소</Button>
        <Button
          size="bar"
          class="shrink-0"
          ref="saveBarSaveRef"
          :class="cn(SAVE_BLOCKED_CLASS, BAR_TOUCH)"
          :disabled="props.saveState === 'saving'"
          :aria-disabled="!!saveBlockedBy || undefined"
          :aria-describedby="saveBlockedBy ?? (props.saveState === 'error' ? 'monthly-save-error' : undefined)"
          :aria-keyshortcuts="SAVE_SHORTCUT"
          @click="handleSave"
        >{{ props.saveState === 'saving' ? '저장 중…' : '저장' }}</Button>
      </div>
    </div>

    <!-- 회원 한 명의 그달 기록 전부 -->
    <RowDetailDialog
      v-model:open="detailOpen"
      :title="detailRow?.member_name ?? ''"
      :subtitle="displayHeading"
    >
      <template v-if="detailRow">
        <DetailItem label="참석 여부">
          <span :class="attendanceLabel(detailRow).class">{{ attendanceLabel(detailRow).text }}</span>
        </DetailItem>
        <DetailItem label="기준핸디">
          <span class="font-mono">{{ detailRow.std_hc }}</span>
        </DetailItem>
        <DetailItem label="당월 핸디">
          <span v-if="detailRow.app_hc !== null" class="font-mono">{{ detailRow.app_hc }}</span>
          <span v-else class="text-muted-foreground">산정 전 (직전 달 결과 저장 후)</span>
        </DetailItem>
        <DetailItem label="차월 핸디">
          <span v-if="detailRow.score !== null && detailRow.next_hc !== null" class="font-mono">{{ detailRow.next_hc }}</span>
          <span v-else class="text-muted-foreground">-</span>
          <Badge v-if="isAdmin && detailRow.next_hc_mismatch" variant="outline" class="ml-1.5 border-warning-border text-warning-text font-normal">※ 저장값 불일치(관리자 확인 필요)</Badge>
        </DetailItem>
        <DetailItem label="스코어">
          <span v-if="detailRow.score !== null" class="font-mono">{{ detailRow.score }}</span>
          <span v-else class="text-muted-foreground">-</span>
        </DetailItem>
        <DetailItem label="Net">
          <span
            v-if="detailRow.net_score !== null"
            :class="cn('font-mono', detailRow.net_score >= 0 ? 'text-net-plus font-semibold' : 'text-net-minus')"
          >{{ detailRow.net_score >= 0 ? '+' : '' }}{{ detailRow.net_score }}</span>
          <span v-else class="text-muted-foreground">-</span>
        </DetailItem>
        <DetailItem label="결과조">
          <GroupBadge v-if="detailRow.result_group" :group="detailRow.result_group" />
          <span v-else class="text-muted-foreground">-</span>
        </DetailItem>
        <DetailItem label="시상">
          <RankBadge v-if="isRankName(detailRow.result_rank)" :rank="detailRow.result_rank" />
          <span v-else class="text-muted-foreground">-</span>
        </DetailItem>
        <!-- 연간 순위는 그달까지의 누적이다. 아직 치지 않은 달에 붙이면
             그달 성적처럼 읽힌다. 차월 핸디·스코어·Net·연간 순위는 표 읽기 칸과 같은 기준
             (스코어가 있으면 곧 참석, isPresent)으로 스코어 유무만 본다. -->
        <DetailItem
          v-if="detailRow.score !== null && (detailRow.yearly_rank !== null || isYearlyExcluded(detailRow))"
          label="연간 순위"
        >
          <template v-if="detailRow.yearly_rank !== null"><template v-if="isYearlyTied(detailRow)">공동 </template><span class="font-mono">{{ detailRow.yearly_rank }}</span>위<span class="text-muted-foreground text-[13px]"> · 그달까지 평균 스코어 순</span></template>
          <span v-else class="text-muted-foreground">{{ YEARLY_EXCLUDED_TEXT }}</span>
        </DetailItem>
      </template>
    </RowDetailDialog>

    <!-- 핸디 규칙 도움말. 모임 규정표를 그대로 옮긴 것이다. 계산 로직
         (src/data/index.ts, DB recompute_next_hc) 과 어긋나면 이쪽을 고친다. -->
    <Dialog v-model:open="showHcHelp" label="핸디 규칙" content-class="sm:max-w-lg">
      <DialogTitle>핸디 규칙</DialogTitle>
      <div class="space-y-4 text-sm leading-relaxed">
        <!-- 먼저 보는 요약 3줄: 회원이 찾는 '이달 핸디·다음 달 핸디·언제 바뀌는지'. 상세 규칙은 아래 표와 접힌 세부 규칙. -->
        <section class="rounded-md border border-border bg-muted/50 px-3 py-2">
          <h3 class="sr-only">요약</h3>
          <dl class="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1 m-0 text-muted-foreground">
            <dt class="font-semibold text-foreground">당월 핸디</dt>
            <dd class="m-0">이달 모임에 적용하는 핸디. Net = 스코어 − 당월 핸디</dd>
            <dt class="font-semibold text-foreground">차월 핸디</dt>
            <dd class="m-0">이달 결과로 정해져 차월 모임에 적용되는 핸디. 조 결과에 따라 ±1 또는 기준핸디 복귀</dd>
            <dt class="font-semibold text-foreground">적용 시점</dt>
            <dd class="m-0">이달 결과 저장 시 차월 핸디 계산 · 차월 모임부터 적용. 12월은 기준핸디</dd>
          </dl>
        </section>

        <section class="space-y-1.5">
          <h3 class="text-sm font-semibold m-0">용어</h3>
          <dl class="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 m-0 text-muted-foreground">
            <dt class="font-semibold text-foreground">기준핸디</dt>
            <dd class="m-0">매년 1월에 새로 정하는 그 해의 기본 핸디</dd>
            <dt class="font-semibold text-foreground">스코어</dt>
            <dd class="m-0">오버파(Par 대비 타수). Par 를 더하기 전 값이며 총타수가 아님</dd>
            <dt class="font-semibold text-foreground">조 편성</dt>
            <dd class="m-0">스코어 입력자 중 Net 이 낮은 순으로 절반이 1등조, 나머지가 2등조(홀수면 2등조 1명 더)</dd>
          </dl>
        </section>

        <section class="space-y-1.5">
          <h3 class="text-sm font-semibold m-0">차월 핸디 정하기</h3>
          <div class="overflow-x-auto rounded-md border">
            <table class="w-full border-collapse text-sm">
              <thead>
                <tr class="bg-muted/50 border-b">
                  <th class="px-2 py-1.5 text-left font-semibold">마지막 편성 달</th>
                  <th class="px-2 py-1.5 text-left font-semibold">이번 달</th>
                  <th class="px-2 py-1.5 text-left font-semibold">차월 핸디</th>
                </tr>
              </thead>
              <tbody class="text-muted-foreground">
                <tr class="border-b">
                  <td class="px-2 py-1.5">1등조</td><td class="px-2 py-1.5">1등조</td>
                  <td class="px-2 py-1.5 text-foreground">당월 핸디 − 1</td>
                </tr>
                <tr class="border-b">
                  <td class="px-2 py-1.5">2등조</td><td class="px-2 py-1.5">2등조</td>
                  <td class="px-2 py-1.5 text-foreground">당월 핸디 + 1</td>
                </tr>
                <tr class="border-b">
                  <td class="px-2 py-1.5">1등조</td><td class="px-2 py-1.5">2등조</td>
                  <td class="px-2 py-1.5 text-foreground">기준핸디로 복귀</td>
                </tr>
                <tr>
                  <td class="px-2 py-1.5">2등조</td><td class="px-2 py-1.5">1등조</td>
                  <td class="px-2 py-1.5 text-foreground">기준핸디로 복귀</td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul class="list-disc pl-5 space-y-1 m-0 text-muted-foreground">
            <li>계속 1등조라 핸디가 내려가 있어도 <b class="text-foreground">단 한 번</b> 2등조에 들면 기준핸디로 복귀. 2등조도 반대로 동일</li>
            <li><b class="text-foreground">기준핸디로 복귀하면 모든 것을 초기화</b></li>
            <li><b class="text-foreground">매년 12월은 최근 기준핸디를 적용</b>. 11월 성적과 상관없이 12월 당월 핸디 = 기준핸디</li>
            <li>불참한 달은 당월 핸디를 그대로 차월로 이월</li>
          </ul>
          <!-- 자주 찾지 않는 세부 규칙은 접는다. 요약(summary)은 모바일·터치 태블릿 44px. -->
          <details class="group rounded-md border border-border">
            <summary class="flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-3 font-medium text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 sm:pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden"><ChevronDown class="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />세부 규칙 3가지</summary>
            <ul class="list-disc pl-8 pr-3 pb-2 space-y-1 m-0 text-muted-foreground">
              <li>홀수 핸디도 그대로 인정</li>
              <li>당월 핸디가 기준핸디와 같은 달(매년 1월·12월, 기준핸디를 새로 정한 달, 조 변경으로 복귀한 다음 달)은 마지막 편성 달과 견주지 않고 그 달 결과만으로 ±1</li>
              <li>마지막 편성 달 = 마지막으로 조에 편성된 달. 불참한 달은 건너뛰고 비교</li>
            </ul>
          </details>
        </section>

        <!-- 시상 기준. 자동 계산(src/lib/rank.ts computeResults)과 같은 규칙이다. 어긋나면 이쪽을 고친다. -->
        <section class="space-y-1.5">
          <h3 class="text-sm font-semibold m-0">시상</h3>
          <dl class="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 m-0 text-muted-foreground">
            <dt class="font-semibold text-foreground">Winner</dt>
            <dd class="m-0">Net 최저 1명</dd>
            <dt class="font-semibold text-foreground">Medalist</dt>
            <dd class="m-0">Winner 제외, 스코어(오버파) 최저 1명</dd>
            <dt class="font-semibold text-foreground">Host</dt>
            <dd class="m-0">Net 최고 1명(Winner·Medalist 와 같은 회원이면 없음). 다음 달 기록 입력·수정 담당(모임일+{{ EDIT_GRACE_DAYS }}일까지)</dd>
          </dl>
          <ul class="list-disc pl-5 space-y-1 m-0 text-muted-foreground">
            <li>Winner·Medalist·Host: 월 1명 · 공동 수상 없음</li>
            <li>동점: 자동 계산은 한 명만 지정 · 관리자가 표의 시상 칸에서 직접 지정(다른 회원의 같은 시상은 비워짐, 칸 아래 '이동으로 비움')</li>
          </ul>
        </section>
      </div>
    </Dialog>

    <!-- 저장 전 요약·입력 폐기 확인 -->
    <Dialog v-model:open="confirmDlg.open" :label="confirmDlg.title" content-class="sm:max-w-sm" :busy="props.saveState === 'saving'">
      <div class="space-y-3">
        <DialogTitle class="mb-0">{{ confirmDlg.title }}</DialogTitle>
        <ul class="space-y-1 text-sm">
          <template v-for="(line, i) in confirmDlg.lines" :key="i">
            <li v-if="typeof line === 'string'">{{ line }}</li>
            <li v-else-if="'section' in line" class="pt-1.5 text-[13px] font-medium text-muted-foreground first:pt-0">{{ line.text }}</li>
            <li v-else class="font-semibold text-destructive">{{ line.text }}</li>
          </template>
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" @click="confirmDlg.open = false">{{ confirmDlg.cancelLabel }}</Button>
          <Button type="button" :variant="confirmDlg.destructive ? 'destructive' : 'default'" @click="acceptConfirm">{{ confirmDlg.okLabel }}</Button>
        </DialogFooter>
      </div>
    </Dialog>

    <!-- 잠금 해제 사유 (4-2) -->
    <Dialog v-model:open="unlockOpen" label="잠금 해제 후 수정" content-class="sm:max-w-sm" :close-on-outside="false">
      <form class="space-y-3" @submit.prevent="confirmUnlock">
        <DialogTitle class="mb-0">잠금 해제 후 수정</DialogTitle>
        <!-- 어느 달을 여는지 창 안에서 확인한다(표제와 같은 displayHeading). -->
        <p class="text-sm font-semibold">대상: {{ displayHeading }}</p>
        <p class="text-sm">확정된 기록. 수정 사유 입력 필요</p>
        <p v-if="isEditing" class="text-sm font-medium">지금 입력값 그대로 유지 · 사유 기록 후 저장</p>
        <p class="text-sm text-muted-foreground">
          저장 시 사유가 모임 메모에 <span class="whitespace-nowrap">[날짜 수정: 사유]</span> 형태로 누적
        </p>
        <div class="space-y-1">
          <label for="unlock-reason" class="text-sm font-medium">수정 사유</label>
          <Textarea
            id="unlock-reason"
            v-model="unlockInput"
            rows="3"
            maxlength="200"
            placeholder="예: 홍길동 스코어 오기 정정"
            :aria-invalid="!!unlockError"
            :aria-describedby="unlockError ? 'unlock-error unlock-count' : 'unlock-count'"
          />
          <!-- 200자에서 말없이 잘리지 않게 남은 양을 보인다. -->
          <p id="unlock-count" class="m-0 text-right text-[13px] font-mono text-muted-foreground">{{ unlockInput.length }}/200</p>
          <p v-if="unlockError" id="unlock-error" class="text-sm text-destructive" role="alert">{{ unlockError }}</p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" @click="unlockOpen = false">취소</Button>
          <Button type="submit">잠금 해제</Button>
        </DialogFooter>
      </form>
    </Dialog>

    <!-- 입력값 복사 대체 창. 클립보드를 쓸 수 없는 브라우저에서 글자 상자를 길게 눌러 전체 선택·복사한다. -->
    <Dialog v-model:open="copyFallbackOpen" label="입력값 복사" content-class="sm:max-w-sm">
      <div class="space-y-3">
        <DialogTitle class="mb-0">입력값 복사</DialogTitle>
        <p class="text-sm">자동 복사 불가 · 아래 글자 전체 선택 후 복사</p>
        <label for="monthly-copy-text" class="sr-only">입력값(이름·참석·스코어·결과조·시상)</label>
        <Textarea id="monthly-copy-text" :model-value="copyText" rows="8" readonly class="font-mono" @focus="($event.target as HTMLTextAreaElement).select()" />
        <DialogFooter>
          <Button type="button" variant="outline" @click="copyFallbackOpen = false">닫기</Button>
        </DialogFooter>
      </div>
    </Dialog>
  </div>
</template>
