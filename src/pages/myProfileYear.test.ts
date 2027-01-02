import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 12월 핸디가 다음 해 1월로 이월되면 그 해가 연도 목록에 먼저 생긴다.
// 나의 기록은 경기가 없는 미래 해를 기본으로 열면 안 된다.
const vue = readFileSync('src/pages/MyProfile.vue', 'utf-8');

describe('나의 기록 기본 연도', () => {
  it('연간 랭킹과 같은 기본 연도(getDefaultRankingYear), 목록에 없으면 올해 이하 최신 해', () => {
    expect(vue).toMatch(/const ranking = getDefaultRankingYear\(\);/);
    expect(vue).toMatch(/if \(years\.includes\(ranking\)\) return ranking;/);
    expect(vue).toMatch(/years\.find\(\(y\) => y <= nowYM\.value\.slice\(0, 4\)\)/);
    expect(vue).not.toMatch(/historyYear\.value = years\[0\]/);
  });
  it('결과가 늦게 도착해도 사용자가 고르기 전이면 기본 연도를 다시 맞춘다', () => {
    expect(vue).toMatch(/\[availableYears\.value, MEETING_RESULTS\.length, queryYear\.value, dataInitialized\.value\] as const/);
    expect(vue).toMatch(/function pickYear/);
  });
  it('고른 연도를 ?year= 로 남기고 초기값으로 읽는다 (랭킹 보기 뒤 뒤로 가기)', () => {
    expect(vue).toMatch(/route\.query\.year/);
    expect(vue).toMatch(/q && years\.includes\(q\)/);
    expect(vue).toMatch(/router\.replace\(\{ query: \{ \.\.\.route\.query, year: y \} \}\)/);
  });
  it('연간 랭킹은 올해 이하에서 스코어가 있는 해를 고른다 (getDefaultRankingYear)', () => {
    const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
    const data = readFileSync('src/data/index.ts', 'utf-8');
    expect(ranking).toMatch(/getDefaultRankingYear\(\)/);
    expect(data).toMatch(/y <= thisYear && playedYears\.has\(y\)/);
  });
});

describe('순위 차단 (조회 창 밖의 해)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('연간 랭킹은 isRankingBasisAvailable 가 false 인 해에 순위·기준 구분·기준핸디를 매기지 않는다', () => {
    expect(ranking).toMatch(/isRankingBasisAvailable\(selectedYear\.value\)/);
    expect(ranking).toMatch(/ranksOn\.value \? summary\.value\.filter/);
    expect(ranking).toMatch(/const ranksOn = computed\(\(\) => rankable\.value && !noGamesYet\.value\)/);
    // 21차 : 기준핸디는 월별 핸디가 있는 조회 창 안의 해만 (hcShown). 순위 근거와 분리.
    expect(ranking).toMatch(/if \(!hcShown\.value\) return map;/);
    expect(ranking).toMatch(/rank: rankable\.value \? e\.rank : null/);
    expect(ranking).toContain('순위 미산정');
  });
  it('나의 기록도 같은 해에는 순위를 보이지 않는다', () => {
    expect(vue).toMatch(/isRankingBasisAvailable\(year\)/);
    expect(vue).toContain('순위 미산정');
  });
});

describe('본인 찾기', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('랭킹 표에서 로그인 회원 줄을 row-self 바탕과 "나" 표시로 강조한다', () => {
    expect(ranking).toMatch(/currentMember/);
    expect(ranking).toMatch(/bg-row-self/);
    expect(ranking).toMatch(/>나<\/span>/);
  });
  it('나의 기록 상단에 그해 순위와 현재 당월 핸디를 보인다', () => {
    expect(vue).toContain('연간 순위');
    expect(vue).toMatch(/resolveHandicap\(String\(memberId\), nowYM\.value\)/);
  });
  it('상세 창 참석 칸은 표와 같은 기준(scoreEmptyLabel)으로 읽는다', () => {
    expect(vue).toMatch(/function attendLabel/);
    expect(vue).toMatch(/\{\{ attendLabel\(detailRow\) \}\}/);
  });
  it('프로필 툴바는 xs 규격을 덮어쓰지 않는다', () => {
    expect(vue).not.toMatch(/\[&>select\]:h-11/);
    expect(vue).not.toMatch(/h-11 min-w-11 sm:h-7/);
  });
});


describe('순위 규칙 일치 (re1)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('두 화면이 같은 순위 함수(lib/ranking)를 쓴다', () => {
    for (const src of [vue, ranking]) {
      expect(src).toMatch(/from '@\/lib\/ranking'/);
      expect(src).toMatch(/assignRanks\(/);
      expect(src).not.toMatch(/function byRankingRule/);
    }
  });
  it('열 정렬은 순위 기준을 바꾸지 않는다 (기준은 표 위 토글로만)', () => {
    const setSort = ranking.slice(ranking.indexOf('function setSort'), ranking.indexOf('function setRankBasis'));
    expect(setSort).not.toMatch(/rankBasis\.value =/);
    expect(ranking).toMatch(/role="radiogroup"/);
    expect(ranking).not.toContain('<li>열 제목 정렬은 보기 순서만 변경</li>');
    expect(ranking).toContain('열 정렬은 보기 순서만 바꿈');
  });
  it('나의 기록 순위는 기준을 밝히고, 실패하면 다시 시도를 보인다', () => {
    expect(vue).toMatch(/rankBasisLabel \}\} 기준/);
    expect(vue).toMatch(/kind: 'error'/);
    expect(vue).toMatch(/@click="retryRank"/);
  });
  it('순위 미산정 사유를 "기록 없음"으로 쓰지 않는다 (표에는 기록이 보인다)', () => {
    expect(vue).not.toContain('경기별 기록 없음');
    expect(ranking).not.toContain('경기별 기록 없음');
    expect(ranking).not.toContain('경기별 기록이 없어');
  });
  it('조 배지는 월간 기록과 같은 GroupBadge 한 곳에서 색을 정한다', () => {
    expect(vue).toMatch(/import GroupBadge from '@\/components\/ui\/GroupBadge\.vue'/);
    expect(vue.match(/<GroupBadge /g)?.length).toBe(2);
    expect(vue).not.toMatch(/bg-group-first/);
    expect(vue).not.toMatch(/'1등조' \? 'default'/);
  });
});


