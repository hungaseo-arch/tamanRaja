import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { useToast } from '@/composables/useToast';
import { openDialogStack } from '@/components/ui/dialogStack';

// 모바일(375px) 가독성 규칙을 소스 문자열로 지킨다. 실제 렌더 폭은 실기기에서 확인한다.
const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const layout = read('components/Layout.vue');
const ranking = read('pages/YearlyRanking.vue');
const profile = read('pages/MyProfile.vue');
const logs = read('pages/AdminLogs.vue');
const members = read('pages/AdminMembers.vue');
const app = read('App.vue');

describe('모바일 14px 기준', () => {
  it('표 글자가 모바일에서 12px 로 내려가지 않는다', () => {
    for (const src of [ranking, profile, logs]) {
      expect(src).not.toContain('text-xs sm:text-sm');
    }
  });

  it('하단 탭 라벨은 text-sm 이다', () => {
    const tabBar = layout.slice(layout.indexOf('<!-- 하단 탭 바 (lg 미만)'));
    expect(tabBar).toContain('text-center text-sm');
    expect(tabBar).not.toContain('text-center text-xs');
  });

  it('탭 전용 라벨은 14px 한 줄(칸당 약 71px, 한글 5~6자) 안에 든다', () => {
    // tabLabel 이 없으면 label 이 그대로 탭에 쓰인다. 하단 탭에 들어가는 항목만 본다.
    const labels = [...layout.matchAll(/label: '([^']+)'/g)].map((m) => m[1]);
    expect(labels.length).toBeGreaterThan(0);
    for (const l of labels) expect(l.length).toBeLessThanOrEqual(6);
  });
});

describe('헤더 로그인·계정 버튼', () => {
  it('좁은 폭에서 글자를 숨기지 않는다', () => {
    expect(layout).not.toContain('hidden sm:inline">로그인');
    expect(layout).not.toContain('hidden sm:inline font-medium');
    expect(layout).toContain('truncate');
  });
});

describe('연간 랭킹', () => {
  it('상위 카드에 text-shadow 장식이 없다', () => {
    expect(ranking).not.toContain('text-shadow');
  });

  it('정렬 버튼은 모바일에서 44px', () => {
    // 정렬 버튼은 sortColumns 를 v-for 로 그린다. 버튼 정의 한 곳이 모든 열에 쓰인다.
    const sortButton = ranking.slice(ranking.indexOf('v-for="col in sortColumns"'));
    expect(ranking).toContain('v-for="col in sortColumns"');
    expect(sortButton).toMatch(/<button[^>]*min-h-11 sm:min-h-0/);
  });
});

describe('나의 기록', () => {
  it('저장값 불일치 배지는 관리자에게만 보인다', () => {
    expect(profile).toContain('v-if="isAdmin && detailRow.next_hc_mismatch"');
  });
});

