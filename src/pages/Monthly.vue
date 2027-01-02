<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { getMonthlyData, getAvailableMonths, getAttendanceMonth, getDefaultMonth, canAnswerAttendance, firstSaturday, GOLF_COURSES, MEETINGS, MEETING_RESULTS, MEMBERS, loadData, dataError, dataInitialized } from '@/data';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';
import { supabase } from '@/lib/supabase';
import { describeError } from '@/lib/errors';
import { ROUTE_PATHS } from '@/lib';
import { setPageTitle } from '@/lib/title';
import { formatYearMonth } from '@/lib/format';
import type { SavePayload } from '@/components/MonthlyTable.vue';
import MonthlyTable from '@/components/MonthlyTable.vue';
import Dialog from '@/components/ui/Dialog.vue';
import DialogTitle from '@/components/ui/DialogTitle.vue';
import DialogFooter from '@/components/ui/DialogFooter.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { mapSaveError, type SaveRecovery } from '@/components/monthly/saveErrors';
import { isAwaitingResults, isPastEditDeadline } from '@/components/monthly/editDeadline';

const availableMonths = computed(() => getAvailableMonths());
const { currentMember, isAdmin } = useAuth();

// 지금 시각. 화면을 띄워 둔 채(PWA) 달이 바뀌거나 수정 기한이 지나도 이번 달·편집 가능 판정이
// 따라가도록 1분마다, 그리고 화면으로 돌아올 때(visibilitychange) 새로 잰다.
const now = ref(new Date());
function tickNow(): void {
  now.value = new Date();
}
let clockTimer: number | undefined;
function onVisibility(): void {
  if (document.visibilityState === 'visible') tickNow();
}
onMounted(() => {
  clockTimer = window.setInterval(tickNow, 60_000);
  document.addEventListener('visibilitychange', onVisibility);
});
onBeforeUnmount(() => {
  window.clearInterval(clockTimer);
  document.removeEventListener('visibilitychange', onVisibility);
});

const toYM = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const currentYM = computed(() => toYM(now.value));
// 12월의 다음 달은 이듬해 1월이다. 월만 더하면 '2026-13' 이 된다.
const nextYM = computed(() => toYM(new Date(now.value.getFullYear(), now.value.getMonth() + 1, 1)));

// 현재월·다음달은 미팅 없어도 선택 가능
const selectableNow = computed(() => new Set([currentYM.value, nextYM.value]));
const existingMonths = computed(() => new Set(availableMonths.value.map((m) => m.year_month)));
const isSelectable = (ym: string): boolean => existingMonths.value.has(ym) || selectableNow.value.has(ym);

// ── 주소 ?month= 검증 ─────────────────────────────────────────────────────────
// 단톡방에 붙인 주소의 오타('2027-1')나 모임이 없는 과거 달이 그대로 열리면, 모임 행이
// 없는 달은 미래 달로 판정돼 관리자에게 편집 모드가 뜨고 저장 시 과거 달 모임이 새로
// 생길 수 있다. 형식이 틀리면 바로 거절하고, 달의 존재 여부는 모임 목록이 온 뒤에 본다.
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
function isValidMonthQuery(m: string): boolean {
  if (!MONTH_PATTERN.test(m)) return false;
  return !dataInitialized.value || isSelectable(m);
}

// 기본은 이번 달이다. 모임 행은 보통 모임이 끝난 뒤에야 저장되므로, 행이 있는
// 달을 기준으로 고르면 달이 바뀌어도 지난달에 머문다.
const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const rawQueryMonth = typeof route.query.month === 'string' ? route.query.month : undefined;
const queryMonth = rawQueryMonth && isValidMonthQuery(rawQueryMonth) ? rawQueryMonth : undefined;
// 참석 확인 대상 달. 이번 달 모임이 아직이면 이번 달, 끝났으면 다음 달.
const attendanceYM = computed(() => getAttendanceMonth());
// #/attendance 는 이 화면을 배경으로 쓰는 참석 확인 창이다. 뒤에 깔리는 표도
// 확인 대상 달이어야 한다.
// 평소 첫 화면은 이번 달이고, 이번 달 모임일 + 14일이 지나면 다음 달이다.
const fallbackMonth = (): string =>
  route.path === ROUTE_PATHS.ATTENDANCE ? attendanceYM.value : getDefaultMonth();
