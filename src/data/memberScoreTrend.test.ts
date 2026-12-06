import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 나의 기록의 최근 5년 스코어 타임라인(월 막대 + 연간 평균선)을 정적으로 점검한다.
const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');
const profile = readFileSync('src/pages/MyProfile.vue', 'utf-8');

describe('나의 기록 최근 5년 스코어', () => {
  it('본인 전 기간 성적 로더만 쓴다 (읽기 전용)', () => {
    expect(trend).toMatch(/loadMemberScores\(/);
    expect(trend).toMatch(/getMemberScores\(memberKey\.value\)/);
    expect(trend).not.toMatch(/\.(insert|update|upsert|delete|rpc)\(/);
  });
  it('참석하고 스코어가 있는 라운드만, 올해 이하 최근 5개 해', () => {
    expect(trend).toMatch(/!r\.attended \|\| r\.gross_over === null \|\| r\.gross_over <= 0/);
    expect(trend).toMatch(/year > thisYear/);
    expect(trend).toMatch(/const YEARS = 5/);
    expect(trend).toMatch(/\.slice\(-YEARS\)/);
  });
  it('세로축은 0 에서 시작하는 하나뿐이다', () => {
    expect(trend).toMatch(/const y = \(v: number\) => baseY - \(v \/ top\) \* plotH/);
    expect(trend.match(/const y = /g)?.length).toBe(1);
  });
  it('계열이 둘이라 범례를 둔다', () => {
    expect(trend).toContain('월 스코어');
    expect(trend).toContain('연간 평균');
  });
  it('데이터가 없어도 카드를 숨기지 않고 안내를 보인다', () => {
    expect(trend).not.toMatch(/<Card v-if/);
    expect(trend).toMatch(/:empty="groups\.length === 0"/);
  });
  it('나의 기록에서 로그인한 본인의 id 로 붙인다', () => {
    expect(profile).toMatch(/<MemberScoreTrend :member-id="currentMember\.id"/);
    expect(profile).not.toMatch(/MemberHandicapTrend/);
  });
});

describe('막대 선택 상세', () => {
  it('막대를 누르거나 Enter·Space 로 고르면 월·골프장·스코어를 보인다', () => {
    expect(trend).toMatch(/@click="toggle\(b\.ym\)"/);
    expect(trend).toMatch(/@keydown\.enter\.prevent="toggle\(b\.ym\)"/);
    expect(trend).toMatch(/selected\.month \}\}월/);
    expect(trend).toMatch(/selected\.course/);
    expect(trend).toMatch(/selected\.score/);
  });
  it('회원이 바뀌면 선택을 지운다', () => {
    expect(trend).toMatch(/watch\(memberKey, \(\) => \(selectedYm\.value = null\)\)/);
  });
});

describe('연도별 색', () => {
  it('색은 순서가 아니라 연도 값으로 정한다 (창이 밀려도 같은 해는 같은 색)', () => {
    expect(trend).toMatch(/const YEAR_COLORS = \['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'\]/);
    expect(trend).toMatch(/year % YEAR_COLORS\.length/);
    expect(trend).toMatch(/:fill="yearColor\(b\.year\)"/);
    expect(trend).toMatch(/:stroke="yearColor\(g\.year\)"/);
  });
});

describe('상세 줄 색', () => {
  it('연도 색은 연한 바탕·테두리로만, 글씨는 기본 진한 글씨', () => {
    expect(trend).toMatch(/backgroundColor: `\$\{yearColor\(selected\.year\)\}26`, borderColor: yearColor\(selected\.year\)/);
    expect(trend).toMatch(/leading-none text-foreground/);
  });
});