describe('스크롤 셸', () => {
  it('main 은 absolute 자손의 기준 상자다 (창 전체 스크롤·끌려 올라감 방지)', () => {
    const main = layout.match(/<main id="main-content"[^>]*>/)?.[0] ?? '';
    expect(main).toMatch(/class="[^"]*\brelative\b[^"]*\boverflow-y-auto\b/);
  });
});

describe('셸·관리 화면', () => {
  it('회원 관리 표는 좁은 폭에서도 스스로 세로 스크롤하지 않는다 (스크롤 상자는 main 하나)', () => {
    expect(members).not.toContain('max-h-[70dvh]');
    expect(members).toContain(':scroll="false"');
  });

  it('메뉴에 쓰이지 않는 주의색 분기·흰 글자 하드코딩이 없다', () => {
    expect(layout).not.toContain('item.accent');
    expect(layout).not.toContain('text-white');
  });

  it('로그인 상태가 끝나면 어느 화면에서든 홈으로 보내고, 보던 화면을 redirect 로 남긴다', () => {
    expect(app).toMatch(/watch\(isLoggedIn[\s\S]*router\.replace\(loginRoute\(route\.fullPath\)\)/);
  });

  it('로그인 상태의 로고는 월간 기록으로 바로 간다 (로그인 화면 경유 없음)', () => {
    expect(layout).toContain(':to="isLoggedIn ? ROUTE_PATHS.MONTHLY : ROUTE_PATHS.HOME"');
  });

  it('계정 버튼에 참석 응답 단서가 보이고, 낭독 이름에도 들어간다', () => {
    // 보이는 둘째 줄: 대상 달을 알면 '1월 참석', 모르면 '참석 응답'
    expect(layout).toContain("`${props.attendanceMonthLabel} 참석` : '참석 응답'");
    expect(layout).toMatch(/text-\[13px\][^>]*>\{\{ attendanceCue \}\}</);
    // 낭독 이름이 보이는 글자(이름 + 같은 단서)로 시작해야 한다 (WCAG 2.5.3)
    expect(layout).toMatch(/aria-label="`\$\{currentMember\.name\} \$\{attendanceCue\}/);
    // 미응답 상태까지 둘째 줄이 잘리지 않는 폭
    expect(layout).toContain('max-w-32 truncate text-[13px]');
  });

  it('더보기 활성 항목은 옅은 초록 바탕 위 진한 초록 글자(4.5:1)', () => {
    expect(layout).toContain("'bg-primary/10 font-bold text-primary-strong'");
  });

  it('관리 화면 문구에 em dash 가 없다', () => {
    const template = (src: string): string => src.slice(src.indexOf('<template>'));
    for (const src of [members, logs, layout]) expect(template(src)).not.toContain('—');
  });

  it('접속 기록 빈 결과에서 필터를 한 번에 초기화한다', () => {
    expect(logs).toContain('#empty-action');
    expect(logs).toContain('@click="resetFilters()"');
  });

  it('관리 표의 이름 칸은 행 제목이다', () => {
    expect(members).toContain('row-header');
    expect(logs).toContain('row-header');
  });
});

describe('re7 셸·관리 UI 보강', () => {
  const dropdown = read('components/ui/DropdownMenu.vue');
  const idle = read('composables/useIdleLogout.ts');
  const loginForm = read('components/LoginForm.vue');

  it('새로고침 버튼 접근 이름이 보이는 글자로 시작한다 (WCAG 2.5.3)', () => {
    expect(members).toContain(`:aria-label="loading ? '불러오는 중 · 회원 목록' : '새로고침 · 회원 목록'"`);
    expect(logs).toContain(`:aria-label="loading ? '불러오는 중 · 접속 기록' : '새로고침 · 접속 기록'"`);
  });

  it('표 행 ⋯ 메뉴는 모바일 44px(cell) 규격', () => {
    expect(dropdown).toContain(':size="props.size"');
    expect(members).toMatch(/<DropdownMenu[\s\S]*?size="cell"/);
  });

  it('막힌 메뉴 항목도 초점을 받고 사유가 낭독된다', () => {
    expect(dropdown).not.toContain(':not([disabled])');
    expect(dropdown).not.toMatch(/:disabled="item\.disabled"/);
    expect(dropdown).toContain(':aria-disabled=');
    expect(dropdown).toContain(':aria-describedby=');
  });

  it('관리자 해제 확인 버튼은 destructive, 동작명 표기', () => {
    expect(members).toContain(`:variant="roleNext === 'member' ? 'destructive' : 'default'"`);
    expect(members).toContain(`roleNext === 'member' ? '관리자 해제' : '관리자 지정'`);
  });

  it('회원 관리 RPC 실패 문구에 행동 문구를 주어로 넘기지 않는다', () => {
    expect(members).not.toContain("describeError(rpcError, '네트워크 상태 확인 후 다시 시도')");
    expect(members).toContain('describeFailure(rpcError, fallback, ADMIN)');
  });

  it('유휴 자동 로그아웃 전 예고와 [계속 사용] 버튼(사용자가 조작할 때까지 남음)', () => {
    const notice = read('components/ui/IdleWarningNotice.vue');
    expect(idle).toContain('IDLE_WARNING_MS');
    expect(notice).toMatch(/@click="continueIdleSession\(\)"[^<]*>\s*계속 사용\s*<\/button>/);
    // 정해진 시간에 사라지는 토스트가 아니다
    expect(idle).not.toContain('toast(');
  });

  it('로그인 유지 안내에 역할별 한도 병기', () => {
    expect(loginForm).toContain("`회원 ${idleTimeoutLabel('member')}·관리자 ${idleTimeoutLabel('admin')}`");
  });
});

describe('관리 화면 재조회 (re8 P2)', () => {
  it('회원 관리·접속 기록은 표가 있으면 골격으로 갈아엎지 않는다', () => {
    for (const src of [members, logs]) {
      expect(src).toContain('const showSkeleton = computed(() => loading.value && rows.value.length === 0);');
      expect(src).toContain(':loading="showSkeleton"');
      expect(src).not.toMatch(/<AsyncState\s+:loading="loading"/);
      expect(src).toContain(':aria-busy="loading || undefined"');
    }
  });

  it('휴면 해제 되돌리기는 토스트가 아니라 닫을 때까지 남는 안내 줄에 있다', () => {
    expect(members).not.toContain("label: '되돌리기'");
    expect(members).not.toContain('duration: prevFrom');
    expect(members).toContain('v-if="restoreNotice"');
    expect(members).toContain('@click="undoRestore()"');
    // 누른 버튼이 사라지므로 초점을 [되돌리기]로 옮긴다
    expect(members).toMatch(/await load\(\);\s+await focusNotice\(\);/);
  });

  it('조치로 버튼이 바뀌거나 줄이 사라져도 초점을 그 줄 근처로 돌린다', () => {
    expect(members).toContain(':id="`member-actions-${row.id}`"');
    expect((members.match(/await keepFocusNear\(row\.id\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('관리 화면 오류 안내는 관리자에게 "관리자에게 문의"로 끝나지 않는다', () => {
    expect(members).toContain("audience: 'admin'");
    expect(logs).toContain("audience: 'admin'");
  });

  it('임시 PIN 창은 복사·공유 전이면 닫기 버튼 이름으로 경고한다', () => {
    expect(members).toContain("tempPinCopied ? '확인' : '복사 안 하고 닫기'");
  });

  it('접속 기록 상세는 회원 이름(행 머리)에서 열고, 구분 필터는 짧은 한 이름(종료 방식은 배지)', () => {
    expect(logs).toMatch(/<TableCell row-header[^>]*>\s*<RowDetailButton/);
    expect(logs).toContain("{ value: 'session', label: '접속 (로그인~종료)' }");
    expect(logs).not.toContain('접속 중·로그아웃·자동 로그아웃·만료');
  });
});

describe('토스트 위치', () => {
  it('탭 바가 없는 로그인 화면에서는 탭 바 높이만큼 띄우지 않는다', () => {
    expect(app).toContain('<Toaster :tab-bar="route.path !== ROUTE_PATHS.HOME" />');
  });
});

describe('re9 셸·관리 UI 보강', () => {
  const toaster = read('components/ui/Toaster.vue');
  const dropdown = read('components/ui/DropdownMenu.vue');
  const detail = read('components/ui/RowDetailDialog.vue');
  const checkbox = read('components/ui/Checkbox.vue');
  const loginForm = read('components/LoginForm.vue');
  const idle = read('composables/useIdleLogout.ts');

  it('재조회 실패는 기존 표를 비우지 않고 표 위에 안내·다시 시도를 둔다 (P2-1)', () => {
    for (const src of [members, logs]) {
      const load = src.slice(src.indexOf('async function load()'), src.indexOf('onMounted(() => void load());'));
      expect(load).not.toContain('rows.value = [];');
      expect(load).toContain('refreshError.value = message;');
      expect(load).toContain('refreshError.value = null;');
      expect(src).toContain('<Alert v-if="refreshError && rows.length > 0" variant="destructive"');
      expect(src).toContain('@click="retryRefresh()"');
      // AsyncState 오류 화면은 첫 로드(error) 전용
      expect(src).toContain(':error="error"');
      expect(src).not.toContain(':error="refreshError"');
    }
    expect(members).toContain('아래 표는 직전 목록');
    expect(logs).toContain('아래 표는 이전 조건 결과');
  });

  it('토스트 안 버튼 초점 표시는 토스트 글자색이라 빨간 바탕에서도 보인다 (P2-2)', () => {
    expect(toaster).toContain('focus-visible:outline-current');
    expect((toaster.match(/:class="\[TOAST_BUTTON_FOCUS, TOAST_BUTTON_HOVER\]"/g) ?? []).length).toBe(2);
  });

  it('좁은 화면 회원 상세 창에 ⋯ 메뉴와 같은 조작을 둔다 (critique P2-1)', () => {
    expect(detail).toContain('<slot name="actions" />');
    expect(members).toContain('<template v-if="detailRow" #actions>');
    expect(members).toContain('v-for="(item, i) in menuItems(detailRow)"');
    expect(members).toContain('@click="runDetailAction(item)"');
    // 막힌 항목도 초점을 받고 사유를 읽는다(⋯ 메뉴와 같은 규칙)
    expect(members).toContain(':aria-describedby="item.disabled && item.hint ? `detail-action-hint-${i}` : undefined"');
    expect(members).toMatch(/detailOpen\.value = false;\s+await nextTick\(\);\s+item\.onSelect\(\);/);
  });

  it('⋯ 메뉴 Esc 는 창까지 번지지 않고, Tab 닫힘은 트리거로 초점을 되돌린다', () => {
    expect(dropdown).toContain("e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }");
    expect(dropdown).toContain("e.key === 'Tab') close(true);");
  });

  it('접속 기록 필터에 보이는 라벨이 있고 접근 이름이 그 글자로 시작한다 (WCAG 3.3.2·2.5.3)', () => {
    for (const [id, text, aria] of [
      ['log-filter-member', '회원', '회원으로 거르기'],
      ['log-filter-period', '기간', '기간으로 거르기'],
      ['log-filter-kind', '구분', '구분으로 거르기'],
    ] as const) {
      expect(logs).toContain(`<label for="${id}" class="block text-[13px] text-muted-foreground">${text}</label>`);
      expect(logs).toContain(`id="${id}"`);
      expect(aria.startsWith(text)).toBe(true);
      expect(logs).toContain(`aria-label="${aria}"`);
    }
  });

  it('접속 기록 시각 열 제목에 의미 보조 줄, 관리 화면 제목 부가어는 sm 이상만', () => {
    expect(logs).toContain('<span class="block text-[13px] font-normal text-muted-foreground">접속은 로그인</span>');
    for (const src of [members, logs]) {
      expect(src).toContain('<span class="hidden sm:inline text-muted-foreground font-medium text-sm">· 관리자 전용</span>');
    }
  });

  it('로그인 안내의 관리자 이름은 상수 한 곳에서 온다', () => {
    expect(loginForm).not.toMatch(/관리자\([^)]*·[^)]*\)에게/);
    expect(loginForm).toContain('{{ pinResetContactLabel() }}에게 초기화 요청');
  });

  it('자동 로그아웃 예고는 키 입력으로도 연장됨을 알린다', () => {
    expect(idle).toContain('계속 쓰려면 키 입력·화면 조작');
  });

  it('체크박스 체크 아이콘은 낭독에서 뺀다', () => {
    expect(checkbox).toContain('<Check v-if="checked" class="h-3.5 w-3.5" aria-hidden="true" />');
  });
});

describe('re10 셸·관리 UI 정리', () => {
  const button = read('components/ui/Button.vue');
  const dialog = read('components/ui/Dialog.vue');
  const select = read('components/ui/Select.vue');
  const css = read('index.css');

  it('헤더 safe-area 좌우 여백이 sm 이상에서도 max() 로 유지된다', () => {
    expect(layout).not.toContain('px-3 sm:px-4 pl-[max(');
    expect(layout).toContain('sm:pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1rem,env(safe-area-inset-right))]');
  });

  it('대화상자 닫기·선택 상자 화살표는 opacity 대신 muted-foreground 색(3:1 이상)', () => {
    expect(dialog).not.toMatch(/aria-label="닫기"[\s\S]{0,200}opacity-70/);
    expect(dialog).toContain('text-muted-foreground ring-offset-background transition-colors hover:text-foreground');
    expect(select).not.toMatch(/<ChevronDown[^>]*opacity-50/);
    expect(select).toMatch(/<ChevronDown[^>]*text-muted-foreground/);
  });

  it('기본·위험 버튼 hover 는 투명도가 아니라 더 어두운 토큰', () => {
    expect(button).not.toContain('hover:bg-primary/90');
    expect(button).not.toContain('hover:bg-destructive/90');
    expect(button).toContain('hover:bg-primary-strong');
    expect(button).toContain('hover:bg-destructive-strong');
    expect(css).toContain('--color-destructive-strong: var(--destructive-strong);');
  });

  it('복귀 안내가 떠 있으면 회원 표 열 제목이 안내 높이만큼 내려간다', () => {
    // 20차 : sticky 묶음 안에 조치 실패(alert) 상시 틀 · 21차 : 복귀 안내는 live 영역 없이 초점 이동만
    expect(members).toContain('<div ref="noticeBarEl" class="sticky top-0 z-40 flex flex-col gap-2">');
    expect(members).toContain('<p id="restore-notice-text" class="mr-auto min-w-0">');
    expect(members).toContain('[&_thead_th]:top-[var(--notice-h,0px)]');
    expect(members).toContain(":style=\"{ '--notice-h': `${noticeBarHeight}px` }\"");
  });

  it('넓은 화면 회원 관리 잠금 버튼은 aria-disabled + 사유 연결, native disabled 는 처리 중만', () => {
    expect(members).not.toContain(':disabled="busyId === row.id || isSelf(row)"');
    expect(members).not.toContain(':disabled="busyId === row.id || roleBlock(row) !== null"');
    expect((members.match(/:aria-disabled="isSelf\(row\) \? 'true' : undefined"/g) ?? []).length).toBe(3);
    expect(members).toContain(":aria-disabled=\"roleBlock(row) !== null ? 'true' : undefined\"");
    expect(members).toContain('@click="roleBlock(row) === null && toggleRole(row)"');
    for (const fn of ['restore(row)', 'openDormant(row)', 'openReset(row)']) {
      expect(members).toContain(`@click="!isSelf(row) && ${fn}"`);
    }
  });

  it('상세 창 동작 버튼은 처리 중에도 흐림·문구로 알린다', () => {
    expect(members).toContain(":class=\"item.disabled || busyId === detailRow.id ? LOCKED_CLASS : ''\"");
    expect(members).toContain('<p v-if="busyId === detailRow.id" class="text-[13px] text-muted-foreground">처리 중…');
  });

  it('모바일 관리자 탭은 넘친 항목이 관리 메뉴뿐이면 이름이 "관리"', () => {
    expect(layout).toContain("every((item) => ADMIN_PATHS.includes(item.path)) ? '관리' : '더보기'");
    expect(layout).toContain('{{ moreLabel }}');
    expect(layout).toContain(':label="`${moreLabel} 메뉴`"');
  });

  it('받침이 정해진 자리에 (으)로 를 쓰지 않는다', () => {
    expect(app).not.toContain('(으)로');
    expect(members).not.toContain('(으)로');
  });
});

describe('re11 셸·관리 UI 보강', () => {
  const loginForm = read('components/LoginForm.vue');

  it('하단 관리/더보기 탭은 하위 화면 사용 중 현재 화면 이름을 낭독한다 (보이는 이름 뒤)', () => {
    expect(layout).toContain('const moreActiveItem = computed(');
    expect(layout).toMatch(/\{\{ moreLabel \}\}\s*(<!--[\s\S]*?-->\s*)?<span v-if="moreActiveItem" class="sr-only">, 현재 화면 \{\{ moreActiveItem\.label \}\}<\/span>/);
  });

  it('머리글 로고 hover 는 투명도가 아니라 토큰 색', () => {
    expect(layout).not.toContain('hover:opacity-80');
    expect(layout).toContain('hover:text-primary-strong');
  });

  it('회원 관리 줄 조치 버튼은 터치 기기 sm 이상에서 44px, 삭제는 간격을 띄운다', () => {
    expect(members).toContain("const ROW_ACTION_CLASS = 'sm:pointer-coarse:h-11 sm:pointer-coarse:px-3';");
    expect((members.match(/:class="rowActionClass\(/g) ?? []).length).toBe(4);
    expect(members).toContain(':class="`${ROW_ACTION_CLASS} ml-2 sm:pointer-coarse:ml-4 ');
    expect(members).toContain('inline-flex items-center gap-1 sm:pointer-coarse:gap-2');
  });

  it('회원 표 아래 안내는 인원 요약과 규칙을 두 줄로 나눈다', () => {
    expect(members).toMatch(/관리자 \{\{ adminCount \}\}명<\/p>\s*<p>기록이 있는 회원은 삭제 불가/);
  });

  it('로그인 PIN 칸은 보기/숨기기 버튼이 있고 기본은 가림, autocomplete 유지', () => {
    expect(loginForm).toContain('const showPin = ref(false);');
    expect(loginForm).toContain(":type=\"showPin ? 'text' : 'password'\"");
    expect(loginForm).toContain('autocomplete="current-password"');
    expect(loginForm).toContain(":aria-label=\"showPin ? 'PIN 숨기기' : 'PIN 보기'\"");
    expect(loginForm).toContain("{{ showPin ? '숨기기' : '보기' }}");
    expect(loginForm).toContain(':aria-controls="ids.pin"');
    // reset 때 다시 가린다. PIN 값은 콘솔·저장소로 나가지 않는다.
    expect(loginForm).toMatch(/pin\.value = '';\s*showPin\.value = false;/);
    expect(loginForm).not.toMatch(/console\.\w+\([^)]*pin/i);
    expect(loginForm).not.toMatch(/(localStorage|sessionStorage)\.setItem\([^)]*pin/i);
  });

  it('회원 목록 상태 줄은 aria-label 로 안내 문구를 가리지 않는다', () => {
    expect(loginForm).not.toMatch(/role="status"\s*aria-label="회원 선택"/);
  });
});

describe('re12 셸·관리 UI 정리', () => {
  const toaster = read('components/ui/Toaster.vue');
  const button = read('components/ui/Button.vue');
  const dropdown = read('components/ui/DropdownMenu.vue');
  const idle = read('composables/useIdleLogout.ts');

  it('접속 기록 필터 결과 건수는 늘 DOM 에 있는 sr-only status 로 낭독한다(불러오는 중에는 비움)', () => {
    expect(logs).toContain('<p class="sr-only" role="status" id="log-result-status">{{ resultAnnounce }}</p>');
    expect(logs).toMatch(/const resultAnnounce = computed\(\(\) => \{\s*if \(loading\.value \|\| error\.value\) return '';/);
    // 빈·오류 화면에서도 남도록 AsyncState(카드) 밖에 둔다
    expect(logs.indexOf('id="log-result-status"')).toBeLessThan(logs.indexOf('<AsyncState'));
  });

  it('넓은 화면에서도 접속 기록 줄 상세(기기 원문)를 연다', () => {
    expect(logs).not.toMatch(/<RowDetailButton[^>]*:enabled="compact"/);
    expect(logs).not.toMatch(/watch\(compact/);
    expect(logs).toContain('<DetailItem label="기기 원문">');
  });

  it('로그인 만료 배지는 자동 로그아웃과 모양이 한 단계 다르다', () => {
    expect(logs).toContain("expired:      { label: '로그인 만료',  variant: 'outline', class: 'bg-muted' }");
    expect(logs).toContain(':class="rowMeta(row).class"');
  });

  it('오류 토스트는 polite 영역과 형제인 alert 영역에서 낭독한다', () => {
    expect(toaster).toContain("{ key: 'polite', role: 'status', live: 'polite', items: politeToasts.value }");
    expect(toaster).toContain("{ key: 'alert', role: 'alert', live: 'assertive', items: alertToasts.value }");
    expect(toaster).toContain('v-for="t in region.items"');
    // 토스트 하나하나에는 role 을 달지 않는다(영역 중첩 방지)
    expect(toaster).not.toMatch(/:id="`toast-\$\{t\.id\}`"[^>]*role=/);
  });

  it('Button sm 은 터치 태블릿에서 44px, secondary hover 는 토큰', () => {
    expect(button).toContain("sm: 'h-11 rounded-md px-3 sm:h-9 sm:pointer-coarse:h-11'");
    expect(button).not.toContain('hover:bg-secondary/80');
    expect(button).toContain("secondary: 'bg-secondary text-secondary-foreground hover:bg-accent'");
  });

  it('⋯ 메뉴 항목은 정밀 포인터에서만 44px 을 풀어 준다', () => {
    expect(dropdown).not.toMatch(/text-sm sm:min-h-0'/);
    expect(dropdown).toContain('sm:pointer-fine:min-h-0');
  });

  it('회원 추가 기준핸디는 가입연도 약식 표기, 삭제 창은 개조식', () => {
    expect(members).toContain('<Label for="add-std-hc">{{ addStdLabel }}</Label>');
    expect(members).toContain('`${m.slice(2, 4)}년 기준핸디`');
    expect(members).not.toContain('삭제되며');
    expect(members).toContain('· 로그인 정보·접속 기록 함께 삭제 · 되돌리기 불가');
  });

  it('자동 로그아웃 예고는 로그아웃 시각(HH:MM)을 적는다', () => {
    expect(idle).toContain('${formatLogoutAt(remainingMs)} 로그아웃');
    expect(idle).toContain('showWarning(remaining)');
  });

  it('참석 저장 완료 알림은 창이 닫힌 뒤에 띄운다', () => {
    const body = app.slice(app.indexOf('await loadData();'));
    expect(body.indexOf('loginModalOpen.value = false;')).toBeLessThan(body.indexOf("toast({ title: '저장 완료'"));
  });
});

describe('re13 셸·관리 UI 정리', () => {
  const idle = read('composables/useIdleLogout.ts');
  const warningState = read('composables/idleWarning.ts');
  const notice = read('components/ui/IdleWarningNotice.vue');
  const dialog = read('components/ui/Dialog.vue');
  const stack = read('components/ui/dialogStack.ts');
  const toaster = read('components/ui/Toaster.vue');
  const tabs = read('components/ui/TabsTrigger.vue');
  const input = read('components/ui/Input.vue');
  const dropdown = read('components/ui/DropdownMenu.vue');
  const errors = read('lib/errors.ts');
  const lib = read('lib/index.ts');

  it('자동 로그아웃 예고는 창(aria-modal)이 열려 있으면 맨 위 창 안에 그린다 (audit P2-1)', () => {
    // 한 상태를 두고, 창이 없으면 Toaster·있으면 맨 위 Dialog 한 곳만 그린다
    expect(idle).toContain('idleWarning.value = {');
    expect(stack).toContain('shallowReactive<symbol[]>([])');
    expect(dialog).toContain('const isTop = computed(() => isOpen.value && openStack[openStack.length - 1] === selfKey);');
    expect(dialog).toContain('<IdleWarningNotice :active="isTop"');
    expect(toaster).toContain('const idleHere = computed(() => openDialogStack.length === 0);');
    expect(toaster).toContain('<IdleWarningNotice :active="idleHere"');
    // 창 본문(bodyRef) 안, 슬롯 앞 → Tab 가두기 대상에 [계속 사용]이 들어간다
    const body = dialog.slice(dialog.indexOf('ref="bodyRef"'));
    expect(body.indexOf('<IdleWarningNotice')).toBeLessThan(body.indexOf('<slot />'));
  });

  it('예고 낭독 영역은 늘 DOM 에 있고 남은 초는 낭독하지 않는다', () => {
    expect(notice).toContain('<p class="sr-only" role="alert">');
    expect(notice).not.toMatch(/<p class="sr-only" role="alert" v-if/);
    expect(notice).toMatch(/<div aria-hidden="true">[\s\S]*?remainingLabel[\s\S]*?<\/div>/);
    expect(notice).toContain(':aria-describedby="messageId"');
  });

  it('예고는 일반 토스트와 모양이 다르다(주의색·시계·남은 시간), 시간 값은 그대로', () => {
    expect(notice).toContain('border-2 border-warning-border bg-warning-surface');
    expect(notice).toContain('<Clock');
    expect(notice).toContain('tabular-nums');
    expect(idle).toContain('export const IDLE_WARNING_MS = 2 * 60 * 1000;');
    // 예고 안 누름은 예고를 걷지 않고, [계속 사용]은 click 만 와도 연장한다
    expect(idle).toContain('!insideIdleWarning(e?.target ?? null)');
    expect(idle).toContain('setIdleContinueHandler(() => onActivity());');
    expect(warningState).toContain('continueHandler?.();');
  });

  it('토스트 버튼 hover 는 글자색 기준(빨간 토스트에서 탁해지지 않음)', () => {
    expect(toaster).not.toContain('hover:bg-foreground/10');
    expect(toaster).toContain("const TOAST_BUTTON_HOVER = 'hover:bg-current/10';");
  });

  it('탭 트리거는 터치 태블릿(sm 이상)에서도 44px (Button sm 과 같은 규칙)', () => {
    expect(tabs).toContain('min-h-11 sm:min-h-0 sm:pointer-coarse:min-h-11');
  });

  it('오류 Input 초점 링은 빨강(Select 와 같음)', () => {
    expect(input).toContain("ariaInvalid && 'border-destructive bg-destructive/10 focus-visible:ring-destructive'");
  });

  it('⋯ 메뉴는 스크롤에 바로 닫히지 않고 버튼을 따라간다(화면 밖이면 닫음)', () => {
    expect(dropdown).not.toContain("useEventListener(window, 'scroll', () => close(false)");
    expect(dropdown).toContain("useEventListener(window, 'scroll', follow, { capture: true, passive: true });");
    expect(dropdown).toContain('rect.bottom < 0 || rect.top > window.innerHeight');
  });

  it('핸디 정책 연도는 @/lib 한 곳에서 온다', () => {
    expect(lib).toContain('export const HANDICAP_POLICY_YEAR = 2027;');
    expect(layout).not.toContain('const POLICY_YEAR = 2027');
    expect(layout).toContain('String(HANDICAP_POLICY_YEAR).slice(-2)');
  });

  it('관리 화면(lg 미만)에 접속 기록·회원 관리 전환을 둔다 (critique P2-2)', () => {
    expect(layout).toContain('<nav v-if="onAdminScreen && adminItems.length > 1" class="lg:hidden');
    expect(layout).toContain('aria-label="관리 화면"');
    const sub = layout.slice(layout.indexOf('aria-label="관리 화면"'));
    expect(sub).toContain("'flex min-h-11 items-center");
    expect(sub).toContain(":aria-current=\"isActive(item.path) ? 'page' : undefined\"");
  });

  it('관리자 서버 오류 꼬리에 재시도 반복 없음', () => {
    expect(errors).toContain("'계속되면 화면 새로고침'");
    expect(errors).not.toContain('새로고침 후 재시도');
  });

  it('회원 관리: 줄 삭제 버튼은 테두리형, 삭제 창 불필요 문구 제거, 추가 창 안내 분리, 최근 로그인 상대 표기', () => {
    const del = members.slice(members.indexOf('v-if="deletable(row)"'), members.indexOf('@click="openDelete(row)"'));
    expect(del).toContain('variant="outline"');
    expect(del).toContain('text-destructive');
    expect(members).not.toContain('서버가 삭제 거절');
    expect(members).toContain("'이 달부터 월간 표에 표시'");
    expect(members).toContain('임시 PIN은 추가 직후 한 번만 표시');
    expect(members).toContain("formatLastLogin(detailRow.last_login_at, { full: true })");
  });
});

describe('re14 셸·관리 UI 정리', () => {
  const toaster = read('components/ui/Toaster.vue');
  const dialog = read('components/ui/Dialog.vue');
  const footer = read('components/ui/DialogFooter.vue');
  const toastSrc = read('composables/useToast.ts');
  const loginForm = read('components/LoginForm.vue');
  const css = read('index.css');
  const design = readFileSync(new URL('../../DESIGN.md', import.meta.url), 'utf8');

  it('창이 열린 채 띄운 토스트는 그 창(aria-modal) 안에 그린다 (audit P2)', () => {
    expect(toastSrc).toContain('host: openDialogStack[openDialogStack.length - 1],');
    // 화면 Toaster 는 창 없이 띄운 것·띄운 창이 닫힌 것만, 창 안 Toaster 는 자기 창 것만
    expect(toaster).toContain('props.host ? t.host === props.host : !t.host || !openDialogStack.includes(t.host)');
    expect(toaster).toContain('<Teleport to="body" :disabled="!!props.host">');
    expect(toaster).toContain('<IdleWarningNotice :active="idleHere" v-if="!props.host"');
    // 창 본문(bodyRef) 안, 슬롯 뒤 → Tab 가두기 대상에 토스트 닫기·동작 버튼이 들어간다
    const body = dialog.slice(dialog.indexOf('ref="bodyRef"'));
    expect(body).toContain('<Toaster :host="selfKey" />');
    expect(body.indexOf('<slot />')).toBeLessThan(body.indexOf('<Toaster :host="selfKey" />'));
  });

  it('토스트 host 는 띄우는 순간 맨 위 창이다', () => {
    const { toast, toasts, dismiss } = useToast();
    const a = Symbol('a');
    const b = Symbol('b');
    openDialogStack.push(a, b);
    const id = toast({ title: '저장 실패', variant: 'destructive', duration: 0 });
    expect(toasts.value.find((t) => t.id === id)?.host).toBe(b);
    openDialogStack.splice(0);
    const id2 = toast({ title: '저장 완료', duration: 0 });
    expect(toasts.value.find((t) => t.id === id2)?.host).toBeUndefined();
    dismiss();
  });

  it('임시 PIN 복사·공유 실패는 창 안 alert 문단으로 알린다 (토스트 아님)', () => {
    expect(members).toContain('<p role="alert" class="text-sm font-medium text-destructive empty:my-0">{{ tempPinError }}</p>');
    expect(members).toContain("tempPinError.value = '복사 실패 · 숫자를 직접 옮겨 적기 필요';");
    expect(members).toContain("tempPinError.value = '공유 실패 · 복사 후 직접 전달 필요';");
    expect(members).not.toContain("toast({ title: '복사 실패'");
    expect(members).not.toContain("toast({ title: '공유 실패'");
    // PIN 값은 안내 문구에 넣지 않는다
    expect(members).not.toMatch(/tempPinError\.value = `[^`]*pin/);
  });

  it('입력칸 없는 확인창은 첫 초점을 [취소]에 둔다 (critique P3-1)', () => {
    expect(dialog).toContain("props.initialFocus === 'cancel' ? '.dialog-footer > button:first-child'");
    expect(footer).toContain("'dialog-footer grid grid-cols-2");
    expect(members.match(/initial-focus="cancel"/g)?.length).toBe(3);
  });

  it('처리 중 닫기 시도는 sr 상태 문구로 알린다 (critique P3-2)', () => {
    expect(dialog).toContain("busyHint.value = '처리 중 · 끝난 뒤 닫기 가능';");
    expect(dialog).toContain(`<p role="status" :class="busyHint ? 'mt-3 text-right text-sm text-muted-foreground' : 'sr-only'">{{ busyHint }}</p>`);
  });

  it('실패 경로에서도 초점을 되돌린다 (audit P3)', () => {
    expect(loginForm).toContain('if (refocusPin) void nextTick(() => pinInput.value?.focus());');
    const restore = members.slice(members.indexOf('async function restore('), members.indexOf('// 완료 알림은 안내 줄'));
    expect(restore.match(/void keepFocusNear\(row\.id\);/g)?.length).toBe(2);
  });

  it('iPadOS Safari 는 맥과 구분되지 않아 \'맥·아이패드\'로 표기한다', () => {
    expect(logs).toContain("/Macintosh|Mac OS/.test(ua) ? '맥·아이패드'");
  });

  it('표 줄 주의 글자 토큰(--warning-text)이 index.css 와 DESIGN.md 에 있다', () => {
    expect(css).toContain('--warning-text: color-mix(in oklch, var(--warning) 88%, var(--foreground));');
    expect(css).toContain('--color-warning-text: var(--warning-text);');
    expect(design).toContain('`--warning-text`');
  });
});

describe('16차 P2 : 관리 화면 새로고침 버튼·태블릿 회원 표', () => {
  it('불러오는 중에도 새로고침 버튼이 초점을 잃지 않는다(aria-disabled + 클릭 가드)', () => {
    for (const p of ['pages/AdminMembers.vue', 'pages/AdminLogs.vue']) {
      const src = read(p);
      expect(src).toContain(':aria-disabled="loading || undefined"');
      expect(src).toContain('@click="!loading && load()"');
    }
  });
  it('태블릿 폭(lg 미만)은 회원 표를 네 열 + ⋯ 배치로 바꾼다(표는 스스로 스크롤하지 않음)', () => {
    const src = read('pages/AdminMembers.vue');
    expect(src).toContain("const compact = useCompactTable('lg');");
    expect(src).not.toContain('hidden sm:table-cell');
    expect(src.match(/hidden lg:table-cell[" ]/g)?.length).toBe(6);
    expect(read('composables/useCompactTable.ts')).toContain('lg: 1024');
  });
});

describe('17차 셸 정리', () => {
  it('휴면 시작 달이 지난 달이면 경고 문구를 입력칸 설명에 묶는다', () => {
    const members = read('pages/AdminMembers.vue');
    expect(members).toContain('id="dormant-month-past"');
    expect(members).toContain("dormantPastMonth ? 'dormant-month-hint dormant-month-past' : 'dormant-month-hint'");
  });
  it('로그 재조회 실패 시 이전 결과를 표가 보이고 있다고 알림', () => {
    expect(read('pages/AdminLogs.vue')).toContain('· 표는 이전 조건 결과');
  });
});

describe('18차 셸 정리 (2027-01-02)', () => {
  const dropdown = read('components/ui/DropdownMenu.vue');
  const detail = read('components/ui/RowDetailButton.vue');
  it('관리 화면 오류 알림은 늘 있는 role=alert 틀 안에서 나타난다', () => {
    const wrap = '<div role="alert" aria-atomic="true" class="empty:sr-only">';
    // 20차 : 표 위 조치 실패 안내 틀 추가로 7
    expect(members.split(wrap).length - 1).toBe(7);
    expect(logs.split(wrap).length - 1).toBe(1);
    expect(members).not.toMatch(/<Alert v-if="[^"]+" variant="destructive">/);
  });
  it('터치 기기 sm 이상에서도 행 메뉴·상세 버튼 44px', () => {
    expect(dropdown).toContain('sm:pointer-coarse:h-11 sm:pointer-coarse:w-11');
    expect(detail).toContain("'lg:min-h-8'");
    expect(members).toContain('compact-below="lg"');
  });
});

describe('19차 셸 정리 (2027-01-02)', () => {
  const login = read('components/LoginForm.vue');
  it('로그인 오류도 상시 role=alert 틀 안에서 나타난다', () => {
    expect(login).toContain('<div role="alert" aria-atomic="true" class="empty:sr-only">');
    expect(login).toContain('<Alert variant="destructive" role="none">');
  });
  it('회원 추가 기준핸디 라벨 연도는 시작월(저장되는 행)의 연도', () => {
    expect(members).toContain('const m = addMonth.value.trim() || currentYearMonth();');
    expect(members).not.toContain("addYear.value.trim() || String(new Date().getFullYear())");
  });
});

describe('20차 셸 정리 (2027-01-02)', () => {
  const asyncState = read('components/ui/AsyncState.vue');
  it('AsyncState 로딩·오류 라이브 틀은 늘 있고 내용만 바뀐다', () => {
    expect(asyncState).toContain('<div role="status" aria-live="polite" aria-atomic="true" class="empty:sr-only">');
    expect(asyncState).toContain('<div role="alert" aria-atomic="true" class="sr-only">');
    expect(asyncState).toContain('<template v-if="showError">{{ errorTitle }} · {{ errorCause(props.error!) }}</template>');
    // 틀 자체에 v-if 가 붙지 않는다
    expect(asyncState).not.toMatch(/v-(?:else-)?if="[^"]*"[^>]*role="(?:status|alert)"/);
    expect(asyncState).not.toMatch(/role="(?:status|alert)"[^>]*v-(?:else-)?if=/);
  });
  it('AsyncState 다시 시도 버튼은 알림 틀 밖, 보이는 오류 문구는 중복 낭독 방지', () => {
    const alertFrame = asyncState.indexOf('<div role="alert"');
    const alertEnd = asyncState.indexOf('</div>', alertFrame);
    expect(asyncState.indexOf('다시 시도', alertEnd)).toBeGreaterThan(alertEnd);
    expect(asyncState.slice(alertFrame, alertEnd)).not.toContain('다시 시도');
    expect(asyncState).toContain('<p class="font-medium text-foreground" aria-hidden="true">{{ errorTitle }}</p>');
  });
  it('복구 지시가 담긴 회원 관리 실패는 토스트가 아니라 닫을 때까지 남는 표 위 알림', () => {
    expect(members).not.toMatch(/title: '임시 PIN 수신 실패'|title: '복귀 처리 실패'|title: '되돌리기 실패'/);
    expect(members).toContain('<Alert v-if="actionError" variant="destructive" role="none" class="bg-card">');
    expect(members).toContain('aria-label="실패 안내 닫기"');
    expect(members).toContain("via === 'add' ? '명단에는 추가됨'");
    expect(members).toContain("via === 'add' ? 'PIN 초기화로 새 임시 PIN 발급'");
    expect(members).toContain("(m) => showActionError(`${row.name} · ${m}`)");
  });
});

describe('21차 셸 정리 (2027-01-02)', () => {
  it('접속 기록 잠금은 채운 destructive + 자물쇠, PIN 실패는 외곽선으로 한 단계 낮춤', () => {
    expect(logs).toContain("login_failed: { label: 'PIN 실패',     variant: 'outline', class: 'border-destructive text-destructive-strong' },");
    expect(logs).toContain("locked:       { label: '잠금',         variant: 'destructive', icon: Lock },");
    expect(logs).toContain("import { AlertCircle, Lock, RefreshCw } from 'lucide-vue-next';");
    // 표·상세 두 배지 모두 아이콘을 글자 앞에 장식으로 붙인다
    const iconTags = logs.match(/<component :is="rowMeta\((?:row|detailRow)\)\.icon"[^>]*aria-hidden="true" \/>/g) ?? [];
    expect(iconTags).toHaveLength(2);
  });
  it('복귀 안내는 초점 이동 하나로 알린다 (live 영역 없음, 버튼이 문장을 설명으로 읽음)', () => {
    expect(members).not.toContain('<div role="status" aria-live="polite" class="empty:sr-only">');
    expect(members).toContain('aria-label="안내 닫기" aria-describedby="restore-notice-text"');
    expect(members.match(/aria-describedby="restore-notice-text"/g) ?? []).toHaveLength(2);
    expect(members).toMatch(/await load\(\);\s+await focusNotice\(\);/);
  });
});
