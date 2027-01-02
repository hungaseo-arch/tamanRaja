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