const defaultMonth = queryMonth ?? fallbackMonth();
const selectedMonth = ref<string>(defaultMonth);

// 주소의 달을 버리고 다른 달을 보여 줄 때 이유를 알린다. 주소도 보이는 달로 고친다.
function rejectQueryMonth(m: string): void {
  // 형식이 틀린 주소(2027-1 등)와 형식은 맞지만 기록이 없는 달을 따로 적는다. 원인이 다르다.
  const malformed = !MONTH_PATTERN.test(m);
  toast({
    title: malformed ? '주소 형식 오류' : '없는 달',
    description: malformed
      ? `주소의 달 형식 오류(${m.slice(0, 20)}, 예: 2027-01) · ${formatYearMonth(selectedMonth.value)} 표시`
      : `주소의 달(${m.slice(0, 20)}) 기록 없음 · ${formatYearMonth(selectedMonth.value)} 표시`,
  });
  if (route.path === ROUTE_PATHS.MONTHLY) {
    void router.replace({ query: { ...route.query, month: selectedMonth.value } });
  }
}
onMounted(() => {
  if (rawQueryMonth && !queryMonth) rejectQueryMonth(rawQueryMonth);
});
// 모임 목록보다 주소가 먼저 온 경우. 목록이 온 뒤 없는 달이면 기본 달로 옮긴다.
watch(dataInitialized, (ready) => {
  if (!ready || !queryMonth || selectedMonth.value !== queryMonth || isSelectable(queryMonth)) return;
  selectedMonth.value = fallbackMonth();
  rejectQueryMonth(queryMonth);
});

// ── 저장하지 않은 입력 보호 ────────────────────────────────────────────────────
// 표가 알려 주는 변경분 여부. 있는 채로 달이 바뀌면 입력값이 통째로 사라지므로
// 달을 바꾸는 모든 길(월·연도 선택, 주소 ?month=, 참석 대상 달)이 requestMonth 를 지난다.
// 다른 화면으로 가는 길(하단 탭·헤더 링크·뒤로 가기)은 onBeforeRouteLeave 가 같은 창으로 묻는다.
const hasUnsaved = ref(false);
const pendingMonth = ref<string | null>(null);
const pendingRoute = ref<string | null>(null);
let leaveApproved = false;
const leaveOpen = ref(false);
// 취소하면 올라 있던 select 가 고른 값을 그대로 보여 주므로, 번호를 올려 칸을 새로 그린다.
const selectRevision = ref(0);
// 확인 창을 띄운 연·월 선택 칸. 머물기를 고르면 칸을 새로 그리므로(selectRevision) 창이 돌려줄
// 요소가 사라진다. 새로 그린 같은 칸으로 초점을 되돌린다.
let pendingSelectId: string | null = null;

const leaveTitle = computed(() => (pendingRoute.value ? '화면 이동 확인' : '달 이동 확인'));

function requestMonth(ym: string): void {
  if (ym === selectedMonth.value) return;
  if (!hasUnsaved.value) {
    selectedMonth.value = ym;
    return;
  }
  pendingMonth.value = ym;
  const active = document.activeElement;
  pendingSelectId = active instanceof HTMLSelectElement && active.id ? active.id : 'monthly-month';
  leaveOpen.value = true;
}

function confirmLeave(): void {
  const ym = pendingMonth.value;
  const to = pendingRoute.value;
  pendingMonth.value = null;
  pendingRoute.value = null;
  leaveOpen.value = false;
  if (to) {
    leaveApproved = true;
    void router.push(to).finally(() => { leaveApproved = false; });
    return;
  }
  if (ym) selectedMonth.value = ym;
}

