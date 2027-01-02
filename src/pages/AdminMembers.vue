<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { refDebounced, useElementSize } from '@vueuse/core';
import { AlertCircle, Copy, RefreshCw, Share2, UserPlus, X } from 'lucide-vue-next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/composables/useAuth';
import { useCompactTable } from '@/composables/useCompactTable';
import { useToast } from '@/composables/useToast';
import { ROUTE_PATHS } from '@/lib';
import { describeError, describeFailure, type DescribeOptions } from '@/lib/errors';
import { DASH, formatLastLogin, formatYearMonth } from '@/lib/format';
import Alert from '@/components/ui/Alert.vue';
import AlertDescription from '@/components/ui/AlertDescription.vue';
import AsyncState from '@/components/ui/AsyncState.vue';
import Badge from '@/components/ui/Badge.vue';
import Button from '@/components/ui/Button.vue';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import Dialog from '@/components/ui/Dialog.vue';
import DialogTitle from '@/components/ui/DialogTitle.vue';
import DialogFooter from '@/components/ui/DialogFooter.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Select from '@/components/ui/Select.vue';
import Table from '@/components/ui/Table.vue';
import TableHeader from '@/components/ui/TableHeader.vue';
import TableBody from '@/components/ui/TableBody.vue';
import TableRow from '@/components/ui/TableRow.vue';
import TableHead from '@/components/ui/TableHead.vue';
import TableCell from '@/components/ui/TableCell.vue';
import RowDetailDialog from '@/components/ui/RowDetailDialog.vue';
import RowDetailButton from '@/components/ui/RowDetailButton.vue';
import DetailItem from '@/components/ui/DetailItem.vue';
import DropdownMenu, { type DropdownMenuItem } from '@/components/ui/DropdownMenu.vue';

/**
 * 회원 관리 (관리자 전용).
 *
 * members 를 직접 select 하지 않고 admin_members() RPC 로 읽는다. anon 에게
 * members.role 의 SELECT 권한이 없어서(P1-2 의 컬럼 단위 권한) 등급을 볼 방법이
 * 그것뿐이고, 쓰기도 정책이 아니라 RPC 로만 열려 있다. 아래 라우팅 가드는
 * 편의일 뿐 권한 경계가 아니다 — 서버가 다시 판정한다.
 */

const router = useRouter();
const { isLoggedIn, isAdmin, currentMember } = useAuth();
const { toast } = useToast();

if (!isLoggedIn.value) router.replace(ROUTE_PATHS.HOME);
else if (!isAdmin.value) router.replace(ROUTE_PATHS.MONTHLY);

interface AdminMemberRow {
  id: number;
  name: string;
  role: 'admin' | 'member';
  enrollment_year: number | null;
  /** 휴면 시작월(YYYY-MM). 현역이면 null. */
  dormant_from: string | null;
  /** meeting_results 전체 행 수(불참·미기록 포함). 삭제 가능 판단에 쓴다. */
  result_count: number;
  /** 스코어가 있는 참석 횟수. 표의 "참석" 열. */
  attended_count: number;
  hosted_count: number;
  last_login_at: string | null;
}

