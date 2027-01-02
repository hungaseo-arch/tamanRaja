import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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

  it('유휴 자동 로그아웃 전 예고 토스트와 [계속 사용] 버튼', () => {
    expect(idle).toContain('IDLE_WARNING_MS');
    expect(idle).toContain("label: '계속 사용'");
    expect(idle).toContain('duration: 0');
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
    expect((toaster.match(/:class="TOAST_BUTTON_FOCUS"/g) ?? []).length).toBe(2);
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
    expect(members).toContain('<div ref="noticeBarEl" role="status" aria-live="polite" class="sticky top-0 z-40">');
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
    expect(members).toContain(':class="`${ROW_ACTION_CLASS} ml-2 sm:pointer-coarse:ml-4`"');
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
    expect(members).toContain('`${v.slice(2)}년 기준핸디`');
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
