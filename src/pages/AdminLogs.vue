<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch, type Component } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { AlertCircle, Lock, RefreshCw } from 'lucide-vue-next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/composables/useAuth';
import { useCompactTable } from '@/composables/useCompactTable';
import { MEMBERS } from '@/data';
import { ROUTE_PATHS } from '@/lib';
import { describeError } from '@/lib/errors';
import { DASH } from '@/lib/format';
import Alert from '@/components/ui/Alert.vue';
import AlertDescription from '@/components/ui/AlertDescription.vue';
import AsyncState from '@/components/ui/AsyncState.vue';
import Button from '@/components/ui/Button.vue';
import Card from '@/components/ui/Card.vue';
import CardContent from '@/components/ui/CardContent.vue';
import Badge from '@/components/ui/Badge.vue';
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

/**
 * 접속 기록 (관리자 전용).
 *
 * 원본은 app.member_auth_events 이고, 이 화면은 public.auth_sessions RPC 로만
 * 읽는다 — 그 함수가 첫 줄에서 관리자 여부를 따진다. 로그인과 그 세션의
 * 종료(로그아웃·자동 로그아웃·로그인 만료)는 서버가 session_hash 로 짝지어 한 줄로 준다. 아래 라우팅 가드는
 * 편의일 뿐 권한 경계가 아니다 (관리자가 아니면 RPC 가 거절한다).
 */

const router = useRouter();
const route = useRoute();
const { isLoggedIn, isAdmin } = useAuth();

if (!isLoggedIn.value) router.replace(ROUTE_PATHS.HOME);
else if (!isAdmin.value) router.replace(ROUTE_PATHS.MONTHLY);

interface AuthEventRow {
  id: number;
  member_id: number;
  member_name: string;
  /** 'session' = 로그인~종료 한 줄. 그 외는 PIN 실패·잠금·PIN 초기화 한 건. */
  kind: string;
  /** 세션 로그인 시각. 로그인 기록이 보관 기간 밖이면 null. */
  started_at: string | null;
  /** 세션 종료 시각. 아직 접속 중이면 null. */
  ended_at: string | null;
  end_event: string | null;
  /** 정렬 기준 시각: 로그인 시각, 없으면 종료 시각, 세션이 아니면 발생 시각. */
  occurred_at: string;
  /** 세션은 로그인 때 기기. */
  user_agent: string | null;
  /** 세션이 끝난 줄에만 있다. 그 세션이 열려 있던 시간(초). */
  duration_seconds: number | null;
  /** 본인이 아닌 사람이 일으킨 기록(pin_reset)의 행위자. 그때 기기는 행위자의 것이다. */
  actor_name?: string | null;
}

// 화면 문구와 색을 한 곳에 모은다. 서버가 새 값을 보내와도 뱃지가 비어
// 보이지 않도록 아래에서 기본값을 준다.
// 자동 로그아웃(유휴)과 로그인 만료(세션 기한)는 둘 다 시스템이 끝낸 접속이라 outline 으로
// 묶되, 만료에는 muted 바탕을 한 단계 얹어 훑어볼 때도 모양으로 갈린다(글자가 주 구분).
// PIN 실패와 잠금은 둘 다 위험 사건이지만 무게가 다르다. 잠금은 회원이 로그인하지 못하는
// 상태라 먼저 찾아야 하므로 채운 destructive + 자물쇠 아이콘, PIN 실패는 외곽선 + 위험 글자로
// 한 단계 낮춘다. 색이 아니라 채움·아이콘·글자로 갈린다.
const EVENT_META = {
  open:         { label: '접속 중',      variant: 'default'     },
  logout:       { label: '로그아웃',     variant: 'secondary'   },
  idle_timeout: { label: '자동 로그아웃', variant: 'outline'     },
  expired:      { label: '로그인 만료',  variant: 'outline', class: 'bg-muted' },
  login_failed: { label: 'PIN 실패',     variant: 'outline', class: 'border-destructive text-destructive-strong' },
  locked:       { label: '잠금',         variant: 'destructive', icon: Lock },
  pin_reset:    { label: 'PIN 초기화',   variant: 'secondary'   },
} as const;

type EventKey = keyof typeof EVENT_META;

