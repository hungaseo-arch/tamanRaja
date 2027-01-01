import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 12월 핸디가 다음 해 1월로 이월되면 그 해가 연도 목록에 먼저 생긴다.
// 나의 기록은 경기가 없는 미래 해를 기본으로 열면 안 된다.
const vue = readFileSync('src/pages/MyProfile.vue', 'utf-8');

describe('나의 기록 기본 연도', () => {
  it('연간 랭킹과 같은 기본 연도(getDefaultRankingYear), 목록에 없으면 올해 이하 최신 해', () => {
    expect(vue).toMatch(/const ranking = getDefaultRankingYear\(\);/);
    expect(vue).toMatch(/if \(years\.includes\(ranking\)\) return ranking;/);
    expect(vue).toMatch(/years\.find\(\(y\) => y <= nowYM\.slice\(0, 4\)\)/);
    expect(vue).not.toMatch(/historyYear\.value = years\[0\]/);
  });
  it('결과가 늦게 도착해도 사용자가 고르기 전이면 기본 연도를 다시 맞춘다', () => {
    expect(vue).toMatch(/\[availableYears\.value, MEETING_RESULTS\.length, queryYear\.value\] as const/);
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
    expect(ranking).toMatch(/if \(!rankable\.value\) return map;/);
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
    expect(vue).toMatch(/resolveHandicap\(String\(memberId\), nowYM\)/);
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
    expect(ranking).toContain('열 제목 정렬은 보기 순서만 변경');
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
  it('1등조 배지는 월간 기록과 같은 group-first 토큰', () => {
    expect(vue).toMatch(/bg-group-first text-group-first-foreground/);
    expect(vue).not.toMatch(/'1등조' \? 'default'/);
  });
});


describe('경계·실패 상태 (re3)', () => {
  const ranking = readFileSync('src/pages/YearlyRanking.vue', 'utf-8');
  it('랭킹 RPC 가 실패하면 골격 로딩에 멈추지 않고 오류·다시 시도가 보인다', () => {
    const pending = ranking.slice(ranking.indexOf('const rankingPending'), ranking.indexOf('const rankingError'));
    expect(pending).toMatch(/!hasYearlySummary\(selectedYear\.value\) && !yearlyRankingError\.value/);
    expect(ranking).toMatch(/:loading="rankingPending"/);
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
    expect(vue).toMatch(/avgNet: server \? serverNet : localNet/);
  });
  it('순위 규칙은 참석 기준 한 줄 + 접기', () => {
    expect(ranking).toMatch(/<details[^>]*>/);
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