// 이전 달에 머문다. 주소(뒤로 가기·링크)가 먼저 바뀌어 있었다면 ?month= 도 되돌려
// 주소와 화면이 어긋나지 않게 한다.
function stayOnMonth(): void {
  pendingMonth.value = null;
  pendingRoute.value = null;
  leaveOpen.value = false;
  selectRevision.value++;
  if (route.path === ROUTE_PATHS.MONTHLY && route.query.month !== selectedMonth.value) {
    void router.replace({ query: { ...route.query, month: selectedMonth.value } });
  }
  const selectId = pendingSelectId;
  pendingSelectId = null;
  // 화면 이동 취소는 창이 원래 요소(탭·링크)로 돌려주므로 달 이동 취소만 옮긴다.
  if (selectId) void nextTick(() => document.getElementById(selectId)?.focus());
}

// 새로고침·탭 닫기. 변경분이 있을 때만 브라우저 기본 경고를 띄운다.
function warnBeforeUnload(e: BeforeUnloadEvent): void {
  if (!hasUnsaved.value) return;
  e.preventDefault();
  e.returnValue = '';
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload));

// 앱 안에서 다른 화면으로 갈 때. #/monthly ↔ #/attendance 는 같은 화면이라 입력이
// 남으므로 막지 않는다. 로그아웃(자동 로그아웃 포함)은 세션이 먼저 끊기므로 그대로 보낸다.
onBeforeRouteLeave((to) => {
  if (leaveApproved || !hasUnsaved.value || !currentMember.value) return true;
  if (to.path === ROUTE_PATHS.MONTHLY || to.path === ROUTE_PATHS.ATTENDANCE) return true;
  pendingRoute.value = to.fullPath;
  leaveOpen.value = true;
  return false;
});
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload));

// ?month= 와 고른 달은 양쪽으로 맞춘다 — 주소를 단톡방에 붙이면 같은 달이 열린다.
// 참석 창(#/attendance)은 이 화면을 배경으로 빌려 쓸 뿐이라 주소를 건드리지 않는다.
watch(() => route.query.month, (m) => {
  if (!m || typeof m !== 'string' || m === selectedMonth.value) return;
  if (isValidMonthQuery(m)) requestMonth(m);
  else rejectQueryMonth(m);
});
// 링크로 바로 들어오면 모임 목록이 늦게 와서 대상 달이 바뀔 수 있다.
watch(attendanceYM, (ym) => {
  if (route.path === ROUTE_PATHS.ATTENDANCE && !queryMonth) requestMonth(ym);
});
// 문서 제목에 보고 있는 달을 붙인다 (4-5). 참석 창은 라우터가 정한 제목 그대로.
watch(selectedMonth, (m) => {
  if (route.path === ROUTE_PATHS.MONTHLY) setPageTitle(`월간 기록 ${formatYearMonth(m)}`);
}, { immediate: true });
watch(selectedMonth, (m) => {
  if (route.path !== ROUTE_PATHS.MONTHLY || route.query.month === m) return;
  void router.replace({ query: { ...route.query, month: m } });
});

// 월 선택 칸은 requestMonth 를 거친다 (위 보호 참고).
const monthModel = computed({
  get: () => selectedMonth.value,
  set: (v: string) => requestMonth(v),
});

const monthlyData = computed(() => getMonthlyData(selectedMonth.value));

const selectedMeeting = computed(() =>
  availableMonths.value.find((m) => m.year_month === selectedMonth.value)
);

// 연도 → 월 2단 선택 (4-1). 연도는 기록이 있는 해와 고를 수 있는 달(이번 달·
// 다음 달)이 속한 해. 고를 달이 하나도 없는 해는 넣지 않는다.
const yearOptions = computed(() => {
  const years = new Set([...existingMonths.value, ...selectableNow.value].map((ym) => ym.slice(0, 4)));
  return [...years].sort().reverse().map((y) => ({ value: y, label: `${y}년` }));
});

