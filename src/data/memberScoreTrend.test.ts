import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 나의 기록의 최근 5년 연간 평균 스코어가 본인 행만 읽고, 쓰기 없이 화면에만 쓰이는지 정적으로 점검한다.
const trend = readFileSync('src/components/MemberScoreTrend.vue', 'utf-8');
const profile = readFileSync('src/pages/MyProfile.vue', 'utf-8');

describe('나의 기록 최근 5년 연간 평균 스코어', () => {
  it('v_member_stats 에서 본인(member_id) 연도별 행만 연도순으로 읽는다', () => {
    expect(trend).toMatch(/\.from\('v_member_stats'\)/);
    expect(trend).toMatch(/\.eq\('member_id', id\)/);
    expect(trend).toMatch(/\.not\('year', 'is', null\)/);
    expect(trend).toMatch(/\.order\('year', \{ ascending: true \}\)/);
  });
  it('올해 이하·점수 있는 해 중 최근 5개 해만 그린다', () => {
    expect(trend).toMatch(/const YEARS = 5/);
    expect(trend).toMatch(/r\.year <= thisYear && r\.rounds > 0/);
    expect(trend).toMatch(/\.slice\(-YEARS\)/);
  });
  it('회원 ID 를 정수로 읽지 못하면 조회하지 않는다', () => {
    expect(trend).toMatch(/Number\.isInteger\(id\)/);
  });
  it('읽기 전용이다 (insert·update·delete·rpc 없음)', () => {
    expect(trend).not.toMatch(/\.(insert|update|upsert|delete|rpc)\(/);
  });
  it('데이터가 없어도 카드를 숨기지 않고 안내를 보인다', () => {
    expect(trend).not.toMatch(/<Card v-if/);
    expect(trend).toMatch(/:empty="rows\.length === 0"/);
  });
  it('나의 기록에서 로그인한 본인의 id 로 붙이고, 기준핸디 추이는 빠진다', () => {
    expect(profile).toMatch(/<MemberScoreTrend :member-id="currentMember\.id"/);
    expect(profile).not.toMatch(/MemberHandicapTrend/);
  });
});