describe('경계·실패 상태 (re3)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('랭킹 RPC 가 실패하면 골격 로딩에 멈추지 않고 오류·다시 시도가 보인다', () => {
    const pending = ranking.slice(ranking.indexOf('const rankingPending'), ranking.indexOf('const rankingError'));
    expect(pending).toMatch(/!hasYearlySummary\(selectedYear\.value\) && !getYearlySummaryError\(selectedYear\.value\)/);
    // 표 골격은 첫 로드만(re13). 첫 로드 판정은 rankingPending 을 그대로 쓴다 (21차 : 지난 해 근거 받는 중 포함).
    expect(ranking).toMatch(/const tableFirstLoading = computed\(\s*\(\) =>\s*\(rankingPending\.value/);
    expect(ranking).toMatch(/:loading="tableFirstLoading"/);
    expect(ranking).toMatch(/:error="rankingError"/);
    expect(ranking).toMatch(/@retry="retryRanking"/);
  });
  it('치른 경기가 0회인 해는 순위를 막고 "아직 치른 경기 없음"으로 보인다', () => {
    expect(ranking).toMatch(/const noGamesYet = computed\(\(\) => rankable\.value && yearMeetingCount\.value === 0\)/);
    expect(ranking).toContain('아직 치른 경기 없음');
    expect(vue).toMatch(/if \(played === 0\) return \{ kind: 'noGames' \}/);
    expect(vue).toContain('아직 치른 경기 없음');
  });
  it('"랭킹 보기"가 고른 연도를 ?year= 로 넘기고 랭킹은 이를 초기 연도로 읽는다', () => {
    expect(vue).toMatch(/query: \{ year: historyYear \}/);
    expect(ranking).toMatch(/route\.query\.year/);
    expect(ranking).toMatch(/q && years\.includes\(q\)/);
    expect(ranking).toMatch(/router\.replace\(\{ query: \{ \.\.\.route\.query, year: y \} \}\)/);
  });
  it('순위 밖 상태는 두 화면 모두 "순위 제외(참석 기준 미달)"', () => {
    for (const src of [vue, ranking]) expect(src).toContain('순위 제외</strong>');
    for (const src of [vue, ranking]) expect(src).toContain('(참석 기준 미달)');
    expect(ranking).not.toContain('내 순위 <strong>없음');
    expect(ranking).not.toContain("'순위 없음'");
  });
  it('표 평균 행을 두지 않고 평균은 서버 집계 값을 우선한다', () => {
    expect(vue).not.toContain('<!-- 평균 행 -->');
    expect(vue).toMatch(/const myServerRow = computed/);
    // re9: 조회 창 안의 해는 서버 집계만 (실패해도 로컬로 바꾸지 않음)
    expect(vue).toMatch(/avgNet: serverYear \? serverNet : localNet/);
  });
  it('순위 규칙은 참석 기준 한 줄 + 접기', () => {
    // 기준 토글·참석 기준·접기 버튼을 한 줄에 두고, 규칙 목록은 그 줄 아래 전체 폭으로 펼친다
    expect(ranking).toMatch(/:aria-expanded="ruleOpen"\s*aria-controls="rank-rule-list"/);
    expect(ranking).toMatch(/v-show="ruleOpen"\s*id="rank-rule-list"\s*class="[^"]*basis-full/);
    expect(ranking).toContain('순위 규칙 자세히');
  });
  it('"순위 순으로 보기"를 누르면 사라지는 버튼 대신 기준 열 정렬 버튼으로 포커스를 옮긴다', () => {
    const reset = ranking.slice(ranking.indexOf('async function resetToRankOrder'), ranking.indexOf('function sortAriaSort'));
    expect(reset).toMatch(/await nextTick\(\)/);
    expect(reset).toMatch(/ranking-sort-\$\{rankBasis\.value\}/);
    expect(ranking).toMatch(/:id="`ranking-sort-\$\{col\.key\}`"/);
  });
  it('랭킹 표 상세 버튼은 md 미만 44px (compact-below="md")', () => {
    expect(ranking).toMatch(/:enabled="compact" compact-below="md"/);
  });
});

describe('마감 P3 (re4)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const data = readFileSync('src/data/index.ts', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');

  it('랭킹 로딩·오류는 연도별로 두고 두 화면은 보고 있는 해의 값만 읽는다', () => {
    expect(data).not.toMatch(/export const yearlyRankingLoading/);
    expect(data).not.toMatch(/export const yearlyRankingError/);
    expect(data).toMatch(/export function isYearlySummaryLoading\(year: string\)/);
    expect(data).toMatch(/export function getYearlySummaryError\(year: string\)/);
    // 늦게 도착한 옛 요청은 결과·오류를 쓰지 않는다
    expect(data).toMatch(/const isLatest = \(\) => yearlyRankingRequest\[year\] === req/);
    expect(data).toMatch(/if \(isLatest\(\)\) YEARLY_RANKING_ERROR\[year\] =/);
    expect(ranking).toMatch(/getYearlySummaryError\(selectedYear\.value\)/);
    expect(vue).toMatch(/getYearlySummaryError\(year\)/);
  });

  it('알림 영역에는 안내 문장만 두고 "순위 순으로 보기" 버튼은 형제로 둔다', () => {
    const status = ranking.slice(ranking.indexOf('<p role="status" class="m-0">'));
    const statusBody = status.slice(0, status.indexOf('</p>'));
    expect(statusBody).not.toContain('<Button');
    expect(statusBody).toContain('rankOrderNotice');
    expect(status).toMatch(/<\/p>\s*<Button v-if="ranksOn && !inRankOrder"/);
  });

  it('되돌린 뒤 완료 문구를 잠시 남기고 지운다', () => {
    const reset = ranking.slice(ranking.indexOf('async function resetToRankOrder'), ranking.indexOf('function sortAriaSort'));
    expect(reset).toContain('순위 순으로 되돌림');
    expect(reset).toMatch(/setTimeout\(clearRankOrderNotice, RANK_ORDER_NOTICE_MS\)/);
    expect(ranking).toMatch(/onBeforeUnmount\(\(\) => clearTimeout\(rankOrderNoticeTimer\)\)/);
  });

  it('0회 해는 안내 상자 하나만 : 보일 줄이 없으면 표 카드(빈 상태)를 그리지 않는다', () => {
    expect(ranking).toMatch(/const hideEmptyTable = computed\(\(\) => noGamesYet\.value && summary\.value\.length === 0\);/);
    expect(ranking).toMatch(/<Card v-if="!hideEmptyTable"/);
  });

  it('주소 연도가 목록에 없으면 모임 목록을 받은 뒤 주소에서 지운다', () => {
    for (const src of [vue, ranking]) {
      expect(src).toMatch(/dataInitialized\.value\] as const/);
      expect(src).toMatch(/if \(loaded && route\.query\.year !== undefined\)/);
      expect(src).toMatch(/delete rest\.year;\s*void router\.replace\(\{ query: rest \}\)/);
    }
  });

  it('나의 기록 순위 카드 실패 시 원인 문구를 보조 줄로 보인다', () => {
    expect(vue).toMatch(/\{\{ myRank\.message \}\}/);
  });

  it('서버 요약을 받을 해는 도착 전까지 평균 카드에 숫자 대신 골격을 둔다', () => {
    expect(vue).toMatch(/const serverYear = !!year && isRankingBasisAvailable\(year\);/);
    expect(vue).toMatch(/const avgPending = serverYear && !hasYearlySummary\(year\) && !summaryFailed/);
    expect(vue.match(/v-if="derived\.avgPending"/g)?.length).toBe(2);
  });

  it('그래프 막대 호버 바탕은 Tailwind group-hover (v4 는 hover:hover 기기 한정)', () => {
    expect(trend).toContain('group-hover:fill-muted');
    expect(trend).toContain('@media (hover:hover)');
  });
});

describe('마감 P3 (re5)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');

  it('나의 기록 순위 실패 : 제목은 "순위 불러오기 실패"만, 보조 줄은 원인만 (실패·재시도 반복 없음)', () => {
    expect(vue).toContain('<p class="m-0 text-sm text-destructive">순위 불러오기 실패</p>');
    expect(vue).not.toContain('순위 불러오기 실패 · 잠시 후 다시 시도');
    expect(vue).toMatch(/message: errorCause\(error\)/);
    // 접두 떼기 규칙은 lib/errors.test.ts 의 errorCause 에서 실제 함수로 고정한다
  });

  it('CSV : 내보낼 줄이 없으면(받는 중·실패·0건) 버튼을 막고 이유를 aria-describedby 로 잇는다', () => {
    expect(ranking).toMatch(/const csvBlockedReason = computed/);
    expect(ranking).toMatch(/if \(summary\.value\.length > 0\) return '';/);
    expect(ranking).toMatch(/if \(csvBlockedReason\.value\) return;/);
    expect(ranking).toMatch(/:aria-disabled="csvBlockedReason \? 'true' : undefined"/);
    expect(ranking).toMatch(/:aria-describedby="csvBlockedReason \? 'ranking-csv-reason' : undefined"/);
    expect(ranking).toMatch(/id="ranking-csv-reason"/);
  });

  it('0회 해 받기 실패는 안내 상자 안에서 오류·다시 시도 (표 카드가 나타나지 않음)', () => {
    const box = ranking.slice(ranking.indexOf('v-else-if="noGamesYet"'), ranking.indexOf('<!-- 조회 창 밖의 해'));
    expect(box).toMatch(/v-if="hideEmptyTable && \(rankingError \|\| noGamesRetrying\)"/);
    expect(box).toContain('role="alert"');
    expect(box).toContain('{{ noGamesErrorCause }}');
    expect(box).toMatch(/@click="retryNoGames"/);
  });
});

