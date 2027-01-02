// 월간 기록 수정 기한 규칙의 단일 출처. 모임일 + EDIT_GRACE_DAYS 일 23:59:59.999 까지.
// 페이지의 차단 판정(Monthly.vue isPastDeadline·deadlineBlock)과 표 안내 문구(MonthlyTable.vue
// editRuleNote·핸디 규칙 창)가 모두 여기서 가져간다. 한쪽만 바꾸면 차단 날짜와 안내 날짜가 어긋난다.
// 서버(save_meeting_results)는 이 기한을 보지 않는다(알려진 과제: 서버 기한 검증).

export const EDIT_GRACE_DAYS = 3;

/** 모임일(YYYY-MM-DD)의 수정 기한 마지막 순간. 날짜가 없거나 잘못되면 null. */
export function editDeadlineOf(meetingDate: string | null | undefined): Date | null {
  if (!meetingDate) return null;
  const d = new Date(`${meetingDate}T00:00:00`);
  if (isNaN(d.getTime())) return null;
  d.setDate(d.getDate() + EDIT_GRACE_DAYS);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** 기한이 지났는지. 모임일이 없으면 지난 것으로 본다(편집 근거 없음). */
export function isPastEditDeadline(meetingDate: string | null | undefined, at: Date): boolean {
  const deadline = editDeadlineOf(meetingDate);
  return deadline === null || at > deadline;
}

/** 화면 표기용 'M월 D일'. 날짜가 없으면 빈 문자열. */
export function editDeadlineLabel(meetingDate: string | null | undefined): string {
  const d = editDeadlineOf(meetingDate);
  return d ? `${d.getMonth() + 1}월 ${d.getDate()}일` : '';
}

/**
 * 모임일이 지났는데(오늘 날짜 > 모임일) 결과가 아직 없는 달인지.
 * 결과 유무(hasResults)는 부모가 판정한다(스코어가 하나라도 있으면 치른 달).
 * 모임일 당일은 아직 라운드 중일 수 있어 포함하지 않는다.
 */
export function isAwaitingResults(meetingDate: string | null | undefined, hasResults: boolean, at: Date): boolean {
  if (hasResults || !meetingDate) return false;
  const day = new Date(`${meetingDate}T00:00:00`);
  if (isNaN(day.getTime())) return false;
  day.setHours(23, 59, 59, 999);
  return at > day;
}