// ── 조회 ─────────────────────────────────────────────────────────────────────
const rows = ref<AdminMemberRow[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
/**
 * 표가 이미 있는 상태에서 다시 읽다 실패한 사유. 첫 로드 실패(error)와 나눈다.
 * 조치 직후 재조회가 한 번 실패했다고 명단 전체를 오류 화면으로 바꾸면, 방금 처리한
 * 줄과 초점 복귀 자리(member-actions-*)까지 사라진다. 표는 남기고 위에 안내만 띄운다.
 */
const refreshError = ref<string | null>(null);
/** 어느 줄에 요청이 나가 있는지. 그 줄의 버튼만 잠근다. */
const busyId = ref<number | null>(null);

// 요청 순번. 연속 새로고침에서 늦게 도착한 이전 응답이 최신 응답을 덮지 못하게 한다.
let loadSeq = 0;

// 이 화면을 읽는 사람은 관리자 본인이다. 서버 오류 꼬리에 "관리자에게 문의"를 붙이지 않는다.
const ADMIN: DescribeOptions = { audience: 'admin' };

/**
 * 표를 갈아엎는 골격(스켈레톤)은 처음 불러올 때(표가 비어 있을 때)만 쓴다. 조치 뒤 다시
 * 읽을 때는 표·검색칸을 그대로 두고 새로고침 버튼 회전과 aria-busy 로만 알린다 — 긴 명단
 * 아래쪽을 연달아 처리할 때 스크롤·초점이 맨 위로 튀지 않게.
 */
const showSkeleton = computed(() => loading.value && rows.value.length === 0);

async function load(): Promise<void> {
  // 비관리자는 곧 redirect 되므로 RPC 를 부르지 않는다.
  if (!isAdmin.value) return;
  const seq = ++loadSeq;
  loading.value = true;
  error.value = null;

  const { data, error: rpcError } = await supabase.rpc('admin_members');
  if (seq !== loadSeq) return;

  if (rpcError) {
    // 권한 없음(42501)도 그대로 보여준다. 빈 표로 두면 회원이 없는 것과
    // 구분되지 않는다.
    const message = describeError(rpcError, '회원 목록 불러오기 실패', ADMIN);
    if (rows.value.length > 0) {
      // 재조회 실패: 기존 표 유지 + 표 위 안내(다시 시도).
      refreshError.value = message;
    } else {
      error.value = message;
    }
  } else {
    rows.value = (data ?? []) as AdminMemberRow[];
    refreshError.value = null;
  }
  loading.value = false;
}

onMounted(() => void load());

/**
 * 재조회 실패 안내의 [다시 시도]. 성공하면 안내 줄(과 그 안의 버튼)이 사라지므로
 * 초점이 문서 맨 앞으로 빠지지 않게 검색칸으로 옮긴다.
 */
async function retryRefresh(): Promise<void> {
  await load();
  await nextTick();
  const active = document.activeElement;
  if (!active || active === document.body || !active.isConnected) {
    document.getElementById('member-search')?.focus();
  }
}

const adminCount = computed(() => rows.value.filter((r) => r.role === 'admin').length);

// 표시 순서 (5-3): 현역을 이름순으로 먼저, 그 아래 휴면을 최근에 쉰 순서로.
// 서버는 id 순으로 주지만, 회원을 찾을 때는 이름으로 찾는다.
const sortedRows = computed(() =>
  [...rows.value].sort((a, b) => {
    if (!a.dormant_from !== !b.dormant_from) return a.dormant_from ? 1 : -1;
    if (a.dormant_from && b.dormant_from && a.dormant_from !== b.dormant_from) {
      return a.dormant_from < b.dormant_from ? 1 : -1;
    }
    return a.name.localeCompare(b.name, 'ko');
  })
);

// 이름 검색. 명단이 길어져도 한 사람을 바로 찾게 한다. 공백·대소문자는 무시한다.
const query = ref('');
const visibleRows = computed(() => {
  const q = query.value.replace(/\s+/g, '').toLowerCase();
  if (!q) return sortedRows.value;
  return sortedRows.value.filter((r) => r.name.replace(/\s+/g, '').toLowerCase().includes(q));
});
// 검색 결과를 낭독기에 알린다. 칸에 글자를 칠 때마다 읽으면 시끄러워 입력이 멈춘 뒤 한 번만 바꾼다.
// 알림 영역은 늘 DOM 에 두고 글자만 바꾼다 — v-if 로 새로 생기는 status 는 무시되는 조합이 있다.
const searchAnnounce = refDebounced(
  computed(() => {
    if (!query.value.trim()) return '';
    const n = visibleRows.value.length;
    return n > 0 ? `검색 결과 ${n}명` : `"${query.value.trim()}" 이름의 회원 없음`;
  }),
  600
);

// ── 실패 사유 문구 ───────────────────────────────────────────────────────────
// 서버가 돌려주는 reason 을 사람 말로 옮긴다. 사유를 감추고 "실패했습니다" 만
// 띄우면 왜 막혔는지 알 수 없어 같은 시도를 반복하게 된다.
const REASONS: Record<string, string> = {
  invalid_name: '이름 확인 필요 (1~50자)',
  duplicate_name: '같은 이름의 회원 이미 있음',
  invalid_std_hc: '기준핸디는 0~54 사이 정수만 가능',
  invalid_month: '월은 YYYY-MM 형식만 가능',
  invalid_role: '잘못된 등급 값',
  not_found: '이미 삭제된 회원',
  self: '본인 계정에는 사용 불가',
  self_demote: '본인 등급은 스스로 내리기 불가',
  last_admin: '마지막 관리자 · 다른 회원을 먼저 관리자로 올리기 필요',
};

/** 서버가 모르는 사유를 돌려줬을 때 토스트 설명. 제목만 남으면 할 일을 알 수 없다. */
const UNKNOWN_REASON = '잠시 후 다시 시도 · 반복 시 새로고침';

function describeReason(reason: string | undefined, fallback: string): string {
  return (reason && REASONS[reason]) || fallback;
}

interface RpcResult {
  ok: boolean;
  reason?: string;
  result_count?: number;
  hosted_count?: number;
  /** add_member · reset_member_pin 성공 시에만. 화면에 한 번 보여주고 버린다. */
  temp_pin?: string;
}

// ── 조치 실패 안내(표 위, 닫을 때까지 유지) ─────────────────────────────────────
// 창이 닫힌 뒤 생기는 실패(임시 PIN 수신 실패·복귀·되돌리기)는 복구 지시를 담고 있다.
// 8초 토스트는 읽는 도중 사라지므로, 표 위 sticky 안내 줄 묶음의 상시 alert 틀에 남긴다.
interface ActionError {
  /** 대상 · 무엇이 실패 · 원인 */
  text: string;
  /** 다음 행동(개조식). 없으면 생략. */
  next?: string[];
}
const actionError = ref<ActionError | null>(null);

function showActionError(text: string, next?: string[]): void {
  actionError.value = { text, next };
}

async function closeActionError(): Promise<void> {
  actionError.value = null;
  // 닫기 버튼이 사라지며 빠진 초점은 검색칸으로 돌린다.
  await nextTick();
  const active = document.activeElement;
  if (!active || active === document.body || !active.isConnected) {
    document.getElementById('member-search')?.focus();
  }
}

// ── 임시 PIN 1회 표시 ────────────────────────────────────────────────────────
// 서버는 해시만 남기므로 이 창을 닫으면 누구도 다시 볼 수 없다. 값은 이 ref
// 에만 있다가 창을 닫는 순간 지운다 — 콘솔·토스트·저장소 어디에도 싣지 않는다.
const tempPin = ref<{ name: string; pin: string } | null>(null);
const tempPinOpen = computed({
  get: () => tempPin.value !== null,
  set: (open: boolean) => { if (!open) tempPin.value = null; },
});
const tempPinCopied = ref(false);
// 복사·공유 실패 사유. 창 밖 토스트는 aria-modal 때문에 낭독·Tab 이 닿지 않아 창 안 문단(role=alert)에 둔다.
const tempPinError = ref('');

function showTempPin(name: string, pin: string | undefined, via: 'add' | 'reset'): void {
  if (!pin) {
    // 회원은 이미 추가(또는 PIN 초기화)됐는데 PIN 값만 못 받은 상황. 다음 행동이 이 안내뿐이라
    // 사라지는 토스트가 아니라 닫을 때까지 남는 표 위 알림에 둔다.
    showActionError(`${name} · 임시 PIN 수신 실패 · 서버 응답에 PIN 없음(이전 버전 서버)`, [
      via === 'add' ? '명단에는 추가됨' : 'PIN 초기화는 완료 · 기존 로그인 해제됨',
      via === 'add' ? 'PIN 초기화로 새 임시 PIN 발급' : 'PIN 초기화 다시 실행으로 새 임시 PIN 발급',
    ]);
    return;
  }
  tempPinCopied.value = false;
  tempPinError.value = '';
  tempPin.value = { name, pin };
}

async function copyTempPin(): Promise<void> {
  if (!tempPin.value) return;
  try {
    await navigator.clipboard.writeText(tempPin.value.pin);
    tempPinCopied.value = true;
    tempPinError.value = '';
  } catch {
    tempPinError.value = '복사 실패 · 숫자를 직접 옮겨 적기 필요';
  }
}

// 공유 창(navigator.share)은 사용자가 누를 때만 연다. 값은 공유 대상에만 넘기고
// 여기서는 남기지 않는다.
const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

async function shareTempPin(): Promise<void> {
  if (!tempPin.value) return;
  try {
    await navigator.share({
      text: `따만라자 골프모임 임시 PIN ${tempPin.value.pin} · 첫 로그인에서 새 PIN 설정`,
    });
    // 공유 창에서 보냈으면 복사와 같이 전달한 것으로 본다(닫기 버튼 문구).
    tempPinCopied.value = true;
    tempPinError.value = '';
  } catch (e) {
    // 사용자가 공유 창을 닫은 경우(AbortError)는 실패가 아니다.
    if (e instanceof DOMException && e.name === 'AbortError') return;
    tempPinError.value = '공유 실패 · 복사 후 직접 전달 필요';
  }
}

/**
 * 회원 관리 RPC 공통 호출. 실패는 조용히 넘기지 않는다 — 표가 그대로라
 * 성공한 것처럼 보인다. 창 안에서 부른 경우(onError)는 통신 오류도 그 창
 * 안에 남기고, 창 없이 부른 경우(복귀)만 토스트로 알린다. 한 창에서 사유
 * 오류는 창 안, 통신 오류는 토스트로 갈라지면 어디를 봐야 할지 헷갈린다.
 */
async function callRpc(
  fn: string,
  args: Record<string, unknown>,
  fallback: string,
  onError?: (message: string) => void
): Promise<RpcResult | null> {
  // fallback 은 "회원 추가 실패" 같은 명사형 주어다. 원인·조치 줄은 describeFailure 가
  // 한 번만 만든다 — 창 안에서는 주어를 한 번 붙이고, 토스트는 제목이 주어를 맡는다.
  const fail = (description: string): null => {
    if (onError) onError(`${fallback} · ${description}`);
    else toast({ title: fallback, description, variant: 'destructive' });
    return null;
  };

  const { data, error: rpcError } = await supabase.rpc(fn, args);
  if (rpcError) return fail(describeFailure(rpcError, fallback, ADMIN));

  const res = (data ?? null) as RpcResult | null;
  if (!res) return fail('서버 응답 없음 · 다시 시도');
  return res;
}

/**
 * 조치 뒤 초점 자리. 표는 그대로 남지만 누른 버튼이 다른 버튼으로 바뀌면(휴면 ↔ 복귀)
 * 초점이 문서 맨 앞으로 빠진다. 그때만 같은 줄의 첫 관리 버튼(좁은 화면은 ⋯)으로,
 * 줄이 사라졌으면(삭제) 검색칸으로 옮긴다. 초점이 살아 있으면 건드리지 않는다.
 */
async function keepFocusNear(memberId: number): Promise<void> {
  await nextTick();
  const active = document.activeElement;
  if (active && active !== document.body && active.isConnected) return;
  const rowActions = document.getElementById(`member-actions-${memberId}`);
  const target = rowActions?.querySelector<HTMLElement>('button:not([disabled])') ?? document.getElementById('member-search');
  target?.focus();
}

// ── 회원 추가 ────────────────────────────────────────────────────────────────
// 기준핸디와 시작월을 함께 받는 이유: monthly_handicaps 행이 없으면 월간 기록
// 표가 그 회원을 통째로 건너뛴다. 추가는 됐는데 화면에 안 보이는 상태가 된다.
const addOpen = ref(false);
const addName = ref('');
const addStdHc = ref('');
const addYear = ref(String(new Date().getFullYear()));
const addMonth = ref(currentYearMonth());
// Select 는 문자열만 주고받는다. 좁은 타입으로 두면 v-model 이 타입 검사에서 막힌다.
const addRole = ref('member');
const addSaving = ref(false);
const addError = ref<string | null>(null);
// 칸별 오류는 저장을 누른 뒤부터 보인다. 입력 도중 빨간 글자가 먼저 뜨지 않게 한다.
const addTried = ref(false);

const STD_HC_MIN = 0;
const STD_HC_MAX = 54;
const ENROLL_MIN = 1970;

// 서버(add_member)와 같은 규칙을 보내기 전에 본다. 서버가 거절하면 형 변환
// 오류 원문("invalid input syntax…")이 그대로 나오던 것을 사람 말로 바꾼다.
const addNameError = computed(() => {
  const name = addName.value.trim();
  if (!name) return '이름 입력 필요';
  if (name.length > 50) return '이름은 50자 이내';
  return null;
});

const addStdHcError = computed(() => {
  const v = addStdHc.value.trim();
  if (v === '') return '기준핸디 입력 필요';
  if (!/^\d+$/.test(v)) return '소수점·기호 없이 정수만 입력';
  const n = Number(v);
  if (n < STD_HC_MIN || n > STD_HC_MAX) return `${STD_HC_MIN}~${STD_HC_MAX} 사이만 가능`;
  return null;
});

const addYearError = computed(() => {
  const v = addYear.value.trim();
  if (v === '') return null; // 비워 두면 서버가 올해로 저장
  const max = new Date().getFullYear();
  if (!/^\d{4}$/.test(v)) return '네 자리 연도로 입력 (예: 2024)';
  const n = Number(v);
  if (n < ENROLL_MIN || n > max) return `${ENROLL_MIN}~${max} 사이만 가능`;
  return null;
});

// type="month" 를 모르는 브라우저(데스크톱 Firefox·Safari 일부)는 글자 칸으로 그린다.
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const addMonthError = computed(() =>
  MONTH_PATTERN.test(addMonth.value.trim()) ? null : 'YYYY-MM 형식으로 입력 (예: 2027-03)'
);

// 추가 창의 기준핸디는 시작월 행(monthly_handicaps.year_month = 시작월)에 저장된다.
// 가입연도(예: 2015)가 아니라 시작월의 연도로 '27년 기준핸디' 약식을 붙인다.
// 시작월을 비우면 서버가 이번 달로 저장하므로 올해를, 형식이 틀리면 연도 없이 둔다.
const addStdLabel = computed(() => {
  const m = addMonth.value.trim() || currentYearMonth();
  return MONTH_PATTERN.test(m) ? `${m.slice(2, 4)}년 기준핸디` : '기준핸디';
});

const addInvalid = computed(
  () => !!(addNameError.value || addStdHcError.value || addYearError.value || addMonthError.value)
);

function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function openAdd(): void {
  addName.value = '';
  addStdHc.value = '';
  addYear.value = String(new Date().getFullYear());
  addMonth.value = currentYearMonth();
  addRole.value = 'member';
  addError.value = null;
  addTried.value = false;
  addOpen.value = true;
}

const ADD_FIELD_IDS = ['add-name', 'add-std-hc', 'add-year', 'add-month'] as const;

async function submitAdd(): Promise<void> {
  if (addSaving.value) return;
  addTried.value = true;
  addError.value = null;
  if (addInvalid.value) {
    // 첫 번째로 틀린 칸으로 옮긴다. 오류 문구는 그 칸에 연결돼 함께 읽힌다.
    const errors = [addNameError.value, addStdHcError.value, addYearError.value, addMonthError.value];
    const i = errors.findIndex((e) => e !== null);
    document.getElementById(ADD_FIELD_IDS[i])?.focus();
    return;
  }
  addSaving.value = true;

  const name = addName.value.trim();
  const res = await callRpc(
    'add_member',
    {
      p_name: name,
      p_std_hc: Number(addStdHc.value.trim()),
      p_enrollment_year: addYear.value.trim() === '' ? null : Number(addYear.value.trim()),
      p_start_month: addMonth.value.trim(),
      p_role: addRole.value,
    },
    '회원 추가 실패',
    (m) => { addError.value = m; }
  );
  addSaving.value = false;

  if (!res) return;
  if (!res.ok) {
    // 모달 안에 남긴다. 토스트는 몇 초 뒤 사라져 무엇을 고쳐야 할지 잊힌다.
    addError.value = describeReason(res.reason, `회원 추가 실패 · ${UNKNOWN_REASON}`);
    return;
  }

  addOpen.value = false;
  showTempPin(name, res.temp_pin, 'add');
  await load();
}

// ── 등급 변경 ────────────────────────────────────────────────────────────────
// 권한 부여·회수는 오탭 비용이 커서 확인 창을 한 번 거친다.
const roleOpen = ref(false);
const roleRow = ref<AdminMemberRow | null>(null);
const roleSaving = ref(false);
const roleError = ref<string | null>(null);
const roleNext = computed(() => (roleRow.value?.role === 'admin' ? 'member' : 'admin'));

function toggleRole(row: AdminMemberRow): void {
  roleRow.value = row;
  roleError.value = null;
  roleOpen.value = true;
}

async function submitRole(): Promise<void> {
  const row = roleRow.value;
  if (!row) return;
  const next = roleNext.value;
  if (roleSaving.value) return;
  busyId.value = row.id;
  roleSaving.value = true;
  roleError.value = null;

  const res = await callRpc(
    'set_member_role',
    { p_member_id: row.id, p_role: next },
    '등급 변경 실패',
    (m) => { roleError.value = m; }
  );
  busyId.value = null;
  roleSaving.value = false;

  // 실패하면 창을 그대로 두고 사유를 창 안에 보인다 (다른 입력 창과 같은 방식).
  if (!res) return;
  if (!res.ok) {
    roleError.value = describeReason(res.reason, `등급 변경 실패 · ${UNKNOWN_REASON}`);
    return;
  }

  roleOpen.value = false;
  toast({ title: `${row.name} · ${next === 'admin' ? '관리자' : '회원'}로 변경 완료` });
  await load();
}

// ── 휴면 · 복귀 ──────────────────────────────────────────────────────────────
// 기록이 있는 회원을 명단에서 빼는 정상 경로다. 지난 기록은 그대로 두고
// 그 달 이후의 집계·랭킹·로그인 목록에서만 빠진다.
const dormantOpen = ref(false);
const dormantRow = ref<AdminMemberRow | null>(null);
const dormantMonth = ref(currentYearMonth());
const dormantSaving = ref(false);
const dormantError = ref<string | null>(null);
const dormantTried = ref(false);
const dormantMonthError = computed(() =>
  MONTH_PATTERN.test(dormantMonth.value.trim()) ? null : 'YYYY-MM 형식으로 입력 (예: 2027-03)'
);
// 지난 달을 고르면 이미 치른 모임의 집계·랭킹에서도 빠진다. 형식이 맞을 때만 확인 전에 알린다.
const dormantPastMonth = computed(() => {
  const m = dormantMonth.value.trim();
  return !dormantMonthError.value && m < currentYearMonth();
});

function openDormant(row: AdminMemberRow): void {
  dormantRow.value = row;
  dormantMonth.value = row.dormant_from ?? currentYearMonth();
  dormantError.value = null;
  dormantTried.value = false;
  dormantOpen.value = true;
}

async function submitDormant(): Promise<void> {
  const row = dormantRow.value;
  if (!row || dormantSaving.value) return;

  dormantTried.value = true;
  dormantError.value = null;
  if (dormantMonthError.value) {
    document.getElementById('dormant-month')?.focus();
    return;
  }
  dormantSaving.value = true;
  const from = dormantMonth.value.trim();
  const res = await callRpc(
    'set_member_dormant',
    { p_member_id: row.id, p_from: from },
    '휴면 처리 실패',
    (m) => { dormantError.value = m; }
  );
  dormantSaving.value = false;

  if (!res) return;
  if (!res.ok) {
    dormantError.value = describeReason(res.reason, `휴면 처리 실패 · ${UNKNOWN_REASON}`);
    return;
  }

  dormantOpen.value = false;
  toast({ title: `${row.name} · ${formatYearMonth(from)}부터 휴면 처리 완료` });
  await load();
  await keepFocusNear(row.id);
}

/**
 * 휴면 해제. 되돌리기 쉬운 조작이라 별도 확인 없이 바로 처리한다.
 * 잘못 누른 경우를 위해 표 위 안내 줄에 [되돌리기]를 남긴다. 사라지는 토스트가 아니라
 * 닫을 때까지 화면에 머물고, 누른 버튼이 사라지므로 초점도 그 [되돌리기]로 옮긴다 —
 * 키보드·낭독기 사용자도 시간 제한 없이 바로 닿는다(WCAG 2.1.1·2.2.1).
 */
interface RestoreNotice {
  id: number;
  name: string;
  text: string;
  /** 되돌릴 휴면 시작월. 되돌린 뒤·되돌릴 수 없으면 null. */
  undoFrom: string | null;
}
const restoreNotice = ref<RestoreNotice | null>(null);
const noticeEl = ref<HTMLElement | null>(null);
// 안내 줄(sticky top-0)과 표 열 제목(sticky top-0)이 같은 main 에 붙는다. 안내가 떠 있으면
// 열 제목이 그 뒤로 숨으므로 열 제목을 안내 높이만큼 내린다. 안내가 없으면 높이 0.
const noticeBarEl = ref<HTMLElement | null>(null);
const { height: noticeBarHeight } = useElementSize(noticeBarEl, undefined, { box: 'border-box' });

/** 그사이 다른 경로로 다시 휴면이 됐으면 [되돌리기]를 감춘다. */
const noticeUndoable = computed(() => {
  const n = restoreNotice.value;
  if (!n?.undoFrom) return false;
  const row = rows.value.find((r) => r.id === n.id);
  return !!row && !row.dormant_from;
});

async function focusNotice(): Promise<void> {
  await nextTick();
  noticeEl.value?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true });
}