describe('보류 정리 (re5 후속)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');

  it('375px 순위 기준은 한 줄 : 라벨은 낭독용, 참석 기준은 내 순위 줄이 있으면 규칙 목록으로', () => {
    expect(ranking).toContain('id="rank-basis-label" class="sr-only text-sm font-semibold text-foreground sm:not-sr-only');
    // 이름과 토글을 한 상자로 묶고, 토글 자체에는 테두리를 두지 않는다(상자 안 상자 금지)
    expect(ranking).toContain('<div class="inline-flex items-stretch rounded-md border border-input bg-background">');
    expect(ranking).toMatch(/role="radiogroup"\s+aria-labelledby="rank-basis-label"\s+class="inline-flex p-0\.5"/);
    expect(ranking).toContain(`:class="myRow || myRowPending ? 'hidden sm:block' : ''"`);
    expect(ranking).toMatch(/<li v-if="myRow \|\| myRowPending" class="sm:hidden">치른 \{\{ yearMeetingCount \}\}회 중/);
    expect(ranking).toContain('<span class="sm:hidden">규칙 보기</span>');
  });

  it('0회 해·순위 카드 원인 줄은 공용 errorCause 로 접두를 뗀다', () => {
    expect(ranking).toMatch(/errorCause\(rankingError\.value \?\? ''\)/);
  });
});

describe('마감 P3 (re6)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');

  it('다시 시도를 눌러도 버튼이 남아 초점을 지킨다 (aria-disabled, disabled 아님)', () => {
    const box = ranking.slice(ranking.indexOf('v-else-if="noGamesYet"'), ranking.indexOf('<!-- 조회 창 밖의 해'));
    expect(box).toContain('id="no-games-retry"');
    expect(box).toContain(':aria-disabled="noGamesRetrying || undefined"');
    expect(box).not.toMatch(/:disabled="noGamesRetrying/);
    expect(vue).toContain('id="rank-retry"');
    expect(vue).toContain(':aria-disabled="rankRetrying || undefined"');
    expect(vue).toMatch(/v-else-if="showRankError"/);
  });

  it('다시 받는 중 문장은 미리 있는 상태 영역에서 바뀌고, 오류는 별도 alert 영역 (중복 낭독 없음)', () => {
    expect(ranking).toContain(`{{ noGamesRetrying ? '연간 랭킹 다시 불러오는 중' : '' }}`);
    expect(ranking).toContain('<template v-if="!noGamesRetrying && rankingError">');
    expect(vue).toContain(`{{ rankRetrying ? '순위 다시 불러오는 중' : '' }}`);
    expect(vue).toContain(`<template v-if="!rankRetrying && myRank.kind === 'error'">`);
  });

  it('성공해 버튼이 사라지면 버튼에 초점이 있었을 때만 안내·순위 줄로 초점을 옮긴다', () => {
    expect(ranking).toContain('ref="noGamesMessageEl" tabindex="-1"');
    expect(ranking).toContain("document.activeElement?.id === 'no-games-retry'");
    expect(vue).toContain('ref="rankBoxEl" tabindex="-1"');
    expect(vue).toContain("document.activeElement?.id === 'rank-retry'");
  });

  it('CSV 막힘 이유는 낭독용만, 어휘는 "연간 랭킹"', () => {
    expect(ranking).toContain('<span v-if="csvBlockedReason" id="ranking-csv-reason" class="sr-only">');
    expect(ranking).not.toContain('집계 불러오기 실패');
    expect(ranking).toContain("'연간 랭킹 불러오기 실패 · CSV 불가'");
  });
});

describe('지난 해 상태·마감 P3 (re7)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');

  it('지난 해 기록이 받는 중이면 평균 카드는 골격, 수상 카드는 골격·실패 시 "-" (0회로 단정하지 않음)', () => {
    expect(vue).toMatch(/!summaryFailed \|\| archiveLoading\.value \|\| isRankingBasisPending\(year\);/);
    const awards = vue.slice(vue.indexOf('<Card v-for="award in awardCards"'));
    expect(awards).toMatch(/<p v-if="archiveLoading"/);
    expect(awards).toMatch(/<p v-else-if="archiveError"/);
    expect(vue).not.toMatch(/derived\.winnerCount \? RANK_STYLE/);
  });

  it('지난 해 순위 줄 참석 횟수는 받는 중·실패를 밝히고 숫자를 숨긴다', () => {
    expect(vue).toContain('<span v-if="archiveLoading" class="text-sm text-muted-foreground">참석 횟수 받는 중</span>');
    expect(vue).toContain('참석 횟수 불러오기 실패 · 아래 표에서 다시 시도');
  });

  it('나의 기록 CSV : 받는 중·실패·기록 없음이면 막고 이유를 낭독용으로 잇는다', () => {
    expect(vue).toMatch(/const csvBlockedReason = computed/);
    expect(vue).toContain("'지난 해 기록 받는 중 · 받은 뒤 CSV 가능'");
    expect(vue).toContain("'지난 해 기록 불러오기 실패 · CSV 불가'");
    expect(vue).toMatch(/if \(!currentMember\.value \|\| csvBlockedReason\.value\) return;/);
    expect(vue).toMatch(/:aria-disabled="csvBlockedReason \? 'true' : undefined"/);
    expect(vue).toMatch(/:aria-describedby="csvBlockedReason \? 'profile-csv-reason' : undefined"/);
    expect(vue).toContain('<span v-if="csvBlockedReason" id="profile-csv-reason" class="sr-only">');
  });

  it('순위 불러오는 중은 늘 있는 상태 영역에서 문장만 바꾼다', () => {
    expect(vue).toContain(`<p role="status" :class="rankLoadingShown ? 'm-0 text-sm text-muted-foreground' : 'sr-only'">{{ rankLoadingShown ? '순위 불러오는 중' : '' }}</p>`);
    expect(vue).not.toMatch(/v-else-if="myRank\.kind === 'loading'"[^>]*role="status"/);
  });

  it('그래프 앞뒤 버튼 이동이 Tab 진입 막대(focusYm)를 함께 옮긴다', () => {
    const step = trend.slice(trend.indexOf('function step('), trend.indexOf('// ── 키보드'));
    expect(step).toMatch(/focusYm\.value = next\.ym;/);
  });

  it('랭킹 "나" 배지는 row-self 위 primary-strong, 평균 Net + 는 굵게, 참석 횟수 정의를 규칙 목록에 둔다', () => {
    expect(ranking).toMatch(/border-primary-strong px-1 text-\[13px\] font-bold leading-5 text-primary-strong"\s*>나<\/span>/);
    expect(ranking).toContain("v >= 0 ? 'text-net-plus font-semibold' : 'text-net-minus'");
    expect(ranking).toContain('<dt class="font-medium text-foreground">참석 횟수:</dt><dd class="m-0">스코어·당월 핸디가 모두 있는 라운드만</dd>');
  });
});