interface EventMeta {
  label: string;
  variant: 'default' | 'secondary' | 'outline' | 'destructive';
  class?: string;
  /** 글자 앞 아이콘(장식). 같은 색 사건 중 무거운 쪽을 모양으로 먼저 보이게 한다. */
  icon?: Component;
}

function eventMeta(event: string): EventMeta {
  return (EVENT_META[event as EventKey] as EventMeta | undefined) ?? { label: event, variant: 'outline' };
}

/** 줄의 구분: 세션은 종료 방식(없으면 접속 중), 그 외는 이벤트 자체. */
function rowMeta(row: AuthEventRow) {
  if (row.kind !== 'session') return eventMeta(row.kind);
  return eventMeta(row.end_event ?? 'open');
}

// ── 필터 ─────────────────────────────────────────────────────────────────────
const PERIODS = [
  { value: '1',  label: '오늘' },
  { value: '7',  label: '최근 7일' },
  { value: '30', label: '최근 30일' },
  { value: '',   label: '전체 기간' },
] as const;

// 필터는 주소(?member=&period=&kind=)에 남긴다. 새로고침·뒤로가기·링크 공유 뒤에도
// 맞춰 둔 조건이 그대로다. 주소에 없는 값·모르는 값은 기본값으로 읽는다.
function queryValue(key: string, allowed: readonly string[] | null, fallback: string): string {
  const v = route.query[key];
  if (typeof v !== 'string') return fallback;
  if (allowed && !allowed.includes(v)) return fallback;
  if (!allowed && !/^\d+$/.test(v)) return fallback;
  return v;
}

const EVENT_FILTER_KEYS = ['session', 'login_failed', 'locked', 'pin_reset'] as const;

const memberFilter = ref(queryValue('member', null, ''));
// '전체 기간'(빈 값)은 주소에서 'all' 로 적는다 — 빈 값은 '없음(기본 7일)'과 구분되지 않는다.
const periodFilter = ref(route.query.period === 'all' ? '' : queryValue('period', ['1', '7', '30'], '7'));
const eventFilter = ref(queryValue('kind', EVENT_FILTER_KEYS, ''));

const memberOptions = computed(() => [
  { value: '', label: '전체 회원' },
  ...[...MEMBERS]
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    .map((m) => ({ value: m.id, label: m.name })),
]);

// 접속(로그인~종료)은 한 줄이라 구분 필터도 하나로 묶는다. 종료 방식(접속 중·로그아웃·
// 자동 로그아웃·로그인 만료)은 표의 구분 배지가 알린다 — 필터 이름에 넷을 다 적으면
// 375px 선택 상자가 잘리고 다른 항목과 길이가 어긋난다.
const eventOptions = [
  { value: '', label: '전체 구분' },
  { value: 'session', label: '접속 (로그인~종료)' },
  ...(['login_failed', 'locked', 'pin_reset'] as const).map((k) => ({ value: k, label: EVENT_META[k].label })),
];

const filtersAtDefault = computed(
  () => memberFilter.value === '' && periodFilter.value === '7' && eventFilter.value === ''
);

function resetFilters(): void {
  memberFilter.value = '';
  periodFilter.value = '7';
  eventFilter.value = '';
}

/** 기간 필터의 시작 시각. '오늘' 은 24시간 전이 아니라 오늘 0시부터다. */
function periodStart(): string | null {
  const days = Number(periodFilter.value);
  if (!days) return null;
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (days - 1));
  return from.toISOString();
}