function closeNotice(): void {
  const n = restoreNotice.value;
  restoreNotice.value = null;
  if (n) void keepFocusNear(n.id);
}

async function restore(row: AdminMemberRow): Promise<void> {
  const prevFrom = row.dormant_from;
  busyId.value = row.id;
  const res = await callRpc(
    'set_member_dormant',
    { p_member_id: row.id, p_from: null },
    '복귀 처리 실패',
    (m) => showActionError(`${row.name} · ${m}`)
  );
  busyId.value = null;

  // 실패하면 잠겼던 [복귀]가 풀리는 사이 빠진 초점을 그 줄로 돌린다(성공은 안내 줄이 받는다).
  if (!res) {
    void keepFocusNear(row.id);
    return;
  }
  if (!res.ok) {
    showActionError(`${row.name} · 복귀 처리 실패 · ${describeReason(res.reason, UNKNOWN_REASON)}`);
    void keepFocusNear(row.id);
    return;
  }

  // 완료 알림은 안내 줄 하나로 한다(초점 받는 버튼이 문장을 설명으로 읽음). 토스트까지 띄우면 같은 말을 두 번 읽는다.
  restoreNotice.value = {
    id: row.id,
    name: row.name,
    text: prevFrom
      ? `${row.name} 회원 현역 복귀 완료 · 되돌리면 ${formatYearMonth(prevFrom)}부터 다시 휴면`
      : `${row.name} 회원 현역 복귀 완료`,
    undoFrom: prevFrom,
  };
  await load();
  await focusNotice();
}