describe('8차 P2·P3 정리 (re8)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');

  it('CSV 막힘은 disabled 가 아니라 aria-disabled (Tab 으로 버튼·사유에 닿는다), 누름은 핸들러에서 막는다', () => {
    for (const src of [vue, ranking]) {
      expect(src).not.toMatch(/:disabled="!!csvBlockedReason"/);
      expect(src).toMatch(/:aria-disabled="csvBlockedReason \? 'true' : undefined"/);
      expect(src).toContain('aria-disabled:cursor-not-allowed aria-disabled:opacity-50');
    }
    expect(ranking).toMatch(/function handleExport\(\): void \{\s*if \(csvBlockedReason\.value\) return;/);
    expect(vue).toMatch(/function handleExport\(\): void \{\s*if \(!currentMember\.value \|\| csvBlockedReason\.value\) return;/);
  });

  it('현재 당월 핸디는 그해 요약 밖 별도 구역 ("현재" 표기)', () => {
    const now = vue.indexOf('id="profile-now-title"');
    const summary = vue.indexOf('<section aria-labelledby="profile-summary-title"');
    expect(now).toBeGreaterThan(-1);
    expect(now).toBeLessThan(summary);
    expect(vue).toContain('현재 당월 핸디</h2>');
    expect(vue).toContain('{{ nowMonthLabel }} 기준 · 연도 선택과 무관');
    const summaryBlock = vue.slice(summary, vue.indexOf('</section>', summary));
    expect(summaryBlock).not.toContain('currentHandicap');
    expect(summaryBlock).not.toContain('nowMonthLabel');
    // 남은 5장: 모바일 평균 2 + 수상 3, sm 이상 한 줄 5칸
    expect(summaryBlock).toContain('grid grid-cols-6 sm:grid-cols-5');
  });

  it('그래프 평균선의 집계 기준을 라벨로 밝힌다 (계산은 그대로)', () => {
    // re10 : 서버 avg_score 도 같은 기준이라 "다를 수 있음" 대신 "같은 기준"으로 정정
    // 20차 : 화면 각주에서 그래프 접근 이름(aria-label)으로 옮김
    expect(trend).toContain('연간 평균(스코어 있는 참석 라운드 전체 · 요약·랭킹 평균 스코어와 같은 기준)');
    expect(trend).toMatch(/avg: rounds\.reduce\(\(s, r\) => s \+ r\.score, 0\) \/ rounds\.length/);
  });

  it('"최근 2년" 대신 기준 연도만 적는다 (실제 창은 3개 연도)', () => {
    for (const src of [vue, ranking]) expect(src).not.toContain('최근 2년(');
    expect(ranking).not.toContain('최근 2년 밖');
    // 21차 : 지난 해도 근거를 따로 받아 순위를 매기므로 연도 하한 문구는 없앴다.
    expect(vue).not.toContain('년 이후 경기 기록으로만');
    expect(ranking).not.toContain('년 이후 경기 기록으로만');
  });

  it('그래프 폭이 바뀌어도 보던 자리를 지킨다 (고른 막대 → 화면 안, 아니면 오른쪽 끝 거리 유지)', () => {
    expect(trend).toMatch(/@scroll\.passive="onScroll"/);
    expect(trend).toMatch(/el\.scrollLeft = Math\.max\(0, el\.scrollWidth - el\.clientWidth - fromRight\)/);
    expect(trend).not.toMatch(/el\.scrollLeft = el\.scrollWidth;/);
    expect(trend).toMatch(/watch\(memberKey, \(\) => \(fromRight = 0\)\)/);
  });

  it('범례 견본 색은 그래프에 있는 해에서 고른다', () => {
    expect(trend).not.toMatch(/yearColor\(0\)|yearColor\(2\)/);
    expect(trend).toContain('yearColor(legendYears[0])');
  });

  it('정렬 머리글 호버는 primary-strong, 참석 횟수는 많은 순부터', () => {
    expect(ranking).toContain('select-none hover:text-primary-strong focus-visible:-outline-offset-2"');
    expect(ranking).toMatch(/sortAsc\.value = key !== 'attended_count';/);
  });

  it('본 표 구역에 낭독용 제목, 결과 빈칸은 "-" + 낭독용 사유', () => {
    expect(ranking).toMatch(/<h2 id="ranking-table-title"[^>]*class="sr-only">/);
    expect(vue).toContain('<h2 class="sr-only">{{ historyYear }}년 월별 기록</h2>');
    expect(vue).toContain('<span aria-hidden="true">-</span><span class="sr-only">결과 없음</span>');
    expect(ranking).toContain('<dt class="font-medium text-foreground">스코어:</dt><dd class="m-0">파 대비 오버 타수</dd>');
  });
});

describe('9차 P2·P3 정리 (re9)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');

  it('기준 미달이면 현재 기준까지 남은 참석 횟수를 잇는다 (기준 계산은 minRoundsFor 그대로)', () => {
    expect(vue).toContain('현재 기준까지 참석 <span class="font-mono font-semibold text-foreground">{{ Math.max(0, myRank.min - myRank.attended) }}</span>회 부족 · 치른 경기 늘면 기준도 상승');
    expect(vue).toMatch(/const min = minRoundsFor\(played\);/);
    expect(ranking).toMatch(/function roundsShort\(attended: number\): number \{\s*return Math\.max\(0, minRoundsNum\.value - attended\);/);
    expect(ranking).toContain('현재 기준까지 참석 <span class="font-mono font-semibold text-foreground">{{ roundsShort(myRow.attended_count) }}</span>회 부족');
    expect(ranking).toContain('현재 기준까지 {{ roundsShort(detailEntry.row.attended_count) }}회 부족');
    expect(ranking).toContain('const minRoundsNum = computed(() => minRoundsFor(yearMeetingCount.value));');
  });

  it('차월 핸디 저장값 불일치는 넓은 화면 표 칸에도 보인다 (관리자 한정, 상세 창과 같은 문장)', () => {
    expect(vue).toContain('<span v-if="isAdmin && row.next_hc_mismatch" class="block font-sans text-[13px] text-warning-text">※ 저장값 불일치<span class="sr-only">(관리자 확인 필요)</span></span>');
    expect(vue).toContain("const NEXT_HC_MISMATCH = '저장값 불일치(관리자 확인 필요)';");
    expect(vue).toContain('<Badge v-if="isAdmin && detailRow.next_hc_mismatch"');
  });

  it('조회 창 안의 해는 랭킹 받기 실패 시 평균 카드를 로컬 집계로 바꾸지 않고 실패를 밝힌다', () => {
    expect(vue).toMatch(/const avgScore = serverYear \? serverScore : localScore;/);
    expect(vue).toMatch(/avgNet: serverYear \? serverNet : localNet,/);
    expect(vue).not.toMatch(/const avgScore = server \? serverScore : localScore;/);
    expect(vue).toMatch(/const summaryFailed =\s*serverYear && !hasYearlySummary\(year\) && !!getYearlySummaryError\(year\) && !isYearlySummaryLoading\(year\);/);
    expect(vue.match(/<p v-if="derived\.avgError" class="m-0 text-\[13px\] text-muted-foreground">\{\{ avgErrorText \}\}<\/p>/g)?.length).toBe(2);
  });

  it('스코어는 있는데 당월 핸디가 없는 달의 Net 은 "-" 대신 "핸디 미정" (표·상세 창)', () => {
    expect(vue).toContain("const NET_NO_HC = '핸디 미정';");
    expect(vue).toMatch(/return row\.attended && row\.score !== null && row\.net_score === null && row\.app_hc === null;/);
    expect(vue).toContain('<span v-else-if="netPendingHc(row)" class="font-sans text-muted-foreground text-[13px]">{{ NET_NO_HC }}</span>');
    expect(vue).toContain('<span v-else-if="netPendingHc(detailRow)" class="text-muted-foreground font-normal">{{ NET_NO_HC }}</span>');
  });

  it('상세 창 스코어 빈칸은 표와 같은 scoreEmptyLabel, 현재 당월 핸디 미정은 사유를 보인다', () => {
    expect(vue).toContain('<span v-else class="text-muted-foreground font-normal">{{ scoreEmptyLabel(detailRow) }}</span>');
    expect(vue).toContain('<p v-if="currentHandicap === null" class="m-0 text-[13px] text-muted-foreground">미정 사유: 전월 결과 저장 후 확정</p>');
  });

  it('평균 Net 기준으로 본 내 순위에 기준 꼬리표, 정렬 머리글 초점 윤곽은 안쪽', () => {
    expect(ranking).toContain('<span v-if="myRank !== null && rankBasis !== DEFAULT_RANK_BASIS" class="text-[13px] text-muted-foreground"> · {{ rankBasisLabel }} 기준</span>');
    expect(ranking).toContain('focus-visible:-outline-offset-2');
  });

  it('그래프 막대 접근 이름과 툴팁은 같은 문자열, 골프장 없으면 "골프장 미기록"', () => {
    expect(trend).toContain("`${b.year}년 ${b.month}월 · ${b.course ?? '골프장 미기록'} · 스코어 ${b.score}`");
    expect(trend).toContain(':aria-label="barLabel(b)"');
    expect(trend).toContain('<title>{{ barLabel(b) }}</title>');
    expect(trend).not.toContain("${b.course ?? ''} 스코어");
  });
});