// ── 조회 ─────────────────────────────────────────────────────────────────────
const rows = ref<AuthEventRow[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
/**
 * 표가 이미 있을 때 다시 읽다 실패한 사유. 첫 로드 실패(error)와 나눈다. 필터를 바꾸다
 * 한 번 실패했다고 표를 오류 화면으로 갈아엎지 않고, 이전 조건 결과를 남긴 채 그 사실을 알린다.
 */
const refreshError = ref<string | null>(null);
const ROW_LIMIT = 300;

/**
 * 골격(스켈레톤)은 보여 줄 줄이 없을 때만 쓴다. 필터를 바꿔 다시 읽는 동안은 기존 표를
 * 흐리게 남겨 두고(aria-busy) 건수 줄에 "불러오는 중"을 붙인다 — 필터를 연달아 고를 때
 * 표 높이가 튀거나 낭독 위치가 사라지지 않게.
 */
const showSkeleton = computed(() => loading.value && rows.value.length === 0);

// 요청 순번. 필터를 연속 바꿀 때 늦게 온 이전 응답이 최신 화면을 덮지 못하게 한다.
let loadSeq = 0;

async function load(): Promise<void> {
  // 비관리자는 곧 redirect 되므로 RPC 를 부르지 않는다.
  if (!isAdmin.value) return;
  const seq = ++loadSeq;
  loading.value = true;
  error.value = null;

  const { data, error: rpcError } = await supabase.rpc('auth_sessions', {
    p_member_id: memberFilter.value ? Number(memberFilter.value) : null,
    p_from: periodStart(),
    p_to: null,
    p_kind: eventFilter.value || null,
    p_limit: ROW_LIMIT,
  });
  if (seq !== loadSeq) return;

  if (rpcError) {
    // 권한 없음(42501)도 그대로 보여준다. 빈 표로 두면 기록이 없는 것과
    // 구분되지 않는다.
    const message = describeError(rpcError, '접속 기록 불러오기 실패', { audience: 'admin' });
    if (rows.value.length > 0) {
      // 재조회 실패: 기존 표 유지 + 표 위 안내. 표가 새 필터가 아닌 이전 조건 결과임을 밝힌다.
      refreshError.value = message;
    } else {
      error.value = message;
    }
  } else {
    rows.value = (data ?? []) as AuthEventRow[];
    refreshError.value = null;
  }
  loading.value = false;
}

watch([memberFilter, periodFilter, eventFilter], ([member, period, kind]) => {
  // 기본값은 주소에서 뺀다. replace 라 필터를 바꿀 때마다 뒤로가기 기록이 쌓이지 않는다.
  const query: Record<string, string> = {};
  if (member) query.member = member;
  if (period !== '7') query.period = period === '' ? 'all' : period;
  if (kind) query.kind = kind;
  void router.replace({ query });
  void load();
});
onMounted(() => void load());

/**
 * 필터 결과 건수 낭독(WCAG 4.1.3). 회원 관리 검색과 같이 늘 DOM 에 있는 sr-only status 에
 * 글자만 바꾼다. 불러오는 중에는 비워 두어 "불러오는 중"과 건수가 겹쳐 읽히지 않게 하고,
 * 조건 이름을 앞에 붙여 건수가 같아도 필터를 바꾸면 새 문장으로 읽힌다.
 */
const resultAnnounce = computed(() => {
  if (loading.value || error.value) return '';
  // 재조회 실패 뒤에는 표가 이전 조건 결과다. 새 필터 이름에 직전 건수를 붙여 읽지 않고 실패를 알린다.
  if (refreshError.value && rows.value.length > 0) return `${refreshError.value} · 표는 이전 조건 결과`;
  const member = memberOptions.value.find((o) => String(o.value) === memberFilter.value)?.label ?? '전체 회원';
  const period = PERIODS.find((o) => o.value === periodFilter.value)?.label ?? '';
  const kind = eventOptions.find((o) => o.value === eventFilter.value)?.label ?? '';
  const head = [member, period, kind].filter(Boolean).join(' · ');
  const count = rows.value.length === 0 ? '기록 없음' : `${rows.value.length}건`;
  const limit = rows.value.length >= ROW_LIMIT ? ` · 최근 ${ROW_LIMIT}건까지만 표시` : '';
  return `${head} · ${count}${limit}`;
});

/** 재조회 실패 안내의 [다시 시도]. 성공하면 안내 줄이 사라지므로 초점을 첫 필터로 옮긴다. */
async function retryRefresh(): Promise<void> {
  await load();
  await nextTick();
  const active = document.activeElement;
  if (!active || active === document.body || !active.isConnected) {
    document.getElementById('log-filter-member')?.focus();
  }
}

// ── 표기 ─────────────────────────────────────────────────────────────────────
function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 표에 넣는 짧은 형태. 같은 해가 대부분이라 연도는 상세 창에서만 보여준다. */
function formatWhen(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 로그아웃 시각. 로그인과 같은 날이면 시:분만. */
function formatEnd(row: AuthEventRow): string {
  if (!row.ended_at) return DASH;
  if (!row.started_at) return formatWhen(row.ended_at);
  const s = new Date(row.started_at);
  const e = new Date(row.ended_at);
  return s.toDateString() === e.toDateString()
    ? `${pad(e.getHours())}:${pad(e.getMinutes())}`
    : formatWhen(row.ended_at);
}

/** 로그인 칸: 세션은 로그인 시각(기록 없으면 -), 그 외는 발생 시각. */
function formatStart(row: AuthEventRow): string {
  if (row.kind === 'session') return row.started_at ? formatWhen(row.started_at) : DASH;
  return formatWhen(row.occurred_at);
}

function formatWhenFull(iso: string | null): string {
  if (!iso) return DASH;
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 세션이 열려 있던 시간. 아직 접속 중이거나 로그인 기록이 없으면 없다. */
function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return DASH;
  if (seconds < 60) return `${seconds}초`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}분`;
  return `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`;
}

/**
 * user-agent 원문 대신 기기 한 줄. 원문은 상세 창에서 그대로 볼 수 있다.
 * 판정 순서가 중요하다 — Edge 는 자기 문자열에 Chrome 을, Chrome 은 Safari 를
 * 함께 달고 다닌다.
 */
function formatDevice(ua: string | null): string {
  if (!ua) return DASH;
  const os =
    /iPhone/.test(ua)     ? '아이폰'
    : /iPad/.test(ua)     ? '아이패드'
    : /Android/.test(ua)  ? '안드로이드'
    // iPadOS 13 이후 Safari 는 UA 에 'Macintosh' 를 보내 맥과 구분되지 않는다(상세 창 기기 원문으로 확인).
    : /Macintosh|Mac OS/.test(ua) ? '맥·아이패드'
    : /Windows/.test(ua)  ? '윈도우'
    : '기타';
  const browser =
    /Edg\//.test(ua)            ? 'Edge'
    : /CriOS|Chrome/.test(ua)   ? 'Chrome'
    : /FxiOS|Firefox/.test(ua)  ? 'Firefox'
    : /Safari/.test(ua)         ? 'Safari'
    : '';
  return browser ? `${os} · ${browser}` : os;
}

// ── 줄 상세 ──────────────────────────────────────────────────────────────────
// 좁은 화면에서는 로그아웃·접속 시간·기기 열이 숨는다. 회원 이름을 누르면 그 줄을 통째로 본다.
// 넓은 화면도 상세를 연다 — 표의 기기 칸은 요약('맥 · Chrome')뿐이라 의심 접속을 조사할 때
// 필요한 기기 원문(user-agent 전체)과 연도 포함 시각(초 단위)은 상세 창에만 있다.
const compact = useCompactTable('sm');
const detailRow = ref<AuthEventRow | null>(null);
const detailOpen = ref(false);

function openDetail(row: AuthEventRow): void {
  detailRow.value = row;
  detailOpen.value = true;
}
</script>

<template>
  <div class="w-full bg-background">
    <div class="container mx-auto px-4 py-2 max-w-5xl space-y-3">
      <div class="flex items-center gap-2 pt-1">
        <h1 class="text-lg font-bold text-foreground mr-auto">
          접속 기록 <span class="hidden sm:inline text-muted-foreground font-medium text-sm">· 관리자 전용</span>
        </h1>
        <Button
          variant="outline"
          size="xs"
                    class="shrink-0 gap-1 aria-disabled:opacity-50 aria-disabled:cursor-not-allowed"
          :aria-disabled="loading || undefined"
          :aria-label="loading ? '불러오는 중 · 접속 기록' : '새로고침 · 접속 기록'"
          @click="!loading && load()"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="loading ? 'animate-spin' : ''" aria-hidden="true" />
          <!-- 움직임 줄이기 설정이면 회전이 멈춘다. 그때는 좁은 화면에서도 글자로 보인다. -->
          <span :class="loading ? 'hidden sm:inline motion-reduce:inline' : 'hidden sm:inline'">
            {{ loading ? '불러오는 중' : '새로고침' }}
          </span>
        </Button>
      </div>

      <!-- 필터. 좁은 화면에서는 두 줄로 접힌다. 값을 바꾼 뒤에도 어느 조건인지 보이게 칸 위에
           13px 라벨을 둔다(WCAG 3.3.2). 접근 이름(aria-label)은 보이는 라벨 글자로 시작한다(2.5.3). -->
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2" id="log-filters">
        <div class="space-y-1">
          <label for="log-filter-member" class="block text-[13px] text-muted-foreground">회원</label>
          <Select
            id="log-filter-member"
            v-model="memberFilter"
            :options="memberOptions"
            :placeholder="''"
            size="xs"
            aria-label="회원으로 거르기"
          />
        </div>
        <div class="space-y-1">
          <label for="log-filter-period" class="block text-[13px] text-muted-foreground">기간</label>
          <Select
            id="log-filter-period"
            v-model="periodFilter"
            :options="[...PERIODS]"
            :placeholder="''"
            size="xs"
            aria-label="기간으로 거르기"
          />
        </div>
        <div class="space-y-1 col-span-2 sm:col-span-1">
          <label for="log-filter-kind" class="block text-[13px] text-muted-foreground">구분</label>
          <Select
            id="log-filter-kind"
            v-model="eventFilter"
            :options="eventOptions"
            :placeholder="''"
            size="xs"
            aria-label="구분으로 거르기"
          />
        </div>
      </div>

      <!-- 재조회 실패. 첫 로드 실패만 AsyncState 오류 화면이고, 표가 있으면 표를 남기고 여기 알린다.
           필터를 바꾸다 실패하면 표는 새 조건이 아니라 이전 조건 결과라 그 사실을 적는다. -->
      <!-- 늘 있는 알림 영역 : 오류가 생기는 순간 바로 읽히도록 틀을 먼저 둔다. 비어 있으면 sr-only 로 자리 차지 없음. -->
      <div role="alert" aria-atomic="true" class="empty:sr-only">
        <Alert v-if="refreshError && rows.length > 0" variant="destructive" role="none">
          <AlertCircle class="h-4 w-4" aria-hidden="true" />
          <AlertDescription class="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p class="mr-auto min-w-0">{{ refreshError }} · 아래 표는 이전 조건 결과</p>
            <Button variant="outline" size="sm" class="gap-1.5 text-foreground" @click="retryRefresh()">
              <RefreshCw class="w-4 h-4" :class="loading ? 'animate-spin' : ''" aria-hidden="true" />
              {{ loading ? '불러오는 중' : '다시 시도' }}
            </Button>
          </AlertDescription>
        </Alert>
      </div>

      <!-- 필터 결과 건수 낭독. AsyncState 의 빈·오류 화면에서도 남도록 카드 밖에 늘 둔다. -->
      <p class="sr-only" role="status" id="log-result-status">{{ resultAnnounce }}</p>

      <Card class="w-min min-w-full">
        <CardContent class="px-2 sm:px-6">
          <AsyncState
            :loading="showSkeleton"
            :error="error"
            :empty="rows.length === 0"
            label="접속 기록"
            :skeleton-rows="8"
            empty-title="해당 조건의 기록 없음"
            :empty-hint="filtersAtDefault ? '기간 확대로 이전 기록 확인' : '기간 확대 또는 필터 해제'"
            container-class="py-6"
            @retry="load()"
          >
            <!-- 필터 셋을 하나씩 되돌리지 않게 한 번에 기본 조건(전체 회원·최근 7일·전체 구분)으로. -->
            <template #empty-action>
              <Button
                v-if="!filtersAtDefault"
                variant="outline"
                size="sm"
                class="mt-2"
                @click="resetFilters()"
              >필터 초기화</Button>
            </template>
            <div
              class="pt-4 transition-opacity motion-reduce:transition-none"
              :class="loading ? 'opacity-60' : ''"
              :aria-busy="loading || undefined"
            >
              <Table
                :scroll="false"
                class="text-sm [&_thead_th]:bg-muted [&_thead_th]:text-foreground"
                caption="회원별 접속(로그인~로그아웃) 이력 · 시각은 접속 줄이면 로그인 시각, 그 외는 발생 시각"
              >
                <TableHeader>
                  <TableRow>
                    <!-- 접속 줄은 로그인 시각, PIN 실패·잠금·초기화 줄은 일어난 시각이라 '시각' 으로 묶는다. -->
                    <TableHead class="font-bold text-foreground whitespace-nowrap">
                      시각
                      <span class="block text-[13px] font-normal text-muted-foreground">접속은 로그인</span>
                    </TableHead>
                    <TableHead class="font-bold text-foreground whitespace-nowrap">회원</TableHead>
                    <TableHead class="font-bold text-foreground whitespace-nowrap hidden sm:table-cell">로그아웃</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap">구분</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden sm:table-cell">접속 시간</TableHead>
                    <TableHead class="font-bold text-center whitespace-nowrap hidden sm:table-cell">기기</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="row in rows" :key="`${row.kind}-${row.id}`" class="hover:bg-muted/50 transition-colors">
                    <TableCell class="font-mono whitespace-nowrap">{{ formatStart(row) }}</TableCell>
                    <!-- 상세는 회원 관리와 같이 줄의 머리(회원 이름)에서 연다. -->
                    <TableCell row-header class="font-medium whitespace-nowrap">
                      <RowDetailButton
                        :label="`${row.member_name} ${formatStart(row) === DASH ? '시작 시각 없음' : formatStart(row)}`"
                        @click="openDetail(row)"
                      >{{ row.member_name }}</RowDetailButton>
                    </TableCell>
                    <TableCell class="font-mono whitespace-nowrap hidden sm:table-cell">{{ formatEnd(row) }}</TableCell>
                    <TableCell class="text-center whitespace-nowrap">
                      <Badge :variant="rowMeta(row).variant" class="gap-1 px-2 text-sm" :class="rowMeta(row).class"><component :is="rowMeta(row).icon" v-if="rowMeta(row).icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{{ rowMeta(row).label }}</Badge>
                    </TableCell>
                    <TableCell class="text-center font-mono whitespace-nowrap hidden sm:table-cell">
                      {{ formatDuration(row.duration_seconds) }}
                    </TableCell>
                    <TableCell class="text-center whitespace-nowrap hidden sm:table-cell text-muted-foreground">
                      <template v-if="row.actor_name">{{ row.actor_name }} 처리 · </template>{{ formatDevice(row.user_agent) }}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>

              <p class="text-sm text-muted-foreground mt-2 px-4">
                <template v-if="loading">불러오는 중 · </template>{{ rows.length }}건
                <template v-if="rows.length >= ROW_LIMIT">
                  (최근 {{ ROW_LIMIT }}건까지만 표시 · 기간 축소 필요)
                </template>
                · 기록 180일 보관 · 이름을 누르면 {{ compact ? '로그아웃·기기 상세' : '기기 원문 등 상세' }}
              </p>
            </div>
          </AsyncState>
        </CardContent>
      </Card>

      <RowDetailDialog
        v-model:open="detailOpen"
        :title="detailRow ? detailRow.member_name : ''"
        :subtitle="detailRow ? rowMeta(detailRow).label : ''"
      >
        <template v-if="detailRow">
          <template v-if="detailRow.kind === 'session'">
            <DetailItem label="로그인">
              <span class="font-mono">{{ formatWhenFull(detailRow.started_at) }}</span>
            </DetailItem>
            <DetailItem label="로그아웃">
              <span class="font-mono">{{ formatWhenFull(detailRow.ended_at) }}</span>
            </DetailItem>
          </template>
          <DetailItem v-else label="시각">
            <span class="font-mono">{{ formatWhenFull(detailRow.occurred_at) }}</span>
          </DetailItem>
          <DetailItem label="구분">
            <Badge :variant="rowMeta(detailRow).variant" class="gap-1 px-2 text-sm" :class="rowMeta(detailRow).class"><component :is="rowMeta(detailRow).icon" v-if="rowMeta(detailRow).icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{{ rowMeta(detailRow).label }}</Badge>
          </DetailItem>
          <DetailItem v-if="detailRow.kind === 'session'" label="접속 시간">
            <span class="font-mono">{{ formatDuration(detailRow.duration_seconds) }}</span>
          </DetailItem>
          <DetailItem v-if="detailRow.actor_name" label="처리한 관리자">{{ detailRow.actor_name }}</DetailItem>
          <DetailItem :label="detailRow.actor_name ? '처리 기기' : '기기'">{{ formatDevice(detailRow.user_agent) }}</DetailItem>
          <DetailItem label="기기 원문">
            <span class="text-[13px] text-muted-foreground wrap-break-word">{{ detailRow.user_agent ?? DASH }}</span>
          </DetailItem>
        </template>
      </RowDetailDialog>
    </div>
  </div>
</template>
