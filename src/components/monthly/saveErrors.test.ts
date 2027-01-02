import { describe, expect, it } from 'vitest';
import { attendedNoScore, droppedScores, hasDangerLine, rankHeldByOther, scoreRangeText, summarizeNotices } from './saveErrors';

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

describe('rankHeldByOther: 시상 복원 판정·미복원 안내 공용 조건', () => {
  it('되살리려던 시상을 다른 회원이 직접 지정으로 갖고 있으면 참', () => {
    expect(rankHeldByOther('a', 'Winner', { b: 'Winner' }, { b: true })).toBe(true);
  });

  it('다른 회원의 시상이 자동 계산이면 거짓(직접 지정이 밀어냄)', () => {
    expect(rankHeldByOther('a', 'Winner', { b: 'Winner' }, {})).toBe(false);
  });

  it('그 회원의 시상이 풀리면(다른 시상·빈 값) 거짓', () => {
    expect(rankHeldByOther('a', 'Winner', { b: 'Medalist' }, { b: true })).toBe(false);
    expect(rankHeldByOther('a', 'Winner', { b: '' }, { b: true })).toBe(false);
  });

  it('본인 시상이거나 기록이 없으면 거짓', () => {
    expect(rankHeldByOther('a', 'Winner', { a: 'Winner' }, { a: true })).toBe(false);
    expect(rankHeldByOther('a', undefined, { b: 'Winner' }, { b: true })).toBe(false);
  });
});

describe('attendedNoScore: 참석·스코어 없음', () => {
  it('스코어를 한 명도 넣지 않았으면 빈 목록', () => {
    expect(attendedNoScore([row('a', null)], {}, { a: true })).toEqual([]);
  });

  it('참석인데 스코어가 없는 새 회원만 센다', () => {
    expect(attendedNoScore([row('a', null), row('b', null)], { b: '3' }, { a: true, b: true })).toEqual(['A']);
  });

  it('서버 스코어를 지운 회원은 스코어 삭제 쪽에만 세고 여기서 뺀다', () => {
    const rows = [row('a', 5), row('b', null)];
    const scores = { b: '3' };
    const att = { a: true, b: true };
    expect(attendedNoScore(rows, scores, att)).toEqual([]);
    expect(droppedScores(rows, scores, att).map((d) => d.memberId)).toEqual(['a']);
  });
});

describe('summarizeNotices', () => {
  it('1건은 그대로, 여러 건은 첫 건 + 외 N건, full 은 전체', () => {
    expect(summarizeNotices([])).toEqual({ brief: '', full: '' });
    expect(summarizeNotices(['가'])).toEqual({ brief: '가', full: '가' });
    expect(summarizeNotices(['가', '나'])).toEqual({ brief: '가 외 1건', full: '가 · 나' });
  });
});

describe('scoreRangeText', () => {
  it('개조식 한 벌', () => {
    expect(scoreRangeText(-20, 60, ['A', 'B'])).toBe('스코어 범위 오류(오버파 -20~60 정수, 총타수 아님): A, B');
  });
});

describe('mapSaveError 복구 경로', () => {
  it('최신 기록과 다른 거절은 화면 안 불러오기(reload), 권한은 relogin, 입력 문제는 retry', async () => {
    const { mapSaveError } = await import('./saveErrors');
    expect(mapSaveError('회원 행이 비었거나 중복되었거나 없는 회원입니다.')?.recovery).toBe('reload');
    expect(mapSaveError('Host 지정이 결과 표와 맞지 않습니다.')?.recovery).toBe('reload');
    expect(mapSaveError('이 달의 기록을 저장할 권한이 없습니다.')?.recovery).toBe('relogin');
    expect(mapSaveError('Host 는 한 명만 지정할 수 있습니다.')?.recovery).toBe('retry');
    expect(mapSaveError('알 수 없는 오류')).toBeNull();
  });
});