describe('나의 기록 순위 줄 분기 사슬(re10 P1)', () => {
  it("'none' 안내 줄은 독립 v-if 가 아니라 'none' 분기 안에 묶인다", () => {
    expect(vue).not.toMatch(/<p v-if="myRank\.kind === 'none'"/);
    expect(vue).toMatch(/<template v-else-if="myRank\.kind === 'none'">[\s\S]*?회 부족 · 치른 경기 늘면 기준도 상승[\s\S]*?<\/template>\s*<template v-else-if="myRank\.kind === 'noGames'">/);
  });
});

describe('re10 정리', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');
  const exportTs = readFileSync('src/composables/useRecordExport.ts', 'utf-8');

  it('월간 CSV 는 연간 랭킹 받기 실패 시 멈춘다 (연간 열이 빈 채로 내려가지 않음)', () => {
    expect(exportTs).toMatch(/if \(getYearlySummaryError\(year\)\)/);
    expect(exportTs).toContain('연간 랭킹 불러오기 실패 · CSV 불가');
  });

  it('그래프 평균 안내는 서버 avg_score 와 같은 기준이라고 말한다 ("다를 수 있음" 문구 없음)', () => {
    expect(trend).toContain('요약·랭킹 평균 스코어와 같은 기준');
    expect(trend).not.toContain('당월 핸디도 있는 라운드만이라 다를 수 있음');
    expect(vue).not.toMatch(/로컬 평균은\s*\n\s*\/\/ 당월 핸디 없는 라운드까지 세어/);
  });

  it('그래프 범례는 그래프가 있을 때만 보인다 (자리는 invisible 로 유지)', () => {
    expect(trend).toMatch(/!chart && 'invisible'/);
  });

  it('상위 4명 카드·내 순위 줄은 받는 중 같은 자리에 골격을 둔다', () => {
    expect(ranking).toMatch(/v-else-if="rankingPending && ranksOn && summary\.length === 0"/);
    expect(ranking).toContain('상위 4명 자리 골격');
    expect(ranking).toMatch(/v-if="myRowPending"/);
    expect(ranking).toMatch(/myRow \|\| myRowPending \? 'hidden sm:block' : ''/);
  });

  it('비기본 기준이면 상위 4명 카드 위에 기준 꼬리표', () => {
    expect(ranking).toMatch(/v-if="podium\.length > 0 && rankBasis !== DEFAULT_RANK_BASIS"/);
  });

  it('표 순위 칸은 숫자만 (4위·5위 형식이 갈리지 않음)', () => {
    expect(ranking).not.toContain("entry.rank > 4 ? '위' : ''");
  });

  it('순위를 매기지 않는 해는 표 전체를 흐리게 하지 않는다', () => {
    expect(ranking).toMatch(/if \(rank === null && ranksOn\.value\) return 'text-muted-foreground/);
  });

  it('현재 달은 1분마다·화면 복귀 시 다시 읽는다', () => {
    expect(vue).toMatch(/const nowYM = ref\(currentYM\(\)\)/);
    expect(vue).toMatch(/useIntervalFn\(refreshNowYM, 60_000\)/);
    expect(vue).toMatch(/useEventListener\(document, 'visibilitychange'/);
    expect(vue).toMatch(/const nowMonthLabel = computed\(/);
  });

  it('월별 표 첫 열 머리는 낭독용 "월"을 붙인다', () => {
    expect(vue).toMatch(/\{\{ historyYear \}\}년<\/Badge><span class="sr-only"> 월<\/span>/);
  });
});

describe('11차 P2·P3 정리 (re11)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');

  it('순위 기준 열이 맨 앞에 오고 "기준" 표시·접근 이름에 기준을 밝힌다', () => {
    expect(ranking).toMatch(/\.\.\.metricOrder\.value\.map\(\(k\) => METRIC_COLUMN\[k\]\),/);
    expect(ranking).toContain("avg_score: { key: 'avg_score', label: '평균 스코어', short: '스코어', cls: '' },");
    expect(ranking).toContain("avg_net_score: { key: 'avg_net_score', label: '평균 Net', short: 'Net', cls: '' },");
    expect(ranking).toMatch(/return ranksOn\.value && key === rankBasis\.value;/);
    expect(ranking).toContain("return `${col.label}${isBasisColumn(col.key) ? ' 기준' : ''}`;");
    expect(ranking).toContain(':aria-label="sortButtonLabel(col)"');
  });

  it('좁은 화면은 짧은 열 이름, 이름 아래 줄은 줄바꿈 허용(375px 넘침 방지)', () => {
    expect(ranking).toContain('<span class="sm:hidden">{{ col.short }}</span>');
    expect(ranking).toContain('<span class="block sm:hidden whitespace-normal text-[13px] font-normal leading-tight text-muted-foreground">');
  });

  it('순위 기준을 ?basis= 에 남기고 초기값으로 읽는다', () => {
    expect(ranking).toMatch(/const rankBasis = ref<RankBasis>\(basisFromQuery\(\)\);/);
    expect(ranking).toMatch(/return v === 'avg_net_score' \? 'avg_net_score' : DEFAULT_RANK_BASIS;/);
    expect(ranking).toMatch(/if \(basis === DEFAULT_RANK_BASIS\) delete rest\.basis;/);
  });

  it('몇 월 경기까지 반영했는지 두 화면 모두 밝힌다', () => {
    expect(ranking).toContain('{{ lastPlayedMonth }}월 경기까지 반영</p>');
    expect(ranking).toContain('월 경기까지 반영 · ` : \'\'}순위는');
    expect(vue).toContain(' · {{ lastPlayedMonth }}월 경기까지 반영</template>');
  });

  it('시상 0회는 "-"(낭독 0회), 수상은 수상색 굵은 고정폭 숫자', () => {
    expect(ranking).toMatch(/return cn\(RANK_STYLE\[rank\]\.text, 'font-mono font-bold'\);/);
    expect(ranking.match(/<span class="text-muted-foreground" aria-hidden="true">-<\/span><span class="sr-only">0회<\/span>/g)?.length).toBe(6); // 상세 창 3 + 표 칸 3(re13)
    expect(vue).toContain('<span class="text-base text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span>');
    expect(vue).toContain("<p v-else-if=\"award.count\" :class=\"cn('text-xl font-bold font-mono', award.cls)\">");
  });

  it('연도가 비어도 CSV 버튼·표 제목이 "년"만 남지 않는다', () => {
    expect(ranking).toContain(':aria-label="`${selectedYear ? `${selectedYear}년 ` : \'\'}연간 랭킹 CSV 다운로드(엑셀용)`"');
    expect(ranking).toContain("{{ selectedYear ? `${selectedYear}년 ` : '' }}연간 랭킹 표</h2>");
  });

  it('골격 깜박임은 움직임 줄이기 설정에서 멈춘다', () => {
    for (const src of [ranking, vue]) {
      expect(src).not.toMatch(/animate-pulse(?! motion-reduce:animate-none)/);
    }
  });

  it('현재 핸디 카드에 올해 기준핸디를 함께 보인다, 평균 카드 실패는 다시 시도 위치를 안내', () => {
    expect(vue).toMatch(/const currentStdHc = computed\(\(\) => currentResolved\.value\?\.std_hc \?\? null\);/);
    expect(vue).toContain('const currentStdLabel = computed(() => `${nowYM.value.slice(2, 4)}년 기준핸디`);');
    expect(vue).toContain("showRankError.value ? '불러오기 실패 · 위 순위 줄에서 다시 시도' : '불러오기 실패'");
  });

  it('추이 그래프는 올해를 시계로 갱신하고, 위에서 고른 해를 굵게 보인다', () => {
    expect(trend).toMatch(/useIntervalFn\(refreshThisYear, 60_000\);/);
    expect(trend).toMatch(/useEventListener\(document, 'visibilitychange'/);
    expect(trend).toMatch(/const thisYear = currentYear\.value;/);
    expect(trend).toContain('selectedYear?: string');
    expect(vue).toContain(':selected-year="historyYear"');
  });

  it('평균 Net 기준으로 본 CSV 는 파일에 기준을 남긴다', () => {
    expect(ranking).toMatch(/ranksOn\.value && rankBasis\.value !== DEFAULT_RANK_BASIS \? rankBasisLabel\.value : null/);
  });
});

describe('12차 P2·P3 정리 (re12)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');
  const NET_DEF = 'Net: 스코어 − 당월 핸디 · 낮을수록 좋음';

  it('평균 Net 정의를 랭킹 규칙 목록·나의 기록 표 caption·평균 Net 카드에 같은 문장으로 둔다', () => {
    expect(ranking).toContain('<dt class="font-medium text-foreground">Net:</dt><dd class="m-0">스코어 − 당월 핸디 · 낮을수록 좋음</dd>');
    expect(vue).toContain(`caption="월별 참석·핸디·스코어 기록 · 스코어는 파 대비 오버 타수 · ${NET_DEF}"`);
    expect(vue).toContain('>스코어 − 당월 핸디 · 낮을수록 좋음</p>');
  });

  it('기준핸디에서 핸디 정책(산정 근거)으로 가는 링크가 두 화면에 있다', () => {
    expect(vue).toMatch(/:to="ROUTE_PATHS\.HANDICAP_POLICY"[\s\S]{0,80}aria-label="기준핸디 산정 근거: 핸디 정책"/);
    expect(vue).toMatch(/min-h-11 sm:min-h-9[^"]*"\s*>\s*산정 근거/);
    expect(ranking).toMatch(/기준핸디 산정:<\/dt>\s*<dd class="m-0">\s*<RouterLink\s+:to="ROUTE_PATHS\.HANDICAP_POLICY"/);
    expect(ranking).toContain("import { ROUTE_PATHS } from '@/lib';");
  });

  it('0회 연도는 요약 실패여도 평균 카드를 "불러오기 실패"로 두지 않는다 (순위 줄 noGames 와 일치)', () => {
    expect(vue).toMatch(/const noGamesYear = serverYear && countPlayedMeetings\(year, MEETINGS, rankingResultsFor\(year\)\) === 0;/);
    expect(vue).toMatch(/const avgError = summaryFailed && !noGamesYear;/);
    // 0회 연도 실패에서 골격에 멈추지 않는다 (pending 은 실패 여부로만 판정).
    expect(vue).toMatch(/const avgPending = serverYear && !hasYearlySummary\(year\) && !summaryFailed \|\| archiveLoading\.value \|\| isRankingBasisPending\(year\);/);
  });

  it('그래프는 선택 전에도 44px "최근 라운드 보기"로 막대를 직접 누르지 않고 고른다, 초점은 고른 막대로', () => {
    expect(trend).toMatch(/<Button (?:v-if="!selected" )?variant="outline" size="sm"[^>]*@click="selectLatest">최근 라운드 보기<\/Button>/);
    expect(trend).toMatch(/function selectLatest\(\): void \{[\s\S]*?barEls\[last\.ym\][\s\S]*?focus\(/);
  });

  it('좁은 해 구간은 연도 색 견본을 빼 이웃 연도 글자와 겹치지 않는다', () => {
    expect(trend).toMatch(/const SWATCH_MIN_W = 48;/);
    expect(trend).toMatch(/<rect v-if="g\.x1 - g\.x0 >= SWATCH_MIN_W"/);
  });

  it('그래프 제목은 실제 범위(스코어 있는 해 5개)대로 적는다', () => {
    expect(trend).toContain('최근 5개 해 스코어');
    expect(trend).not.toMatch(/최근 5년 스코어/);
  });

  it('CSV 가 막히면 마우스 title 에도 이유를 붙인다', () => {
    expect(ranking).toMatch(/:title="[^"]*\$\{csvBlockedReason \? ` · \$\{csvBlockedReason\}` : ''\}`"/);
    expect(vue).toMatch(/:title="[^"]*\$\{csvBlockedReason \? ` · \$\{csvBlockedReason\}` : ''\}`"/);
  });

  it('순위 기준 radiogroup 은 Home/End 를 지원하고, 거친 포인터 sm 이상에서 기준 토글·정렬 머리 44px', () => {
    expect(ranking).toMatch(/@keydown\.home\.prevent="moveBasis\(\$event, 0\)"/);
    expect(ranking).toMatch(/@keydown\.end\.prevent="moveBasis\(\$event, 1\)"/);
    expect(ranking).toContain("'min-h-11 sm:min-h-8 sm:pointer-coarse:min-h-11 rounded-");
    expect(ranking).toContain('min-h-11 sm:min-h-0 sm:pointer-coarse:min-h-11 px-1.5');
  });
});

describe('13차 P2·P3 정리 (re13)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');

  it('나의 기록 "산정 근거"·"랭킹 보기" 링크는 sm 이상 터치 기기에서도 44px', () => {
    expect(vue).toMatch(/min-h-11 sm:min-h-9 sm:pointer-coarse:min-h-11[^"]*"\s*>\s*산정 근거/);
    expect(vue).toMatch(/min-h-11 sm:min-h-9 sm:pointer-coarse:min-h-11[^"]*"\s*>\s*랭킹 보기/);
    expect(vue).not.toMatch(/min-h-11 sm:min-h-9 items-center/);
  });

  it('기준핸디 열이 없는 해로 바뀌면 정렬을 순위 기준 열로 되돌린다 (평균 스코어 고정 아님)', () => {
    expect(ranking).toMatch(/watch\(hcShown, \(ok\) => \{\s*if \(!ok && sortKey\.value === 'std_hc'\) \{\s*sortKey\.value = rankBasis\.value;/);
    expect(ranking).not.toMatch(/sortKey\.value = 'avg_score'/);
  });

  it('주소 ?basis= 변경(뒤로 가기)을 기준 토글이 따라간다', () => {
    expect(ranking).toMatch(/watch\(\s*\(\) => route\.query\.basis,[\s\S]{0,200}const basis = basisFromQuery\(\);[\s\S]{0,120}rankBasis\.value = basis;\s*sortKey\.value = basis;/);
  });

  it('표 수상 0회 칸은 "-" 를 낭독에서 빼고 "0회"로 읽힌다 (상세 창과 같은 표기)', () => {
    const zero = '<template v-else><span class="text-muted-foreground" aria-hidden="true">-</span><span class="sr-only">0회</span></template>';
    expect(ranking.split(zero).length - 1).toBe(6);
  });

  it('받아 둔 해를 다시 받는 동안 표를 골격으로 바꾸지 않고 aria-busy 로 둔다', () => {
    expect(ranking).toMatch(/const tableFirstLoading = computed\(\s*\(\) =>\s*\(rankingPending\.value && !\(!!selectedYear\.value && hasYearlySummary\(selectedYear\.value\)\)\) \|\|\s*basisPending\.value/);
    expect(ranking).toContain(':loading="tableFirstLoading"');
    expect(ranking).toContain(`<div class="pt-4" :aria-busy="tableRefreshing ? 'true' : undefined">`);
  });

  it('"Net:" 콜론 붙임 표기로 통일', () => {
    expect(ranking).toContain('>Net:</dt><dd class="m-0">스코어 − 당월 핸디 · 낮을수록 좋음</dd>');
    expect(ranking).not.toMatch(/Net : 스코어/);
    expect(vue).not.toMatch(/Net : 스코어/);
  });

  it('추세 그래프 h2 에는 제목만, 부제는 형제 문단', () => {
    expect(trend).toContain('<h2 class="text-sm font-bold m-0">최근 5개 해 스코어</h2>');
    expect(trend).not.toMatch(/<h2[^>]*>[\s\S]*?파 대비 오버 타수[\s\S]*?<\/h2>/);
  });

  it('추세 그래프 낭독 영역 안에 "최근 라운드 보기" 버튼을 두지 않는다', () => {
    const live = trend.match(/<div class="min-w-0 flex justify-center" aria-live="polite">([\s\S]*?)\n            <\/div>/);
    expect(live).not.toBeNull();
    expect(live![1]).not.toContain('selectLatest');
    expect(trend).toMatch(/<Button v-if="!selected" variant="outline" size="sm"[^>]*@click="selectLatest">최근 라운드 보기<\/Button>/);
  });

  it('나의 기록 월 고정 열 왼쪽 여백은 좁은 화면에서 줄인다', () => {
    expect(vue).toContain('whitespace-nowrap pl-3 sm:pl-7 sticky left-0');
  });
});

describe('14차 P2·P3 정리 (re14)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');
  const profile = readFileSync('src/pages/MyProfile.vue', 'utf-8');

  it('정렬 버튼 이름은 보이는 열 이름(+기준)만, 조작 안내는 공용 설명 한 곳', () => {
    expect(ranking).not.toContain('순으로 정렬(순위는 그대로)');
    expect(ranking).toContain(':aria-describedby="SORT_HINT_ID"');
    expect(ranking).toContain("const SORT_HINT_ID = 'ranking-sort-hint';");
    expect(ranking).toMatch(/<span :id="SORT_HINT_ID" class="sr-only">누르면 이 열 순으로 정렬 · 순위는 그대로<\/span>/);
    // 공용 설명은 표 안(th·td)이 아니라 표 밖에 하나만 둔다
    expect(ranking.match(/:id="SORT_HINT_ID"/g)?.length).toBe(1);
  });

  it('타임라인 이전·다음 버튼은 sm 이상 터치 기기에서도 44px', () => {
    const prev = trend.match(/<Button[^>]*?aria-label="이전 라운드"/);
    const next = trend.match(/<Button[^>]*?aria-label="다음 라운드"/);
    expect(prev?.[0]).toMatch(/sm:pointer-coarse:size-11[^']*' : 'shrink-0 sm:pointer-coarse:size-11'/);
    expect(next?.[0]).toMatch(/sm:pointer-coarse:size-11[^']*' : 'shrink-0 sm:pointer-coarse:size-11'/);
  });

  it('재조회 중 제목 옆 회전 표시(움직임 줄이기 대응, 낭독은 aria-busy)', () => {
    expect(ranking).toMatch(/v-if="tableRefreshing"[\s\S]{0,200}aria-hidden="true"/);
    expect(ranking).toContain('<RefreshCw class="size-3.5 animate-spin motion-reduce:animate-none" />');
  });

  it('내 순위 줄 자리 표시는 터치 기기에서 실제 버튼과 같은 44px', () => {
    expect(ranking).toContain('<span class="ml-auto -mr-2 inline-block h-11 w-20 sm:h-9 sm:pointer-coarse:h-11" />');
  });

  it('포디움 이름은 375px 에서 잘리지 않고 줄바꿈', () => {
    expect(ranking).toMatch(/break-keep wrap-break-word sm:truncate" :title="row\.member_name">\{\{ row\.member_name \}\}/);
  });

  it('프로필 평균 스코어 카드 정의 줄, 상세 창 참석은 진한 초록', () => {
    expect(profile).toContain('>파 대비 오버 타수 · 낮을수록 좋음</p>');
    expect(profile).toContain('<span v-if="detailRow.attended" class="text-primary-strong">참석</span>');
  });

  it('그래프 5개 해 창 밖 선택 연도 안내', () => {
    expect(trend).toMatch(/const selectedOutOfWindow = computed\(/);
    expect(trend).toContain('선택한 {{ selectedYear }}년: 그래프 범위(최근 5개 해) 밖');
  });
});

describe('15차 P2 : 랭킹 상세 지표 순서·반올림 안내', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('상세 창 지표를 순위 기준 순서(metricOrder)로 그리고 기준 지표에 · 기준을 붙인다', () => {
    expect(ranking).toContain('<template v-for="key in metricOrder" :key="key">');
    expect(ranking).toContain("rankBasis === key ? '평균 Net · 기준' : '평균 Net'");
    expect(ranking).toContain("rankBasis === key ? '평균 스코어 · 기준' : '평균 스코어'");
  });
  it('순위 규칙에 반올림 전 값 비교를 적는다', () => {
    expect(ranking).toContain('평균 비교 : 반올림 전 값 기준 · 화면 표시(평균 스코어 소수 1자리, 평균 Net 소수 2자리)가 같아도 순위가 다를 수 있음');
  });
});

describe('17차 랭킹 정리', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('마지막 치른 달은 두 화면이 lib 함수 하나를 쓴다', () => {
    expect(vue).toContain('lastPlayedMonthOf(historyYear.value, MEETINGS, rankingResultsFor(historyYear.value))');
    expect(ranking).toContain('lastPlayedMonthOf(selectedYear.value, MEETINGS, rankingResultsFor(selectedYear.value))');
  });
  it('기준핸디 열은 선택 연도 기록만, 제목에 연도 약식 표기', () => {
    expect(ranking).toContain("if (!h.year_month.startsWith(selectedYear.value) || h.year_month > latestMonth) continue;");
    expect(ranking).toContain('label: `${selectedYear.value.slice(2)}년 기준핸디`');
  });
  it('그해 참석 0회 회원에게 순위 제외 한 줄', () => {
    expect(ranking).toContain('v-else-if="currentMember && !rankingPending && !rankingError"');
    expect(ranking).toContain('{{ selectedYear }}년 참석 0회');
    expect(ranking).toContain('참석 <span class="font-mono font-semibold">0</span>회(기준 {{ minRoundsNum }}회)');
  });
});

describe('18차 랭킹 정리 (2027-01-02)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('sm 미만 월별 표 월 칸 아래에 당월 핸디 한 줄', () => {
    expect(vue).toContain('<span class="sr-only">당월 핸디 {{ formatValue(row.app_hc) }}</span>');
  });
  it('용어 구분 줄과 상세 창 연도 표기 기준핸디', () => {
    // 21차 : 용어는 별도 목록(dl)과 낭독되는 소제목으로 분리.
    expect(ranking).toContain('<p id="rank-term-heading" class="m-0 pt-1 text-[13px] font-medium text-foreground">용어</p>');
    expect(ranking).toContain(':label="`${selectedYear.slice(2)}년 기준핸디`"');
  });
});

describe('19차 랭킹 정리 (2027-01-02)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('받아 둔 표가 있는데 다시 받기가 실패하면 직전 기록임을 알리고 다시 시도', () => {
    expect(ranking).toContain('최신 순위 불러오기 실패 · 아래 표는 직전 기록 기준');
    expect(ranking).toContain('const refreshFailed = computed(');
    expect(vue).toContain('최신 순위 불러오기 실패 · 직전 기록 기준');
    expect(vue).toContain('const rankRefreshFailed = computed(');
  });
  it('참석 0회 안내는 나의 기록과 같은 판정·부족 횟수 문구', () => {
    expect(ranking).toContain('현재 기준까지 참석 <span class="font-mono font-semibold text-foreground">{{ roundsShort(0) }}</span>회 부족');
  });
});

describe('20차 랭킹 정리 (2027-01-02)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');
  it('표 재조회 실패 다시 시도 : 받는 동안 상자·버튼 유지, 상태 문장, 성공 시 표 제목으로 초점', () => {
    expect(ranking).toContain('const refreshRetrying = ref(false);');
    expect(ranking).toContain('const refreshBoxShown = computed(() => refreshFailed.value || refreshRetrying.value);');
    expect(ranking).toContain(`{{ refreshRetrying ? '연간 랭킹 다시 불러오는 중' : '' }}`);
    expect(ranking).toContain(':aria-disabled="refreshRetrying || undefined"');
    expect(ranking).toContain('@click="retryRefresh"');
    expect(ranking).not.toMatch(/<Button v-if="refreshFailed"/);
    expect(ranking).toContain("document.activeElement?.id === 'refresh-retry'");
    expect(ranking).toContain('<h2 id="ranking-table-title" ref="tableTitleEl" tabindex="-1" class="sr-only">');
  });
  it('상위 카드 열 수는 카드 수에 맞추고 5장 이상은 가운데 맞춤 줄바꿈', () => {
    expect(ranking).not.toContain('<div v-if="podium.length > 0" class="grid grid-cols-4');
    expect(ranking).toContain(":class=\"[podiumLayoutClass, 'gap-2 sm:gap-3']\"");
    expect(ranking).toContain("3: 'grid grid-cols-3',");
    expect(ranking).toContain("?? 'flex flex-wrap justify-center'");
  });
  it('나의 기록 보조 문구 : 그래프 부제는 읽는 방향만, 평균 기준 각주는 접근 이름으로', () => {
    expect(trend).toContain('<p class="m-0 text-sm font-semibold text-foreground">낮을수록 좋음</p>');
    expect(trend).not.toContain('연간 평균: 스코어 있는 참석 라운드 전체');
    expect(trend).not.toMatch(/<p[^>]*>파 대비 오버 타수/);
    expect(vue).toContain('>파 대비 오버 타수 · 낮을수록 좋음</p>');
  });
  it('나의 기록 순위·평균 카드 재조회 표시 (값 유지 + aria-busy + 제목 옆 표시)', () => {
    expect(vue).toContain('const summaryRefreshing = computed(');
    expect(vue).toContain(`class="min-w-0 flex-1" :aria-busy="summaryRefreshing ? 'true' : undefined"`);
    expect(vue.match(/:aria-busy="summaryRefreshing \? 'true' : undefined"/g)?.length).toBe(3);
    expect(vue).toMatch(/v-if="summaryRefreshing"[\s\S]{0,240}animate-spin motion-reduce:animate-none/);
  });
});

