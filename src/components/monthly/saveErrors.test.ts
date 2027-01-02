import { describe, expect, it } from 'vitest';
import { attendedNoScore, changedScores, droppedScores, hasDangerLine, missingHcText, prevMonthLabel, rankHeldByOther, SAVE_RECOVERY_TEXT, scoreRangeText, summarizeNotices } from './saveErrors';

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
    expect(hasDangerLine(['저장', { text: '주의', section: true }])).toBe(false);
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

describe('missingHcText: 당월 핸디 없는 회원 안내', () => {
  it('전원 해당이면 이름 없이 원인 한 줄로 묶는다', () => {
    const r = missingHcText(['홍길동', '김철수', '이영희'], 3, '2026년 12월');
    expect(r.all).toBe(true);
    expect(r.text).toBe('저장 불가 · 당월 핸디 산정 전(전원 3명) · 2026년 12월 결과 저장 뒤 자동 산정');
    expect(r.text).not.toContain('홍길동');
    expect(r.bar).toBe('2026년 12월 결과 저장 전 · 저장 불가');
  });

  it('일부만 해당이면 이름을 적는다', () => {
    const r = missingHcText(['가'], 3, '2026년 12월');
    expect(r.all).toBe(false);
    expect(r.text).toContain('1명(가)');
  });

  it('해당 없으면 빈 문구', () => {
    expect(missingHcText([], 3, '2026년 12월')).toEqual({ text: '', bar: '', all: false });
  });

  it('직전 달 표기는 1월이면 전년 12월', () => {
    expect(prevMonthLabel('2027-01')).toBe('2026년 12월');
    expect(prevMonthLabel('2027-05')).toBe('2027년 4월');
    expect(prevMonthLabel('bad')).toBe('직전 달');
  });
});

describe('복구 안내는 위치가 아니라 버튼 이름으로 가리킨다', () => {
  it("'아래 버튼' 표현 없음, 재로그인은 로그인 위치 명시", () => {
    expect(Object.values(SAVE_RECOVERY_TEXT).join(' ')).not.toContain('아래 버튼');
    expect(SAVE_RECOVERY_TEXT.relogin).toContain('화면 위 계정(로그인) 버튼');
  });
});

describe('changedScores: 서버 스코어가 바뀌는 회원(이전→새 값)', () => {
  it('값이 바뀐 회원만 이름·이전→새 값으로 적는다', () => {
    expect(changedScores([row('a', 80), row('b', 90), row('c', null)], { a: '82', b: '90', c: '85' })).toEqual(['A 80→82']);
  });

  it('비운 칸·숫자가 아닌 입력은 적지 않는다(삭제는 droppedScores 가 맡음)', () => {
    expect(changedScores([row('a', 80), row('b', 90)], { a: ' ', b: 'x' })).toEqual([]);
  });
});