const selectedYear = computed({
  get: () => selectedMonth.value.slice(0, 4),
  // 해를 바꾸면 그해에서 고를 수 있는 가장 최근 달(이번 달 이하 우선)로 간다.
  set: (y: string) => {
    if (y === selectedMonth.value.slice(0, 4)) return;
    const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(12 - i).padStart(2, '0')}`)
      .filter(isSelectable);
    requestMonth(months.find((ym) => ym <= currentYM.value) ?? months[months.length - 1] ?? `${y}-01`);
  },
});

const monthOptions = computed(() =>
  Array.from({ length: 12 }, (_, i) => {
    const ym = `${selectedYear.value}-${String(12 - i).padStart(2, '0')}`;
    // 고를 수 없는 달의 사유. 지난 달은 모임 기록이 없는 달이고, 다음 달 뒤는 아직 열리지 않은 달이다.
    const disabled = !isSelectable(ym);
    return {
      value: ym,
      label: `${12 - i}월`,
      disabled,
      disabledReason: disabled ? (ym < currentYM.value ? '기록 없음' : '예정') : undefined,
    };
  })
);

// 직접 입력 (Supabase 미팅 없는 달, 또는 저장된 미래월 편집용)
const manualDate = ref('');
const manualCourse = ref('');

watch(selectedMonth, (ym) => {
  // 저장된 미팅이 있으면 그 값으로 초기화 (미래월 재편집 케이스)
  const meeting = MEETINGS.find((m) => m.year_month === ym);
  if (meeting) {
    manualDate.value = meeting.meeting_date ?? '';
    const course = GOLF_COURSES.find((c) => c.id === meeting.golf_course_id);
    manualCourse.value = course?.name ?? '';
  } else {
    // 미팅 없는 미래월: 첫째 주 토요일을 기본 추천
    manualDate.value = firstSaturday(ym);
    manualCourse.value = '';
  }
}, { immediate: true });

// 미래월: 미팅이 없거나, 미팅은 저장됐지만 아직 어떤 스코어도 입력되지 않은 경우
const isFutureMonth = computed(() => {
  const meeting = availableMonths.value.find((m) => m.year_month === selectedMonth.value);
  if (!meeting) return true;
  const hasScores = MEETING_RESULTS.some(
    (r) => r.meeting_id === meeting.id && r.score !== null
  );
  return !hasScores;
});

// 모임일이 지났는데 결과(스코어)가 아직 없는 달. 화면 모양은 치르기 전 달과 같아서
// 사전 응답이 실제 참석 기록으로 읽히던 문제. 표가 '결과 입력 전' 한 줄과 '사전 응답' 표기로 가른다.
// 저장된 모임일만 본다. 모임 행이 없는 달의 추천 날짜(첫째 토요일)는 실제 모임일이 아니다.
const awaitingResults = computed(() =>
  isAwaitingResults(selectedMeeting.value?.meeting_date, !isFutureMonth.value, now.value)
);

// 참석 창(App.vue, #/attendance)은 본인 참석만 바꾼다. 아직 답할 수 있는 달
// (확인 대상 달과 그 뒤)을 볼 때 본인 줄의 이름·참석 칸을 그 창으로 잇고,
// 보고 있는 달을 주소에 실어 그 달에 저장되게 한다.
const attendanceMemberId = computed(() =>
  canAnswerAttendance(selectedMonth.value) ? currentMember.value?.id ?? null : null
);

function openAttendance(): void {
  router.push({ path: ROUTE_PATHS.ATTENDANCE, query: { month: selectedMonth.value } });
}

// 화면 노출 조건일 뿐 권한 경계가 아니다. 서버(save_meeting_results → app.can_manage_month)는
// '관리자 또는 전월 Host' 만 재검증한다. 수정 기한(모임일+3일)은 서버에 없고 이 화면만 지킨다
// (isEditableMonth, 저장 직전 deadlineBlock). 서버 기한 검증은 별도 마이그레이션 과제.
// 입력 담당(전월 Host). 결과 대기 안내에 이름을 적어 누구에게 연락할지 바로 보이게 한다.
const prevHost = computed<{ id: string; name: string } | null>(() => {
  // 전월 Host 확인 (선택된 미래월 기준 전월 → 새 미래월 추가 시 자동 갱신)
  const prevMonthNum = parseInt(selectedMonth.value.slice(5), 10) - 1;
  const prevYM = prevMonthNum === 0
    ? `${parseInt(selectedMonth.value.slice(0, 4), 10) - 1}-12`
    : `${selectedMonth.value.slice(0, 4)}-${String(prevMonthNum).padStart(2, '0')}`;
  const prevMeeting = MEETINGS.find((m) => m.year_month === prevYM);
  if (!prevMeeting) return null;
  const hostResult = MEETING_RESULTS.find(
    (r) => r.meeting_id === prevMeeting.id && r.result_rank === 'Host'
  );
  if (!hostResult) return null;
  const id = String(hostResult.member_id);
  return { id, name: MEMBERS.find((m) => String(m.id) === id)?.name ?? '' };
});
const isManager = computed(() => {
  if (!currentMember.value) return false;
  if (isAdmin.value) return true;
  // 동명이인이 있을 수 있으므로 이름이 아니라 id 로 비교한다.
  return prevHost.value !== null && prevHost.value.id === String(currentMember.value.id);
});
const prevHostName = computed(() => prevHost.value?.name ?? '');
const selfIsPrevHost = computed(
  () => !!currentMember.value && prevHost.value?.id === String(currentMember.value.id)
);

const effectiveMeetingDate = computed(
  () => selectedMeeting.value?.meeting_date ?? manualDate.value
);
const effectiveCourseName = computed(() =>
  selectedMeeting.value
    ? GOLF_COURSES.find((c) => c.id === selectedMeeting.value!.golf_course_id)?.name ?? ''
    : manualCourse.value
);

// 편집 가능 기간: 미래월(기획) 또는 모임일 +3일까지(당월 수정). now 가 1분마다 바뀌므로
// 화면을 띄워 둔 채 기한이 지나도 수정 버튼이 남지 않는다(편집 중이던 입력은 표가 붙잡아 둔다).
// 기한 규칙(모임일 + EDIT_GRACE_DAYS 일)은 monthly/editDeadline.ts 한 곳에 있다. 표 안내 문구도 같은 함수를 쓴다.
function isPastDeadline(at: Date): boolean {
  return isPastEditDeadline(effectiveMeetingDate.value, at);
}
const isEditableMonth = computed(() => isFutureMonth.value || !isPastDeadline(now.value));

// 저장 직전 기한 재판정. 서버가 기한을 보지 않으므로, 편집 중에 기한이 지났으면 여기서 막는다.
// 관리자는 잠금 해제(사유 기록)로 연 편집만 기한 뒤 저장을 허용한다.
// 관리자는 취소하지 않고 저장 줄의 '잠금 해제 후 저장'으로 입력을 그대로 둔 채 사유만 적고 다시 저장한다(recovery 'unlock').
function deadlineBlock(payload: SavePayload): { text: string; recovery: SaveRecovery } | null {
  if (isFutureMonth.value || payload.unlockReason) return null;
  tickNow();
  if (!isPastDeadline(now.value)) return null;
  return isAdmin.value
    ? { text: '수정 기한 지남 · 잠금 해제(사유 기록) 후 다시 저장', recovery: 'unlock' }
    : { text: '수정 기한 지남 · 관리자에게 수정 요청', recovery: 'blocked' };
}

// 기한이 지난(확정된) 달도 관리자는 사유를 남기고 고칠 수 있다 (4-2). 서버
// can_manage_month 는 원래 관리자에게 기한을 두지 않으므로 화면 가드만 푼다.
// 전월 Host 는 기존 3일 규칙 그대로다.
const canUnlock = computed(() => isAdmin.value && !!selectedMeeting.value && !isEditableMonth.value);

// 사유를 meetings.notes 끝에 [YYYY-MM-DD 수정: 사유] 로 덧붙인다. 결과 저장이
// 끝난 뒤에 붙인다 — 먼저 붙이면 저장이 실패해도 수정했다는 기록이 남는다.
// 결과 저장과 같은 트랜잭션에 넣으려면 save_meeting_results 에 사유 인자가 필요하다(마이그레이션 승인 대기).
// 그때까지 화면에서 읽고-덧붙여-쓰기 경합만 막는다: 읽은 notes 가 그대로일 때만 쓰고(비교 후 쓰기),
// 그사이 다른 관리자가 사유를 붙였으면 다시 읽어 그 뒤에 붙인다. 두 번 다 밀리면 실패로 알린다.
const EDIT_NOTE_ATTEMPTS = 2;
async function appendEditNote(yearMonth: string, reason: string): Promise<void> {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const line = `[${stamp} 수정: ${reason}]`;
  for (let attempt = 0; attempt < EDIT_NOTE_ATTEMPTS; attempt++) {
    const { data, error } = await supabase.from('meetings').select('notes').eq('year_month', yearMonth).single();
    if (error) throw error;
    const raw = (data?.notes as string | null) ?? null;
    const prev = raw?.trim();
    let query = supabase
      .from('meetings')
      .update({ notes: prev ? `${prev}\n${line}` : line })
      .eq('year_month', yearMonth);
    query = raw === null ? query.is('notes', null) : query.eq('notes', raw);
    const { data: updated, error: upErr } = await query.select('year_month');
    if (upErr) throw upErr;
    if (updated && updated.length > 0) return;
  }
  throw new Error('edit note conflict');
}

const saveError = ref<string | null>(null);
// 실패 뒤 복구 경로(입력을 잃지 않는 행동). 저장 줄 둘째 줄과 '최신 기록 불러오기' 버튼이 이 값을 본다.
const saveRecovery = ref<SaveRecovery>('retry');
const reloadFailed = ref(false);
const RELOAD_FAILED_TEXT = '저장 완료 · 최신 기록 불러오기 실패로 표가 이전 값일 수 있음';
const reloading = ref(false);

async function retryReload(): Promise<void> {
  if (reloading.value) return;
  reloading.value = true;
  await loadData();
  reloadFailed.value = !!dataError.value;
  reloading.value = false;
  if (reloadFailed.value) {
    toast({ title: '불러오기 실패', description: '잠시 후 다시 시도', variant: 'destructive' });
  }
}

// 편집 진입·종료·월 이동 때 지난 저장 실패 표시를 지운다. 저장 중에는 건드리지 않는다.
function clearSaveError(): void {
  reloadFailed.value = false;
  if (saveState.value === 'error') {
    saveState.value = 'idle';
    saveError.value = null;
    saveRecovery.value = 'retry';
  }
}

// 저장 실패(회원 목록·Host 가 최신과 다름) 뒤 편집을 닫지 않고 최신 기록만 다시 받는다.
// 새로고침은 입력을 지우므로 이 길을 둔다. 표는 reloading 동안 달 판정이 바뀌어도 입력을 비우지 않고
// (MonthlyTable 의 초기화 감시자), 입력값은 회원 id 로 묶여 있어 새 목록에 그대로 붙는다.
async function reloadKeepInput(): Promise<void> {
  if (reloading.value || saveState.value === 'saving') return;
  reloading.value = true;
  await loadData();
  // 표의 감시자가 reloading 을 본 뒤에 내린다.
  await nextTick();
  reloading.value = false;
  if (dataError.value) {
    saveError.value = '최신 기록 불러오기 실패 · 입력값 그대로 유지 · 잠시 후 다시 불러오기';
    saveRecovery.value = 'reload';
    saveState.value = 'error';
    return;
  }
  saveState.value = 'idle';
  saveError.value = null;
  saveRecovery.value = 'retry';
  toast({ title: '최신 기록 불러옴', description: '입력값 그대로 유지 · 확인 후 다시 저장' });
}
const saveState = ref<'idle' | 'saving' | 'error'>('idle');
watch(selectedMonth, clearSaveError);

// save_meeting_results 거절 사유는 monthly/saveErrors.ts 가 개조식 + 다음 행동으로 바꾼다.
// 맞는 규칙이 없으면 describeError 결과(서버 원문 또는 일반 안내)를 그대로 쓴다.
// 입력값이 남아 있다는 복구 경로는 표 하단 저장 줄이 따로 적는다.
function describeSaveError(err: unknown): { text: string; recovery: SaveRecovery } {
  const text = describeError(err, '저장 실패');
  return mapSaveError(text) ?? { text, recovery: 'retry' };
}

async function handleSaveMonth(payload: SavePayload): Promise<void> {
  if (saveState.value === 'saving') return;
  const blocked = deadlineBlock(payload);
  if (blocked) {
    // 낭독은 저장 줄 alert 하나가 맡는다(아래 catch 와 같음).
    // 이미 실패 상태면 알림 틀 내용을 한 번 비웠다 채워 같은 문구도 다시 읽히게 한다.
    if (saveState.value === 'error') {
      saveState.value = 'idle';
      await nextTick();
    }
    saveError.value = blocked.text;
    saveRecovery.value = blocked.recovery;
    saveState.value = 'error';
    return;
  }
  saveError.value = null;
  saveState.value = 'saving';
  try {
    // 골프장·모임·결과를 한 트랜잭션으로 저장한다(save_meeting_results). 도중에
    // 실패하면 서버가 전부 되돌리므로, 그 달 결과가 비는 일이 없다.
    // 스코어가 있으면 참석으로 보는 규칙·입력 검증은 서버가 다시 한다.
    const courseName = manualCourse.value.trim();
    // 띄어쓰기만 다른 이름('레이크 사이드'·'레이크사이드')은 같은 골프장으로 본다. 새로 만들면 중복 골프장이 생긴다.
    const courseKey = courseName.replace(/\s+/g, '');
    const existingCourse = GOLF_COURSES.find((c) => c.name.replace(/\s+/g, '') === courseKey);
    const hostMemberId = Object.entries(payload.ranks).find(([, v]) => v === 'Host')?.[0] ?? null;

    const rows = monthlyData.value.map((row) => ({
      member_id: parseInt(row.member_id, 10),
      attended: payload.attendance[row.member_id] ?? false,
      score: payload.scores[row.member_id] ?? '',
      result_group: payload.groups[row.member_id] || null,
      result_rank: payload.ranks[row.member_id] || null,
    }));

    const { data, error } = await supabase.rpc('save_meeting_results', {
      p_year_month: selectedMonth.value,
      p_meeting_date: manualDate.value || null,
      p_course_id: existingCourse ? parseInt(existingCourse.id, 10) : null,
      p_new_course_name: existingCourse ? null : courseName || null,
      p_host_member_id: hostMemberId ? parseInt(hostMemberId, 10) : null,
      p_rows: rows,
    });
    if (error) throw error;
    const res = data as { ok: boolean; message?: string; saved?: number };
    if (!res.ok) throw new Error(res.message ?? '저장 실패');

    // 결과는 이미 저장됐으니 사유를 못 붙여도 저장 실패로 돌리지 않는다. 대신 알린다.
    let noteFailed = false;
    if (payload.unlockReason) {
      try {
        await appendEditNote(selectedMonth.value, payload.unlockReason);
      } catch {
        noteFailed = true;
      }
    }

    await loadData();
    // loadData 는 실패해도 던지지 않는다. 저장은 됐으니 실패로 돌리지 않되, 표가 옛 값일 수 있음을 알린다.
    reloadFailed.value = !!dataError.value;
    saveState.value = 'idle';
    if (noteFailed) {
      // 사유 원문을 함께 보인다. 잠금 해제 사유는 저장 후 화면에서 사라지므로 여기서 놓치면 다시 찾을 곳이 없다.
      toast({
        title: '수정 사유 기록 실패',
        description: `결과는 저장 완료 · 모임 메모에 사유 직접 기록 필요: ${payload.unlockReason}`,
        variant: 'destructive',
        // 8초 뒤 사라지면 사유를 옮겨 적을 곳이 없다. 직접 닫을 때까지 남긴다.
        duration: 0,
      });
    }
    // 서버 규칙(참석 또는 스코어 있음 = 참석)대로 센다. 전체 회원 행 수를 적으면 참석자 수로 읽힌다.
    const attendedCount = rows.filter((r) => r.attended || r.score.trim() !== '').length;
    const scoredCount = rows.filter((r) => r.score.trim() !== '').length;
    // 재조회가 실패했으면 토스트에도 적는다. 배너를 못 보고 지나쳐도 표가 옛 값일 수 있음을 알 수 있다.
    // 토스트 영역이 항상 있는 live 영역이라 낭독 알림도 이 한 번이 맡는다. 다음 행동은 배너 버튼과 같은 말이다.
    toast({
      title: '저장 완료',
      description: `${formatYearMonth(selectedMonth.value)} 참석 ${attendedCount}명 · 스코어 ${scoredCount}명${
        reloadFailed.value ? ' · 표가 이전 값일 수 있음 · 다시 불러오기 필요' : ''
      }`,
    });
  } catch (err) {
    // 실패 사유는 하단 고정 저장 줄(role=alert)이 다시 저장할 때까지 보이고 한 번 읽는다.
    // 같은 사유를 토스트(status)로도 띄우면 낭독기가 두 번 읽으므로 토스트는 두지 않는다.
    const mapped = describeSaveError(err);
    saveError.value = mapped.text;
    saveRecovery.value = mapped.recovery;
    saveState.value = 'error';
  }
}
</script>

<template>
  <div class="w-full bg-background">
    <div class="container mx-auto px-4 py-2 max-w-5xl">
      <!-- 저장은 끝났고 재조회만 실패한 상태라 오류가 아니라 주의다. 오류색이면 저장 실패로 읽힌다.
           낭독 알림은 저장 완료 토스트(항상 있는 live 영역) 한 번이 맡는다. 배너까지 live 영역이면 같은
           내용을 두 번 읽으므로 배너는 role 없이 둔다. 배너 문구는 낭독기에서 숨기지 않고 버튼의
           aria-describedby 로 이어, 알림이 지나간 뒤 버튼에 닿아도 무엇을 다시 불러오는지 읽힌다. -->
      <Alert
        v-if="reloadFailed"
        role="none"
        variant="warning"
        class="mb-3 flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-sm"
      >
        <span id="monthly-reload-failed" class="min-w-0 flex-1">{{ RELOAD_FAILED_TEXT }}</span>
        <Button
          type="button"
          size="xs"
          variant="outline"
          aria-describedby="monthly-reload-failed"
          :aria-disabled="reloading || undefined"
          class="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          @click="retryReload"
        >
          {{ reloading ? '불러오는 중…' : '다시 불러오기' }}
        </Button>
      </Alert>
      <MonthlyTable
        :year-month="selectedMonth"
        :monthly-data="monthlyData"
        :meeting-date="effectiveMeetingDate"
        :meeting-date-tentative="!selectedMeeting?.meeting_date"
        :course-name="effectiveCourseName"
        :is-manager="isManager"
        :prev-host-name="prevHostName"
        :self-is-prev-host="selfIsPrevHost"
        :can-unlock="canUnlock"
        :is-future-month="isFutureMonth"
        :awaiting-results="awaitingResults"
        :is-editable="isEditableMonth"
        v-model:selected-month="monthModel"
        v-model:selected-year="selectedYear"
        :year-options="yearOptions"
        :month-options="monthOptions"
        v-model:manual-date="manualDate"
        v-model:manual-course="manualCourse"
        :save-state="saveState"
        :save-error="saveError"
        :save-recovery="saveRecovery"
        :reloading="reloading"
        :attendance-member-id="attendanceMemberId"
        :select-revision="selectRevision"
        @dirty-change="hasUnsaved = $event"
        @save="handleSaveMonth"
        @clear-save-error="clearSaveError"
        @reload-keep-input="reloadKeepInput"
        @open-attendance="openAttendance"
      />

      <!-- 저장하지 않은 입력이 있는 채로 달을 바꾸거나 다른 화면으로 가려 할 때 -->
      <Dialog :open="leaveOpen" :label="leaveTitle" content-class="sm:max-w-sm" @update:open="(v: boolean) => { if (!v && (pendingMonth || pendingRoute)) stayOnMonth(); }">
        <div class="space-y-3">
          <DialogTitle class="mb-0">{{ leaveTitle }}</DialogTitle>
          <p v-if="pendingRoute" class="text-sm">저장하지 않은 입력 있음. 다른 화면으로 이동하면 입력한 내용 삭제</p>
          <p v-else class="text-sm">저장하지 않은 입력 있음. 다른 달로 이동하면 입력한 내용 삭제</p>
          <p v-if="pendingMonth" class="text-sm text-muted-foreground">{{ formatYearMonth(selectedMonth) }} → {{ formatYearMonth(pendingMonth) }}</p>
          <DialogFooter>
            <Button type="button" variant="outline" @click="stayOnMonth">{{ pendingRoute ? '이 화면에 머물기' : '이 달에 머물기' }}</Button>
            <Button type="button" variant="destructive" @click="confirmLeave">입력 폐기하고 이동</Button>
          </DialogFooter>
        </div>
      </Dialog>
    </div>
  </div>
</template>