async function undoRestore(): Promise<void> {
  const n = restoreNotice.value;
  if (!n?.undoFrom || busyId.value !== null) return;
  const from = n.undoFrom;
  busyId.value = n.id;
  const res = await callRpc(
    'set_member_dormant',
    { p_member_id: n.id, p_from: from },
    '되돌리기 실패',
    (m) => showActionError(`${n.name} · ${m}`, ['현역 상태 유지'])
  );
  busyId.value = null;

  if (!res) return;
  if (!res.ok) {
    showActionError(`${n.name} · 되돌리기 실패 · ${describeReason(res.reason, UNKNOWN_REASON)}`, ['현역 상태 유지']);
    return;
  }
  restoreNotice.value = {
    id: n.id,
    name: n.name,
    text: `${n.name} · ${formatYearMonth(from)}부터 휴면 상태로 되돌림`,
    undoFrom: null,
  };
  await load();
  await focusNotice();
}

// ── PIN 초기화 ───────────────────────────────────────────────────────────────
// 새 임시 PIN 을 만들고 그 회원의 로그인을 전부 끊는다. 되돌릴 수 없으므로
// 확인을 한 번 받는다. 본인은 계정 창에서 바꾸므로 버튼을 잠근다.
const resetOpen = ref(false);
const resetRow = ref<AdminMemberRow | null>(null);
const resetSaving = ref(false);
const resetError = ref<string | null>(null);

function isSelf(row: AdminMemberRow): boolean {
  return String(row.id) === currentMember.value?.id;
}

// ── 버튼 막힘 규칙 (5-3) ─────────────────────────────────────────────────────
// 서버가 어차피 거절하는 조작은 미리 잠근다. 눌러 보고 나서야 안 된다는 걸
// 알게 하지 않는다. 최종 판정은 여전히 서버(self_demote·self·last_admin)다.
const SELF_LOCKED = '본인 계정 변경 불가';
// 잠긴 버튼은 native disabled 대신 aria-disabled 로 둔다. 초점을 받아 aria-describedby 사유가
// 낭독된다(⋯ 메뉴·상세 창과 같은 규칙). 처리 중(busy) 잠금만 native disabled.
const LOCKED_CLASS = 'opacity-50 cursor-not-allowed';
// 넓은 화면(sm 이상) 줄 조치 버튼은 도구 막대와 같은 28px(xs)이다. 태블릿처럼 손가락으로
// 누르는 기기(pointer: coarse)에서는 44px로 키운다. 마우스 화면 배치는 그대로다.
const ROW_ACTION_CLASS = 'sm:pointer-coarse:h-11 sm:pointer-coarse:px-3';
function rowActionClass(locked: boolean): string {
  return locked ? `${ROW_ACTION_CLASS} ${LOCKED_CLASS}` : ROW_ACTION_CLASS;
}

/** 등급 버튼을 막는 이유. 막히지 않으면 null. */
function roleBlock(row: AdminMemberRow): string | null {
  if (isSelf(row)) return SELF_LOCKED;
  if (row.role === 'admin' && adminCount.value <= 1) return REASONS.last_admin;
  return null;
}

/**
 * 넓은 화면에서 버튼 아래에 보이는 막힘 이유. title 은 마우스를 올려야만 보여
 * 버튼이 왜 흐린지 알 수 없었다. 좁은 화면은 메뉴 hint 가 같은 일을 한다.
 */
function blockNote(row: AdminMemberRow): string | null {
  if (isSelf(row)) return '본인 계정 · PIN은 계정 창에서 변경';
  return showRoleButton(row) ? roleBlock(row) : null;
}

/** 휴면 회원을 관리자로 올리는 버튼은 보이지 않는다 — 쉬는 회원이 관리할 일은 없다. */
function showRoleButton(row: AdminMemberRow): boolean {
  return row.role === 'admin' || !row.dormant_from;
}

function openReset(row: AdminMemberRow): void {
  resetRow.value = row;
  resetError.value = null;
  resetOpen.value = true;
}

async function submitReset(): Promise<void> {
  const row = resetRow.value;
  if (!row || resetSaving.value) return;

  resetError.value = null;
  resetSaving.value = true;
  const res = await callRpc('reset_member_pin', { p_member_id: row.id }, 'PIN 초기화 실패', (m) => {
    resetError.value = m;
  });
  resetSaving.value = false;

  if (!res) return;
  if (!res.ok) {
    resetError.value = describeReason(res.reason, `PIN 초기화 실패 · ${UNKNOWN_REASON}`);
    return;
  }

  resetOpen.value = false;
  showTempPin(row.name, res.temp_pin, 'reset');
}

// ── 삭제 ─────────────────────────────────────────────────────────────────────
// 기록이 하나라도 있으면 서버가 거절한다. members 를 참조하는 FK 가 전부
// cascade 라, 막지 않으면 삭제 한 번에 그 회원의 점수·핸디가 함께 사라진다.
// 화면에서도 미리 막아 두지만 최종 판정은 서버다.
const deleteOpen = ref(false);
const deleteRow = ref<AdminMemberRow | null>(null);
const deleteSaving = ref(false);
const deleteError = ref<string | null>(null);

function deletable(row: AdminMemberRow): boolean {
  return (
    row.result_count === 0 &&
    row.hosted_count === 0 &&
    String(row.id) !== currentMember.value?.id
  );
}

function openDelete(row: AdminMemberRow): void {
  deleteRow.value = row;
  deleteError.value = null;
  deleteOpen.value = true;
}

