import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 화면 가드(취소·월 전환·저장 확인)와 모바일 터치·글자 규칙을 소스에서 직접 확인하는 정적 테스트.
const table = readFileSync('src/components/MonthlyTable.vue', 'utf8');
const page = readFileSync('src/pages/Monthly.vue', 'utf8');
const detailButton = readFileSync('src/components/ui/RowDetailButton.vue', 'utf8');
const groupBadge = readFileSync('src/components/monthly/GroupBadge.vue', 'utf8');

describe('월간 기록 표 가드', () => {
  it('취소 버튼은 편집 모드면 항상 보이고 변경분이 있으면 폐기 확인을 거친다', () => {
    expect(table).not.toMatch(/v-if="isEditing && unlockReason !== null"/);
    expect(table).toMatch(/@click="requestCancel"/);
    expect(table).toContain('저장하지 않은 입력 있음. 취소하면 입력한 내용 삭제');
  });

  it('저장은 요약 확인을 거쳐 doSave 에서 내보낸다', () => {
    expect(table).toMatch(/onOk: doSave/);
    expect(table).toMatch(/명 참석/);
    expect(table).toMatch(/function doSave\(\)[\s\S]*emit\('save'/);
  });

  it('편집 중 다른 화면으로 가면 같은 확인 창으로 머물기·폐기를 묻는다', () => {
    expect(page).toMatch(/onBeforeRouteLeave\(\(to\) => \{[\s\S]*hasUnsaved\.value[\s\S]*leaveOpen\.value = true[\s\S]*return false/);
    expect(page).toContain('다른 화면으로 이동하면 입력한 내용 삭제');
    expect(page).toContain('이 화면에 머물기');
  });

  it('주소 ?month= 는 형식과 선택 가능 여부를 검사한다', () => {
    expect(page).toMatch(/MONTH_PATTERN = /);
    expect(page).toMatch(/isValidMonthQuery\(m\)\) requestMonth\(m\)/);
  });

  it('저장 검증에 걸리면 하단 줄에 대상 이름을 적고 첫 오류 칸으로 포커스한다', () => {
    expect(table).toMatch(/focusFirstInvalid\(\);\s*return;/);
    expect(table).toContain('input[aria-invalid="true"]');
    expect(table).toContain('스코어 범위 확인 필요: {{ namesBrief(invalidScoreNames) }}');
  });

  it('직접 지정 칸은 점선 테두리와 글자로 표시한다', () => {
    expect(table).toMatch(/manualGroups\[row\.member_id\] \? 'border-dashed border-foreground'/);
    expect(table).toMatch(/manualRanks\[row\.member_id\] \? 'border-dashed border-foreground'/);
    expect(table.match(/aria-hidden="true">직접 지정<\/span>/g)?.length).toBe(2);
  });

  it('잠금 해제로 편집 중이면 상태와 사유를 표제 아래에 보인다', () => {
    // v-if 로 내용과 함께 삽입되는 role=status 는 일부 낭독기가 읽지 않는다. 시각 안내로만 둔다.
    expect(table).toMatch(/v-if="isEditing && unlockReason"/);
    expect(table).not.toMatch(/v-if="isEditing && unlockReason"[^>]*role="status"/);
    expect(table).toContain('잠금 해제 중');
  });

  it('1등조 배지는 전경 토큰을 쓰고 저장 줄은 임의 그림자를 쓰지 않는다', () => {
    expect(table).not.toContain('text-white');
    expect(groupBadge).toContain('text-group-first-foreground');
    // 조 배지는 표·좁은 폭 결과 칸·상세 창이 같은 컴포넌트를 쓴다
    expect(table.match(/<GroupBadge /g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(table).not.toMatch(/shadow-\[/);
  });

  it('달 전환은 변경분이 있으면 requestMonth 에서 막고 새로고침은 beforeunload 로 경고한다', () => {
    expect(page).toMatch(/function requestMonth/);
    expect(page).toMatch(/beforeunload/);
    expect(page).toMatch(/v-model:selected-month="monthModel"/);
    expect(page).not.toMatch(/selectedMonth\.value = m;/);
    expect(table).toMatch(/emit\('dirty-change'/);
  });
});

describe('월간 기록 표 모바일 규칙', () => {
  it('표 글자는 모바일에서도 text-sm 이다', () => {
    expect(table).not.toContain('text-xs sm:text-sm');
  });

  it('이름·참석 버튼은 모바일 44px 이다', () => {
    // sm 이상(터치 태블릿 포함)은 RowDetailButton 과 같은 32px
    expect(table).toMatch(/ATTENDANCE_BUTTON_CLASS =\s*'[^']*min-h-11 sm:min-h-8/);
    expect(detailButton).toContain('sm:min-h-8');
    expect(detailButton).toContain('min-h-11');
  });

  it('좁은 폭 읽기 모드에서도 이름 아래 보조 줄에 당월·차월 핸디를 보인다', () => {
    expect(table).toMatch(/isEditing \? 'md:hidden' : 'sm:hidden'/);
    expect(table).toContain("당월 {{ row.app_hc ?? '산정 전' }}");
    // 차월 핸디가 없으면 '차월 -' 를 반복하지 않는다
    expect(table).toMatch(/v-if="miniNextHc\(row\) !== null"[\s\S]*차월 \{\{ miniNextHc\(row\) \}\}/);
    expect(table).not.toContain("차월 {{ miniNextHc(row) ?? '-' }}");
  });

  it('저장 실패 문구를 하단 고정 저장 줄에 별도 alert 노드로 보이고 평소 문구는 polite 영역이다', () => {
    expect(table).toMatch(/saveError\?: string \| null/);
    expect(table).toMatch(/v-if="props\.saveState === 'error'" role="alert"/);
    // 실패 사유 아래에 복구 경로(입력값 유지 · 다시 저장)를 적는다
    expect(table).toContain('입력값 그대로 유지 · 확인 후 다시 저장');
    expect(table).toMatch(/v-show="props\.saveState !== 'error'"[\s\S]*?aria-live="polite"/);
    expect(page).toContain(':save-error="saveError"');
  });

  it('편집 진입 때 저장된 조·시상이 자동 계산과 다르면 수동 지정으로 보존한다', () => {
    expect(table).toMatch(/function preserveStoredManual/);
    expect(table).toMatch(/function enterEdit\(\)[\s\S]*preserveStoredManual\(\)/);
  });

  it('표 위 NET 설명·이름 안내 문구는 두지 않는다', () => {
    expect(table).not.toContain('낮을수록 좋음');
    expect(table).not.toContain('이름을 누르면 숨은 열까지');
  });
});

describe('월간 툴바', () => {
  it('이전·다음 달 화살표 버튼은 없고 월은 선택 상자로만 바꾼다', () => {
    expect(table).not.toContain('aria-label="이전 달"');
    expect(table).not.toContain('aria-label="다음 달"');
    expect(page).toMatch(/set: \(v: string\) => requestMonth\(v\)/);
  });

  it('Winner·Medalist 는 읽기 모드에서 모바일에도 보이고 편집 모드에서만 숨는다', () => {
    expect(table).toMatch(/isEditing \? 'hidden sm:flex' : 'flex'/);
  });

  it('제목은 truncate 로 자르지 않고 줄바꿈한다', () => {
    expect(table).not.toMatch(/CardTitle as="h1"[^>]*truncate/);
  });
});

describe('월간 편집 흐름', () => {
  it('지난달 편집에도 참석 토글 열이 있고 스코어 입력은 참석으로, 불참은 스코어·조·시상을 지운다', () => {
    expect(table).toMatch(/v-if="isFutureMonth \|\| isEditing"/);
    expect(table).toMatch(/function setScore\([\s\S]*localAttendance\[memberId\] = true/);
    expect(table).toMatch(/function setPresent\([\s\S]*delete localScores\[memberId\]/);
    expect(table).toContain('참석·스코어 없음');
  });

  it('스코어 칸 Enter 는 다음 회원 칸으로 가고 음수 입력용 부호 버튼을 둔다', () => {
    expect(table).toMatch(/function onScoreKeydown/);
    expect(table).toContain("'data-score-input'");
    expect(table).toMatch(/function toggleSign/);
  });

  it('모임 날짜는 해당 월 안으로 제한하고 툴바 입력은 Input size="xs" 를 쓴다', () => {
    expect(table).toMatch(/:min="monthDateMin"/);
    expect(table).toMatch(/:max="monthDateMax"/);
    expect(table).not.toMatch(/<input[^>]*type="date"/);
  });

  it('달을 바꿔도 편집 모드로 자동 진입하지 않고 미래 달은 기록 입력 버튼을 보인다', () => {
    expect(table).not.toMatch(/watch\([\s\S]{0,400}enterEdit\(\)/);
    expect(table).toContain("isFutureMonth ? '기록 입력' : '수정'");
  });

  it('미래 달은 참석·미정·불참·미응답 4개 수를 보이고 미응답 먼저 정렬을 켤 수 있다', () => {
    expect(table).toContain('미응답 먼저');
    expect(table).toMatch(/unansweredFirst/);
  });

  it('내 상태 줄과 본인 행 강조가 있다', () => {
    expect(table).toContain('내 상태');
    expect(table).toContain('bg-row-self');
  });

  it('불참으로 바꾸며 지운 스코어·조·시상은 보관했다가 참석으로 켜면 되살리고, 보이는 글자로 알린다', () => {
    expect(table).toMatch(/function setPresent\([\s\S]*clearedOnAbsent\[memberId\] = \{/);
    expect(table).toMatch(/if \(present\) \{\s*restoreCleared\(memberId\)/);
    expect(table).toContain('보관 · 참석 시 복원');
    expect(table).toMatch(/:aria-describedby="clearedSummary\(row\.member_id\) \? `monthly-cleared-/);
    // hover 전용 title 경고는 쓰지 않는다
    expect(table).not.toContain("'불참으로 바꾸면 스코어·조·시상 삭제'");
    // 달 전환·취소 때 보관값도 버린다
    expect(table).toMatch(/function clearLocal\(\)[\s\S]*?delete clearedOnAbsent\[k\]/);
  });

  it('치른 달 참석 판정은 참석 또는 스코어 있음 하나로 헤더·내 상태·상세에 같이 쓴다', () => {
    expect(table).toMatch(/function isPresent\(row: MonthlyRow\): boolean \{\s*return row\.attended \|\| row\.score !== null;/);
    expect(table).toMatch(/if \(isPresent\(d\)\) attendedCount\+\+/);
    expect(table).toMatch(/return isPresent\(row\)\s*\? \{ text: '참석'/);
    expect(table).toContain('스코어 없음');
    expect(table).not.toMatch(/v-else-if="selfRow\.attended && selfRow\.score !== null"/);
  });

  it('읽기 모드에서도 스코어·Net·당월/차월 핸디 열 제목에 13px 부제가 있다', () => {
    expect(table).toMatch(/스코어<span class="block text-\[13px\][^"]*">오버파<\/span>/);
    expect(table).toContain('이달 적용');
    expect(table).toContain('다음 달 적용');
    expect(table).toContain('스코어−당월');
  });

  it('서버 저장 거절 사유를 개조식 + 다음 행동으로 바꾼다', () => {
    expect(page).toMatch(/function describeSaveError/);
    expect(page).toContain('직전 달 결과 저장 후 다시 저장');
    expect(page).toMatch(/saveError\.value = describeSaveError\(err\)/);
  });

  it('월 선택의 비활성 사유와 저장 토스트 문구', () => {
    expect(page).toMatch(/disabledReason: .*'기록 없음'/);
    expect(page).toMatch(/참석 \$\{[^}]+\}명 · 스코어 \$\{[^}]+\}명/);
  });
});
