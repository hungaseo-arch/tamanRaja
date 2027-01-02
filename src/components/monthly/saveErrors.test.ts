import { describe, expect, it } from 'vitest';
import { droppedScores, hasDangerLine, rankHeldByOther } from './saveErrors';

const row = (member_id: string, score: number | null) => ({ member_id, member_name: member_id.toUpperCase(), score });

describe('droppedScores: 서버에 저장된 스코어가 실제로 지워지는 회원', () => {
  it('서버 스코어가 있는데 불참 전환해 비운 회원은 불참 전환으로 센다', () => {
    expect(droppedScores([row('a', 5)], {}, { a: false })).toEqual([{ memberId: 'a', name: 'A', reason: '불참 전환' }]);
  });

  it('참석인 채 스코어 칸만 지운 회원은 스코어 지움으로 센다', () => {
    expect(droppedScores([row('a', 5)], { a: '  ' }, { a: true })).toEqual([{ memberId: 'a', name: 'A', reason: '스코어 지움' }]);
  });

  it('새로 입력만 하고 저장하지 않은 스코어를 불참으로 비운 것은 삭제가 아니다', () => {
    // 서버 score 가 null 이면 보관 중인 새 입력이 있어도 세지 않는다
    expect(droppedScores([row('a', null)], {}, { a: false })).toEqual([]);
  });

  it('서버 스코어를 다른 값으로 바꾼 회원은 삭제가 아니다', () => {
    expect(droppedScores([row('a', 5), row('b', 3)], { a: '7', b: '3' }, { a: true, b: true })).toEqual([]);
  });
});

describe('hasDangerLine', () => {
  it('danger 줄이 있을 때만 참', () => {
    expect(hasDangerLine(['저장', '3명 참석'])).toBe(false);
    expect(hasDangerLine(['저장', { text: '저장 시 스코어 삭제 1명: A(불참 전환)', danger: true }])).toBe(true);
  });
});

describe('rankHeldByOther: 시상 미복원 안내 표시 조건', () => {
  it('되살리려던 시상이 지금 다른 회원에게 있으면 참', () => {
    expect(rankHeldByOther('a', 'Winner', { b: 'Winner' })).toBe(true);
  });

  it('그 회원의 시상이 풀리면(다른 시상·빈 값) 거짓', () => {
    expect(rankHeldByOther('a', 'Winner', { b: 'Medalist' })).toBe(false);
    expect(rankHeldByOther('a', 'Winner', { b: '' })).toBe(false);
  });

  it('자동 계산으로 본인에게 돌아오면 거짓, 기록이 없으면 거짓', () => {
    expect(rankHeldByOther('a', 'Winner', { a: 'Winner' })).toBe(false);
    expect(rankHeldByOther('a', undefined, { b: 'Winner' })).toBe(false);
  });
});
