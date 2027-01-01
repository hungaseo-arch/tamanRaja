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
  it('나의 기록에서 로그인한 본인의 id 로 붙인다 (연도 선택과 무관해 연도별 표 뒤)', () => {
    expect(profile.indexOf('<MemberScoreTrend')).toBeGreaterThan(profile.indexOf('월별 참석·핸디·스코어 기록'));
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
  it('색은 index.css 토큰(--year-0..4)에서, 연도 값으로 고른다 (창이 밀려도 같은 해는 같은 색)', () => {
    expect(trend).not.toMatch(/#[0-9a-fA-F]{6}/);
    expect(trend).toMatch(/var\(--year-\$\{yearIndex\(year\)\}\)/);
    expect(trend).toMatch(/year % YEAR_TOKENS/);
    expect(trend).toMatch(/:fill="yearColor\(b\.year\)"/);
  });
  it('막대를 흐리게 하지 않는다 (그래픽 대비 3:1 유지)', () => {
    expect(trend).not.toMatch(/opacity-(30|50|70|80)/);
  });
});

describe('상세 줄 색', () => {
  it('연도 색은 연한 바탕(color-mix 15%)·테두리로만, 글씨는 기본 진한 글씨', () => {
    expect(trend).toMatch(/color-mix\(in oklab, \$\{yearColor\(year\)\} 15%, transparent\)/);
    expect(trend).toMatch(/backgroundColor: yearTint\(selected\.year\), borderColor: yearColor\(selected\.year\)/);
    expect(trend).toMatch(/leading-tight text-foreground/);
  });
});

describe('막대 접근성', () => {
  it('막대 누름 폭 32px 이상을 보장하고 넘치면 옆으로 민다', () => {
    expect(trend).toMatch(/const MIN_SLOT = 32/);
    expect(trend).toMatch(/n \* MIN_SLOT/);
    expect(trend).toMatch(/overflow-x-auto/);
  });
  it('그래프는 Tab 한 번, 좌우 화살표로 막대 이동 (roving)', () => {
    expect(trend).toMatch(/nextRovingIndex\(/);
    expect(trend).toMatch(/:tabindex="tabYm === b\.ym \? 0 : -1"/);
  });
  it('포커스·선택은 윤곽선으로 보인다', () => {
    expect(trend).toMatch(/group-focus-visible:opacity-100/);
    expect(trend).toMatch(/selectedYm === b\.ym \? 'stroke-foreground'/);
  });
  it('고른 뒤에는 44px 앞뒤 버튼으로 라운드를 옮긴다', () => {
    expect(trend).toMatch(/aria-label="이전 라운드"/);
    expect(trend).toMatch(/aria-label="다음 라운드"/);
    expect(trend).toMatch(/size="icon"/);
  });
  it('막대가 길수록 나쁜 지표라 "낮을수록 좋음"을 제목에 적는다', () => {
    expect(trend).toContain('낮을수록 좋음');
  });
  it('그래프 글자는 13px 이상', () => {
    expect(trend).not.toMatch(/text-\[(7|8|9|10|11|12)(\.\d+)?px\]/);
    expect(trend).not.toMatch(/text-xs/);
  });
});