describe('21차 랭킹 정리 (2027-01-02)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  const vue = readFileSync('src/pages/MyProfile.vue', 'utf-8');
  const data = readFileSync('src/data/index.ts', 'utf-8');

  it('순위 규칙 목록과 용어 목록을 나누고 두 소제목 모두 낭독된다', () => {
    expect(ranking).toContain('<ul aria-labelledby="rank-rule-heading"');
    expect(ranking).toContain('<dl aria-labelledby="rank-term-heading"');
    expect(ranking).toContain('<p id="rank-rule-heading" class="m-0 text-[13px] font-medium text-foreground">순위 규칙</p>');
    expect(ranking).not.toContain('aria-hidden="true">용어');
    // 용어는 규칙 목록(ul) 안에 없다.
    const rules = ranking.slice(ranking.indexOf('<ul aria-labelledby="rank-rule-heading"'), ranking.indexOf('<dl aria-labelledby="rank-term-heading"'));
    expect(rules).not.toContain('참석 횟수:');
    expect(rules).not.toContain('파 대비 오버 타수');
    // 순위 규칙 문장은 그대로 (평균 스코어·동점 공동·반올림 전 비교).
    expect(rules).toContain('둘 다 같으면 공동 순위');
    expect(rules).toContain('반올림 전 값 기준');
  });

  it('조회 창 밖 해는 그해 경기별 참석·스코어를 따로 받아 참석 기준을 센다 (해가 바뀌어도 지난 순위 유지)', () => {
    expect(data).toContain(".select('meeting_id, attended, gross_over')");
    expect(data).toMatch(/return isInRecordsWindow\(year, now\) \|\| ARCHIVE_BASIS\[year\] !== undefined;/);
    // 기록 저장 뒤 재조회(_fetchAll)에서는 비우지 않고 로그아웃에서만 비운다.
    const fetchAll = data.slice(data.indexOf('async function _fetchAll'), data.indexOf('// ── 핸디캡 해석'));
    expect(fetchAll).not.toContain('resetRankingBasis');
    expect(data).toMatch(/resetYearlyRanking\(\);\s*resetRankingBasis\(\);/);
    // 월간 누적 순위는 경기별 핸디가 있는 창 안 해만.
    expect(data).toContain('if (isInRecordsWindow(year)) {');
    // 두 화면 모두 분모를 같은 근거로 센다.
    expect(ranking).toContain('countPlayedMeetings(selectedYear.value, MEETINGS, rankingResultsFor(selectedYear.value))');
    expect(vue).toContain('countPlayedMeetings(year, MEETINGS, rankingResultsFor(year))');
    expect(ranking).toContain('watch(selectedYear, (y) => void loadRankingBasis(y), { immediate: true });');
    expect(vue).toContain('watch(historyYear, (year) => void loadRankingBasis(year), { immediate: true });');
  });

  it('근거 받는 중은 표 골격·CSV 막기, 실패면 회원 언어 안내 + 다시 시도(버튼 유지·초점 이동)', () => {
    expect(ranking).toContain("if (basisPending.value) return '순위 계산 중 · 끝난 뒤 CSV 가능';");
    expect(ranking).toContain('v-else-if="selectedYear && (basisError || basisRetrying)"');
    expect(ranking).toContain('참석 기준 계산용 경기 기록 불러오기 실패 · 회원별 성적 요약만 표시');
    expect(ranking).toContain(':aria-disabled="basisRetrying || undefined"');
    expect(ranking).toContain("document.activeElement?.id === 'basis-retry'");
    expect(ranking).not.toContain('치른 경기 수를 셀 수 없어');
    expect(ranking).not.toContain('년 이전 연도');
    // 나의 기록 : 근거 실패는 순위 줄 오류 + 다시 시도로, 다시 시도는 근거부터 다시 받는다.
    expect(vue).toContain("if (isRankingBasisPending(year)) return { kind: 'loading' };");
    expect(vue).toContain('if (getRankingBasisError(year)) void loadRankingBasis(year, true);');
  });

  it('기준핸디 열은 월별 핸디가 있는 조회 창 안 해만', () => {
    expect(ranking).toContain('const hcShown = computed(() => !!selectedYear.value && isInRecordsWindow(selectedYear.value));');
    expect(ranking).toContain("...(hcShown.value ? [{ key: 'std_hc' as const");
    expect(ranking).toContain('<DetailItem v-if="hcShown" :label="`${selectedYear.slice(2)}년 기준핸디`">');
  });
});