async function submitDelete(): Promise<void> {
  const row = deleteRow.value;
  if (!row || deleteSaving.value) return;

  deleteError.value = null;
  deleteSaving.value = true;
  const res = await callRpc(
    'delete_member',
    { p_member_id: row.id },
    '회원 삭제 실패',
    (m) => { deleteError.value = m; }
  );
  deleteSaving.value = false;

  if (!res) return;
  if (!res.ok) {
    deleteError.value =
      res.reason === 'has_records'
        ? `모임 기록 ${res.result_count ?? 0}건 있음 · 삭제 불가 (휴면 처리 사용)`
        : describeReason(res.reason, `회원 삭제 실패 · ${UNKNOWN_REASON}`);
    return;
  }

  deleteOpen.value = false;
  toast({ title: `${row.name} 회원 삭제 완료` });
  await load();
  await keepFocusNear(row.id);
}

// ── 표기 ─────────────────────────────────────────────────────────────────────
const ROLE_OPTIONS = [
  { value: 'member', label: '회원' },
  { value: 'admin', label: '관리자' },
] as const;

function statusLabel(row: AdminMemberRow): string {
  return row.dormant_from ? `휴면 ${formatYearMonth(row.dormant_from)}~` : '현역';
}

/** 등급 버튼·메뉴 공통 이름. 넓은 화면 버튼과 좁은 화면 메뉴가 같은 말을 쓴다. */
function roleActionLabel(row: AdminMemberRow): string {
  return row.role === 'admin' ? '관리자 해제' : '관리자 지정';
}

// ── 좁은 화면의 관리 메뉴 ────────────────────────────────────────────────────
// 넓은 화면의 버튼 넷과 같은 동작·같은 막힘 조건이다. 막힌 이유는 title 대신
// hint 로 보인다 — 손가락으로는 title 이 뜨지 않는다.
function menuItems(row: AdminMemberRow): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [];
  if (showRoleButton(row)) {
    items.push({
      label: roleActionLabel(row),
      onSelect: () => toggleRole(row),
      disabled: roleBlock(row) !== null,
      hint: roleBlock(row) ?? undefined,
    });
  }
  items.push(
    row.dormant_from
      ? { label: '현역으로 복귀', onSelect: () => void restore(row), disabled: isSelf(row), hint: SELF_LOCKED }
      : { label: '휴면 처리', onSelect: () => openDormant(row), disabled: isSelf(row), hint: SELF_LOCKED },
    {
      label: 'PIN 초기화',
      onSelect: () => openReset(row),
      disabled: isSelf(row),
      hint: '본인 PIN은 계정 창에서 변경',
    },
  );
  // 지울 수 없는 회원에게는 삭제를 아예 내놓지 않는다. 이유는 표 아래 안내문에 있다.
  if (deletable(row)) {
    items.push({ label: '삭제', onSelect: () => openDelete(row), destructive: true });
  }
  return items;
}

// ── 줄 상세 ──────────────────────────────────────────────────────────────────
// 좁은 화면에서는 가입·참석·마지막 로그인 열이 숨는다. 이름을 누르면 통째로 본다.
// 7열·줄 버튼 4개가 태블릿 폭(640~1023px)에서 화면을 넘는다. 표는 main 기준 sticky 를 위해 스스로 스크롤하지 않으므로
// lg 미만은 네 열 + '⋯' 배치(compact)를 쓴다. 숨는 열(hidden lg:table-cell)과 같은 분기점.
const compact = useCompactTable('lg');
const detailRow = ref<AdminMemberRow | null>(null);
const detailOpen = ref(false);

function openDetail(row: AdminMemberRow): void {
  detailRow.value = row;
  detailOpen.value = true;
}

/**
 * 상세 창의 조작 버튼. ⋯ 메뉴와 같은 항목(menuItems)·같은 막힘 사유를 쓴다.
 * 상세 창을 먼저 닫고(초점은 이름 버튼으로 복귀) 다음 틱에 실행한다 — 확인 창이 상세 창 위에
 * 겹치지 않고, 확인 창을 닫으면 초점이 그 줄로 돌아온다.
 */
async function runDetailAction(item: DropdownMenuItem): Promise<void> {
  if (item.disabled || (detailRow.value && busyId.value === detailRow.value.id)) return;
  detailOpen.value = false;
  await nextTick();
  item.onSelect();
}

watch(compact, (isCompact) => {
  if (!isCompact) detailOpen.value = false;
});
</script>

<template>
  <div class="w-full bg-background">
    <div class="container mx-auto px-4 py-2 max-w-5xl space-y-3">
      <div class="flex items-center gap-2 pt-1">
        <h1 class="text-lg font-bold text-foreground mr-auto">
          회원 관리 <span class="hidden sm:inline text-muted-foreground font-medium text-sm">· 관리자 전용</span>
        </h1>
        <Button variant="default" size="xs" class="shrink-0 gap-1" @click="openAdd()">
          <UserPlus class="w-3.5 h-3.5" aria-hidden="true" />
          회원 추가
        </Button>
        <Button
          variant="outline"
          size="xs"
                    class="shrink-0 gap-1 aria-disabled:opacity-50 aria-disabled:cursor-not-allowed"
          :aria-disabled="loading || undefined"
          :aria-label="loading ? '불러오는 중 · 회원 목록' : '새로고침 · 회원 목록'"
          @click="!loading && load()"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="loading ? 'animate-spin' : ''" aria-hidden="true" />
          <!-- 움직임 줄이기 설정이면 회전이 멈춰 진행 단서가 없어진다. 그때는
               좁은 화면에서도 글자로 "불러오는 중" 을 보인다. -->
          <span :class="loading ? 'hidden sm:inline motion-reduce:inline' : 'hidden sm:inline'">
            {{ loading ? '불러오는 중' : '새로고침' }}
          </span>
        </Button>
      </div>

      <!-- 휴면 해제 직후의 [되돌리기]. 닫을 때까지 남는다(시간 제한 없음).
           알림은 초점 이동 하나로 한다. 초점을 받는 버튼이 aria-describedby 로 안내 문장을 읽으므로
           live 영역(role=status)을 두지 않는다. 둘 다 두면 안내 문장 + 버튼 이름이 두 번 읽힌다. -->
      <!-- sticky: 긴 명단 아래쪽에서 복귀를 눌러도 안내 줄이 보이는 자리에 붙어, 초점을 옮겨도 스크롤이 튀지 않는다. -->
      <div ref="noticeBarEl" class="sticky top-0 z-40 flex flex-col gap-2">
        <!-- 조치 실패(임시 PIN 수신·복귀·되돌리기). 복구 지시라 닫을 때까지 남긴다. 늘 있는 알림 틀. -->
        <div role="alert" aria-atomic="true" class="empty:sr-only">
          <Alert v-if="actionError" variant="destructive" role="none" class="bg-card">
            <AlertCircle class="h-4 w-4" aria-hidden="true" />
            <AlertDescription class="flex items-start gap-3">
              <div class="mr-auto min-w-0 space-y-1">
                <p>{{ actionError.text }}</p>
                <ul v-if="actionError.next?.length" class="list-disc pl-5 text-foreground">
                  <li v-for="line in actionError.next" :key="line">{{ line }}</li>
                </ul>
              </div>
              <Button variant="ghost" size="icon" class="-my-2 shrink-0" aria-label="실패 안내 닫기" @click="closeActionError()">
                <X class="h-4 w-4" aria-hidden="true" />
              </Button>
            </AlertDescription>
          </Alert>
        </div>
        <div
          v-if="restoreNotice"
          ref="noticeEl"
          class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-border bg-card px-3 py-2 text-sm"
        >
          <p id="restore-notice-text" class="mr-auto min-w-0">{{ restoreNotice.text }}</p>
          <div class="flex items-center gap-2">
            <Button
              v-if="noticeUndoable"
              variant="outline"
              size="sm"
              aria-describedby="restore-notice-text"
              :disabled="busyId === restoreNotice.id"
              @click="undoRestore()"
            >{{ busyId === restoreNotice.id ? '되돌리는 중…' : '되돌리기' }}</Button>
            <Button variant="ghost" size="icon" aria-label="안내 닫기" aria-describedby="restore-notice-text" @click="closeNotice()">
              <X class="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      <!-- 재조회 실패. 첫 로드 실패만 AsyncState 오류 화면이고, 표가 있으면 표를 남기고 여기 알린다. -->
      <!-- 늘 있는 알림 영역 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다. 비어 있으면 sr-only 로 자리 차지 없음. -->
      <div role="alert" aria-atomic="true" class="empty:sr-only">
        <Alert v-if="refreshError && rows.length > 0" variant="destructive" role="none">
          <AlertCircle class="h-4 w-4" aria-hidden="true" />
          <AlertDescription class="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p class="mr-auto min-w-0">{{ refreshError }} · 아래 표는 직전 목록</p>
            <Button variant="outline" size="sm" class="gap-1.5 text-foreground" @click="retryRefresh()">
              <RefreshCw class="w-4 h-4" :class="loading ? 'animate-spin' : ''" aria-hidden="true" />
              {{ loading ? '불러오는 중' : '다시 시도' }}
            </Button>
          </AlertDescription>
        </Alert>
      </div>

      <!-- 넓은 화면(lg 이상): 카드가 표의 최소 폭을 따라간다(w-min, 남으면 min-w-full).
           lg 미만(compact, 태블릿 포함): 이름·등급·상태·"⋯" 네 열만 남아 화면 폭 안에 든다. (3-3) -->
      <Card :class="compact ? 'w-full' : 'w-min min-w-full'">
        <CardContent class="px-2 sm:px-6">
          <AsyncState
            :loading="showSkeleton"
            :error="error"
            :empty="rows.length === 0"
            label="회원 목록"
            :skeleton-rows="8"
            empty-title="회원 없음"
            empty-hint="회원 추가로 첫 회원 등록"
            container-class="py-6"
            @retry="load()"
          >
            <!-- 세로 스크롤 상자는 main 하나다(index.css 규약). 표는 스스로
                 스크롤하지 않고, 열 제목 sticky 는 main 을 기준으로 걸린다.
                 좁은 화면도 네 열뿐이라 옆으로 밀 일이 없다. -->
            <div class="pt-4" :aria-busy="loading || undefined">
              <div class="px-2 sm:px-0 pb-3">
                <Label for="member-search" class="sr-only">이름 검색</Label>
                <Input
                  id="member-search"
                  v-model="query"
                  type="search"
                  class="w-full sm:w-56"
                  placeholder="이름 검색"
                  autocomplete="off"
                />
              </div>
              <p class="sr-only" role="status">{{ searchAnnounce }}</p>
              <p v-if="query && visibleRows.length === 0" class="px-4 py-6 text-center text-sm text-muted-foreground">
                "{{ query }}" 이름의 회원 없음 · 검색어 확인
              </p>
              <Table
                v-show="!query || visibleRows.length > 0"
                :scroll="false"
                class="text-sm [&_thead_th]:bg-muted [&_thead_th]:text-foreground [&_thead_th]:top-[var(--notice-h,0px)]"
                :style="{ '--notice-h': `${noticeBarHeight}px` }"
                caption="회원 명단과 등급"
              >
                <TableHeader>
                  <TableRow>
                    <TableHead class="font-bold text-foreground whitespace-nowrap">이름</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap">등급</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap">상태</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden lg:table-cell">가입</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden lg:table-cell">참석 횟수</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden lg:table-cell">마지막 로그인</TableHead>
                    <TableHead class="font-bold text-right whitespace-nowrap">관리</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="row in visibleRows" :key="row.id" class="group hover:bg-muted/50 transition-colors">
                    <!-- 가로 스크롤이 없는 표라(좁은 화면도 네 열) 이름 열을 옆으로 고정하지 않는다. -->
                    <TableCell
                      row-header
                      class="font-medium whitespace-nowrap"
                    >
                      <!-- 375px 에서 이름·등급·상태·관리 네 칸이 한 화면에 들어가야 한다.
                           긴 이름(6자 이상)은 6em 에서 말줄임으로 자르고, 전체 이름은
                           title·읽는 이름(상세 보기 버튼)·상세 창에 남는다. sm 이상은 자르지 않는다. -->
                      <RowDetailButton
                        :label="row.name"
                        :enabled="compact"
                        compact-below="lg"
                        @click="openDetail(row)"
                      ><span class="block max-w-[6em] truncate sm:max-w-none" :title="row.name">{{ row.name }}</span></RowDetailButton>
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap">
                      <Badge :variant="row.role === 'admin' ? 'default' : 'secondary'" class="px-2 text-sm">
                        {{ row.role === 'admin' ? '관리자' : '회원' }}
                      </Badge>
                    </TableCell>
                    <!-- 휴면 줄은 "휴면"과 "연월~" 사이에서만 접힌다 (좁은 폭 넘침 방지) -->
                    <TableCell class="text-center">
                      <span v-if="row.dormant_from" class="text-muted-foreground">
                        <span class="whitespace-nowrap">휴면</span>
                        {{ ' ' }}<span class="whitespace-nowrap">{{ formatYearMonth(row.dormant_from) }}~</span>
                      </span>
                      <span v-else class="whitespace-nowrap">{{ statusLabel(row) }}</span>
                    </TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap hidden lg:table-cell">
                      {{ row.enrollment_year ?? DASH }}
                    </TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap hidden lg:table-cell">
                      {{ row.attended_count }}
                    </TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap hidden lg:table-cell text-muted-foreground">
                      {{ formatLastLogin(row.last_login_at) }}
                    </TableCell>
                    <TableCell class="text-right whitespace-nowrap">
                      <!-- 조치 뒤 초점 복귀(keepFocusNear)가 이 줄의 관리 버튼을 찾는 표지. 배치에는 영향 없음(contents). -->
                      <div :id="`member-actions-${row.id}`" class="contents">
                      <!-- 좁은 화면에서는 버튼 넷을 "⋯" 하나로 접는다. 늘어놓으면
                           이 열 하나가 화면 폭의 절반을 넘는다. (3-3) -->
                      <DropdownMenu
                        v-if="compact"
                        :label="`${row.name} 관리`"
                        size="cell"
                        :disabled="busyId === row.id"
                        :items="menuItems(row)"
                      />
                      <div v-else class="inline-flex items-center gap-1 sm:pointer-coarse:gap-2">
                        <Button
                          v-if="showRoleButton(row)"
                          variant="outline"
                          size="xs"
                          :disabled="busyId === row.id"
                          :aria-disabled="roleBlock(row) !== null ? 'true' : undefined"
                          :class="rowActionClass(roleBlock(row) !== null)"
                          :aria-describedby="blockNote(row) ? `block-note-${row.id}` : undefined"
                          :title="roleBlock(row) ?? (row.role === 'admin' ? '회원 등급으로 변경' : '관리자 권한 부여')"
                          @click="roleBlock(row) === null && toggleRole(row)"
                        >
                          {{ roleActionLabel(row) }}
                        </Button>
                        <Button
                          v-if="row.dormant_from"
                          variant="outline"
                          size="xs"
                          :disabled="busyId === row.id"
                          :aria-disabled="isSelf(row) ? 'true' : undefined"
                          :class="rowActionClass(isSelf(row))"
                          :aria-describedby="blockNote(row) ? `block-note-${row.id}` : undefined"
                          :title="isSelf(row) ? SELF_LOCKED : '현역으로 되돌리기'"
                          @click="!isSelf(row) && restore(row)"
                        >복귀</Button>
                        <Button
                          v-else
                          variant="outline"
                          size="xs"
                          :disabled="busyId === row.id"
                          :aria-disabled="isSelf(row) ? 'true' : undefined"
                          :class="rowActionClass(isSelf(row))"
                          :aria-describedby="blockNote(row) ? `block-note-${row.id}` : undefined"
                          :title="isSelf(row) ? SELF_LOCKED : '이 달부터 집계에서 제외'"
                          @click="!isSelf(row) && openDormant(row)"
                        >휴면</Button>
                        <Button
                          variant="outline"
                          size="xs"
                          :disabled="busyId === row.id"
                          :aria-disabled="isSelf(row) ? 'true' : undefined"
                          :class="rowActionClass(isSelf(row))"
                          :aria-describedby="blockNote(row) ? `block-note-${row.id}` : undefined"
                          :title="isSelf(row) ? '본인 PIN은 계정 창에서 변경' : '임시 PIN을 새로 발급'"
                          @click="!isSelf(row) && openReset(row)"
                        >PIN 초기화</Button>
                        <!-- 지울 수 없는 회원에게는 버튼을 아예 두지 않는다 (5-3).
                             이유는 표 아래 안내문에 있다. -->
                        <!-- 삭제는 되돌릴 수 없어 옆 버튼(PIN 초기화)과 간격을 벌린다. 오탭 방지. -->
                        <!-- 채운 빨강 대신 글자·테두리만 빨강. 줄마다 꽉 찬 빨간 버튼이 반복되면 훑을 때 시선이
                             삭제로 먼저 간다. 되돌릴 수 없는 최종 확인은 삭제 창의 빨간 버튼이 맡는다. -->
                        <Button
                          v-if="deletable(row)"
                          variant="outline"
                          size="xs"
                          :class="`${ROW_ACTION_CLASS} ml-2 sm:pointer-coarse:ml-4 border-destructive/60 text-destructive hover:bg-destructive/10 hover:text-destructive`"
                          :disabled="busyId === row.id"
                          title="회원 삭제"
                          @click="openDelete(row)"
                        >삭제</Button>
                      </div>
                      <p v-if="!compact && blockNote(row)" :id="`block-note-${row.id}`" class="mt-1 text-[13px] text-muted-foreground">
                        {{ blockNote(row) }}
                      </p>
                      </div>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>

              <!-- 인원 요약과 규칙 안내를 두 줄로 나눈다. 한 문단이면 숫자를 훑기 어렵다. -->
              <div class="text-sm text-muted-foreground mt-2 px-4 space-y-0.5">
                <p><template v-if="query">검색 {{ visibleRows.length }}명 / </template>{{ rows.length }}명 · 관리자 {{ adminCount }}명</p>
                <p>기록이 있는 회원은 삭제 불가 · 명단에서 빼려면 휴면 사용</p>
              </div>
            </div>
          </AsyncState>
        </CardContent>
      </Card>

      <!-- 회원 추가. form 이라 Enter·모바일 "이동" 키로 제출된다. -->
      <Dialog
        v-model:open="addOpen"
        label="회원 추가"
        content-class="sm:max-w-sm"
        :close-on-outside="false"
        :busy="addSaving"
      >
        <form class="space-y-3" novalidate @submit.prevent="submitAdd()">
          <DialogTitle class="mb-0">회원 추가</DialogTitle>
          <div class="space-y-1">
            <Label for="add-name">이름</Label>
            <Input
              id="add-name"
              v-model="addName"
              :maxlength="50"
              placeholder="회원 이름"
              autocomplete="off"
              :ariaInvalid="addTried && !!addNameError"
              :ariaDescribedby="addTried && addNameError ? 'add-name-error' : undefined"
            />
            <p v-if="addTried && addNameError" id="add-name-error" class="text-sm text-destructive">{{ addNameError }}</p>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div class="space-y-1">
              <Label for="add-std-hc">{{ addStdLabel }}</Label>
              <Input
                id="add-std-hc"
                v-model="addStdHc"
                inputmode="numeric"
                placeholder="예: 24"
                autocomplete="off"
                :ariaInvalid="addTried && !!addStdHcError"
                ariaDescribedby="add-std-hc-hint"
              />
              <p
                id="add-std-hc-hint"
                :class="addTried && addStdHcError ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'"
              >{{ addTried && addStdHcError ? addStdHcError : `${STD_HC_MIN}~${STD_HC_MAX} 정수` }}</p>
            </div>
            <div class="space-y-1">
              <Label for="add-year">가입연도</Label>
              <Input
                id="add-year"
                v-model="addYear"
                inputmode="numeric"
                :maxlength="4"
                autocomplete="off"
                :ariaInvalid="addTried && !!addYearError"
                ariaDescribedby="add-year-hint"
              />
              <p
                id="add-year-hint"
                :class="addTried && addYearError ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'"
              >{{ addTried && addYearError ? addYearError : '네 자리 · 비우면 올해' }}</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div class="space-y-1">
              <Label for="add-month">시작월</Label>
              <Input
                id="add-month"
                v-model="addMonth"
                type="month"
                placeholder="YYYY-MM"
                :ariaInvalid="addTried && !!addMonthError"
                ariaDescribedby="add-month-hint"
              />
              <p
                id="add-month-hint"
                :class="addTried && addMonthError ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'"
              >{{ addTried && addMonthError ? addMonthError : '이 달부터 월간 표에 표시' }}</p>
            </div>
            <div class="space-y-1">
              <Label for="add-role">등급</Label>
              <Select id="add-role" v-model="addRole" :options="[...ROLE_OPTIONS]" :placeholder="''" />
            </div>
          </div>

          <!-- 핵심(임시 PIN 1회 표시)만 제출 버튼 가까이 한 줄로. 시작월 뜻은 시작월 칸 힌트로 옮겼다. -->
          <p class="text-sm">
            <span class="font-medium">임시 PIN은 추가 직후 한 번만 표시</span>
            <span class="text-muted-foreground"> · 본인에게 전달, 첫 로그인에서 새 PIN 설정</span>
          </p>

          <!-- 늘 있는 알림 영역 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다. 비어 있으면 sr-only 로 자리 차지 없음. -->
          <div role="alert" aria-atomic="true" class="empty:sr-only">
            <Alert v-if="addError" variant="destructive" role="none">
              <AlertCircle class="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{{ addError }}</AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" :disabled="addSaving" @click="addOpen = false">취소</Button>
            <Button type="submit" :disabled="addSaving">
              {{ addSaving ? '추가 중…' : '추가' }}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <!-- 등급 변경 확인. 입력칸 없는 확인창은 첫 초점을 [취소]에(닫기 × 대신) · 등급·초기화·삭제 공통 -->
      <Dialog v-model:open="roleOpen" label="등급 변경" content-class="sm:max-w-sm" :close-on-outside="false" :busy="roleSaving" initial-focus="cancel">
        <div class="space-y-3">
          <DialogTitle class="mb-0">등급 변경</DialogTitle>
          <p class="text-sm">
            <span class="font-medium">{{ roleRow?.name }}</span> 회원을
            <span class="font-medium">{{ roleNext === 'admin' ? '관리자' : '회원' }}</span>{{ roleNext === 'admin' ? '로' : '으로' }} 변경
          </p>
          <p class="text-sm text-muted-foreground">
            {{ roleNext === 'admin' ? '관리자는 기록 입력과 회원 관리 권한 보유' : '관리 권한 즉시 회수' }}
          </p>
          <!-- 늘 있는 알림 영역 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다. 비어 있으면 sr-only 로 자리 차지 없음. -->
          <div role="alert" aria-atomic="true" class="empty:sr-only">
            <Alert v-if="roleError" variant="destructive" role="none">
              <AlertCircle class="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{{ roleError }}</AlertDescription>
            </Alert>
          </div>
          <DialogFooter>
            <Button variant="outline" :disabled="roleSaving" @click="roleOpen = false">취소</Button>
            <!-- 해제는 권한 축소라 삭제·PIN 초기화와 같은 destructive 색, 버튼 이름도 동작명으로 -->
            <Button
              :variant="roleNext === 'member' ? 'destructive' : 'default'"
              :disabled="roleSaving"
              @click="submitRole()"
            >
              {{ roleSaving ? '변경 중…' : roleNext === 'member' ? '관리자 해제' : '관리자 지정' }}
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      <!-- 휴면 처리. form 이라 Enter 로 제출된다. -->
      <Dialog
        v-model:open="dormantOpen"
        label="휴면 처리"
        content-class="sm:max-w-sm"
        :close-on-outside="false"
        :busy="dormantSaving"
      >
        <form class="space-y-3" novalidate @submit.prevent="submitDormant()">
          <DialogTitle class="mb-0">휴면 처리</DialogTitle>
          <p class="text-sm">
            <span class="font-medium">{{ dormantRow?.name }}</span> 회원을 아래 달부터
            집계·랭킹·로그인 목록에서 제외 · 지난 기록은 그대로 유지
          </p>
          <div class="space-y-1">
            <Label for="dormant-month">휴면 시작월</Label>
            <Input
              id="dormant-month"
              v-model="dormantMonth"
              type="month"
              placeholder="YYYY-MM"
              :ariaInvalid="dormantTried && !!dormantMonthError"
              :ariaDescribedby="dormantPastMonth ? 'dormant-month-hint dormant-month-past' : 'dormant-month-hint'"
            />
            <p
              id="dormant-month-hint"
              :class="dormantTried && dormantMonthError ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'"
            >{{ dormantTried && dormantMonthError ? dormantMonthError : '이 달 모임부터 제외 · 복귀 처리로 언제든 해제' }}</p>
            <p v-if="dormantPastMonth" id="dormant-month-past" class="text-sm text-warning-text">
              지난 달 선택 · 이미 치른 {{ dormantMonth.trim() }} 이후 모임의 집계·랭킹에서도 빠짐
            </p>
          </div>
          <!-- 늘 있는 알림 영역 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다. 비어 있으면 sr-only 로 자리 차지 없음. -->
          <div role="alert" aria-atomic="true" class="empty:sr-only">
            <Alert v-if="dormantError" variant="destructive" role="none">
              <AlertCircle class="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{{ dormantError }}</AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" :disabled="dormantSaving" @click="dormantOpen = false">취소</Button>
            <Button type="submit" :disabled="dormantSaving">
              {{ dormantSaving ? '저장 중…' : '휴면 처리' }}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <!-- PIN 초기화 -->
      <Dialog v-model:open="resetOpen" label="PIN 초기화" content-class="sm:max-w-sm" :close-on-outside="false" :busy="resetSaving" initial-focus="cancel">
        <div class="space-y-3">
          <DialogTitle class="mb-0">PIN 초기화</DialogTitle>
          <p class="text-sm">
            <span class="font-medium">{{ resetRow?.name }}</span> 회원의 PIN 초기화 ·
            기존 로그인 모두 해제
          </p>
          <p class="text-sm text-muted-foreground">
            새 임시 PIN은 한 번만 표시 · 본인에게 전달하면 첫 로그인에서 새 PIN 설정
          </p>
          <!-- 늘 있는 알림 영역 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다. 비어 있으면 sr-only 로 자리 차지 없음. -->
          <div role="alert" aria-atomic="true" class="empty:sr-only">
            <Alert v-if="resetError" variant="destructive" role="none">
              <AlertCircle class="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{{ resetError }}</AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button variant="outline" :disabled="resetSaving" @click="resetOpen = false">취소</Button>
            <Button variant="destructive" :disabled="resetSaving" @click="submitReset()">
              {{ resetSaving ? '초기화 중…' : '초기화' }}
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      <!-- 삭제. 다른 확인 창과 같이 바깥을 눌러도 닫히지 않는다 (취소·Esc·닫기로만). -->
      <Dialog v-model:open="deleteOpen" label="회원 삭제" content-class="sm:max-w-sm" :close-on-outside="false" :busy="deleteSaving" initial-focus="cancel">
        <div class="space-y-3">
          <DialogTitle class="mb-0 text-destructive">회원 삭제</DialogTitle>
          <p class="text-sm">
            <span class="font-medium">{{ deleteRow?.name }}</span> 회원 명단에서 완전히 삭제
            · 로그인 정보·접속 기록 함께 삭제 · 되돌리기 불가
          </p>
          <!-- 늘 있는 알림 영역 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다. 비어 있으면 sr-only 로 자리 차지 없음. -->
          <div role="alert" aria-atomic="true" class="empty:sr-only">
            <Alert v-if="deleteError" variant="destructive" role="none">
              <AlertCircle class="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{{ deleteError }}</AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button variant="outline" :disabled="deleteSaving" @click="deleteOpen = false">취소</Button>
            <Button variant="destructive" :disabled="deleteSaving" @click="submitDelete()">
              {{ deleteSaving ? '삭제 중…' : '삭제' }}
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      <!-- 임시 PIN (회원 추가 · PIN 초기화 공통) -->
      <Dialog v-model:open="tempPinOpen" label="임시 PIN" content-class="sm:max-w-sm" :dismissible="false">
        <div v-if="tempPin" class="space-y-4 text-center">
          <DialogTitle class="mb-0 pr-0">{{ tempPin.name }} 회원 임시 PIN</DialogTitle>
          <p class="font-mono text-5xl font-bold tracking-[0.3em] select-all" aria-live="polite">
            {{ tempPin.pin }}
          </p>
          <div class="flex justify-center gap-2">
            <Button variant="outline" class="gap-1.5" @click="copyTempPin()">
              <Copy class="w-4 h-4" aria-hidden="true" />
              {{ tempPinCopied ? '복사 완료' : '복사' }}
            </Button>
            <!-- 실제 전달 경로(카카오톡 등)로 바로 보낸다. 공유 창이 없는 브라우저는 복사만. -->
            <Button v-if="canShare" variant="outline" class="gap-1.5" @click="shareTempPin()">
              <Share2 class="w-4 h-4" aria-hidden="true" />
              공유
            </Button>
          </div>
          <!-- 낭독 영역은 늘 DOM 에 둔다(나중에 생긴 alert 는 읽히지 않는 낭독기가 있다). 빈 동안은 높이·간격 없음. -->
          <p role="alert" class="text-sm font-medium text-destructive empty:my-0">{{ tempPinError }}</p>
          <p class="text-sm text-destructive font-medium">
            이 창을 닫으면 다시 볼 수 없음
          </p>
          <p class="text-sm text-muted-foreground">
            본인에게 전달하면 첫 로그인에서 새 PIN 설정
          </p>
          <!-- 복사·공유 전에 닫으면 PIN 을 다시 볼 길이 없다. 버튼 이름으로 그 사실을 한 번 더 알린다. -->
          <Button class="w-full" :variant="tempPinCopied ? 'default' : 'outline'" @click="tempPinOpen = false">
            {{ tempPinCopied ? '확인' : '복사 안 하고 닫기' }}
          </Button>
        </div>
      </Dialog>

      <RowDetailDialog
        v-model:open="detailOpen"
        :title="detailRow ? detailRow.name : ''"
        :subtitle="detailRow ? (detailRow.role === 'admin' ? '관리자' : '회원') : ''"
      >
        <template v-if="detailRow">
          <DetailItem label="상태">{{ statusLabel(detailRow) }}</DetailItem>
          <DetailItem label="가입연도">
            <span class="font-mono">{{ detailRow.enrollment_year ?? DASH }}</span>
          </DetailItem>
          <DetailItem label="참석 횟수">
            <span class="font-mono">{{ detailRow.attended_count }}회</span>
          </DetailItem>
          <DetailItem label="기록(불참 포함)">
            <span class="font-mono">{{ detailRow.result_count }}건</span>
          </DetailItem>
          <DetailItem label="Host 횟수">
            <span class="font-mono">{{ detailRow.hosted_count }}회</span>
          </DetailItem>
          <DetailItem label="마지막 로그인">
            <span class="font-mono">{{ formatLastLogin(detailRow.last_login_at, { full: true }) }}</span>
          </DetailItem>
        </template>
        <!-- 좁은 화면 상세 창의 조작. ⋯ 메뉴와 같은 항목·같은 막힘 사유. 막힌 항목도 초점을 받아 사유를 읽는다. -->
        <template v-if="detailRow" #actions>
          <div role="group" :aria-label="`${detailRow.name} 관리`" :aria-busy="busyId === detailRow.id || undefined" class="flex flex-col gap-2">
            <p v-if="busyId === detailRow.id" class="text-[13px] text-muted-foreground">처리 중… · 끝나면 다시 선택 가능</p>
            <div v-for="(item, i) in menuItems(detailRow)" :key="item.label">
              <Button
                class="w-full"
                :variant="item.destructive ? 'destructive' : 'outline'"
                :class="item.disabled || busyId === detailRow.id ? LOCKED_CLASS : ''"
                :aria-disabled="item.disabled || busyId === detailRow.id ? 'true' : undefined"
                :aria-describedby="item.disabled && item.hint ? `detail-action-hint-${i}` : undefined"
                @click="runDetailAction(item)"
              >{{ item.label }}</Button>
              <p v-if="item.disabled && item.hint" :id="`detail-action-hint-${i}`" class="mt-1 text-[13px] text-muted-foreground">
                {{ item.hint }}
              </p>
            </div>
          </div>
        </template>
      </RowDetailDialog>
    </div>
  </div>
</template>
