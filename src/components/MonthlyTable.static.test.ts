import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mapSaveErrorText } from './monthly/saveErrors';

// 화면 가드(취소·월 전환·저장 확인)와 모바일 터치·글자 규칙을 소스에서 직접 확인하는 정적 테스트.
const table = readFileSync('src/components/MonthlyTable.vue', 'utf8');
const page = readFileSync('src/pages/Monthly.vue', 'utf8');
const detailButton = readFileSync('src/components/ui/RowDetailButton.vue', 'utf8');
const groupBadge = readFileSync('src/components/ui/GroupBadge.vue', 'utf8');
const panel = readFileSync('src/components/AttendancePanel.vue', 'utf8');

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
    expect(table).toContain('스코어 범위 오류<span aria-hidden="true">: {{ namesBrief(invalidScoreNames) }}</span>');
  });

  it('직접 지정 칸은 점선 테두리와 글자로 표시한다', () => {
    expect(table).toMatch(/manualGroups\[row\.member_id\] \? 'border-dashed border-foreground'/);
    expect(table).toMatch(/manualRanks\[row\.member_id\] \? 'border-dashed border-foreground'/);
    expect(table.match(/aria-hidden="true">직접 지정<\/span>/g)?.length).toBe(2);
    // 이동으로 비운 칸은 '직접 지정'과 다른 글자로 가른다
    expect(table).toContain('aria-hidden="true">이동으로 비움</span>');
  });

  it('잠금 해제로 편집 중이면 상태와 사유를 표제 아래에 보인다', () => {
    // v-if 로 내용과 함께 삽입되는 role=status 는 일부 낭독기가 읽지 않는다. 시각 안내로만 둔다.
    expect(table).toMatch(/v-if="isEditing && \(unlockReason \|\| manualCount > 0\)"/);
    expect(table).toMatch(/<p v-if="unlockReason" class="m-0 flex min-w-0 items-start gap-1\.5">/);
    expect(table).not.toMatch(/v-if="(isEditing && )?\(?unlockReason[^"]*"[^>]*role="status"/);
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
    // md 이상은 RowDetailButton(compact-below="md")과 같은 32px. 가로 휴대폰(640~767px)은 둘 다 44px
    expect(table).toMatch(/ATTENDANCE_BUTTON_CLASS =\s*'[^']*-my-2 md:my-0[^']*min-h-11 md:min-h-8/);
    expect(table).toMatch(/compact-below="md" :class="compact \? '-my-2 md:my-0'/);
    expect(table).not.toMatch(/-my-2 sm:my-0/);
    expect(detailButton).toContain('md:min-h-8');
    expect(detailButton).toContain('min-h-11');
  });

  it('좁은 폭 읽기 모드에서도 이름 아래 보조 줄에 당월·차월 핸디를 보인다', () => {
    // 편집 중에도 sm 기준. 바깥이 md 라면 sm~md 에서 내용 없는 빈 줄(mt-0.5)만 남는다.
    expect(table).toContain('class="block text-sm font-normal font-mono leading-tight text-muted-foreground mt-0.5 sm:hidden"');
    expect(table).not.toMatch(/isEditing \? 'md:hidden' : 'sm:hidden'/);
    expect(table).toContain("당월 {{ row.app_hc ?? '산정 전' }}");
    // 차월 핸디가 없으면 '차월 -' 를 반복하지 않는다
    expect(table).toMatch(/v-if="miniNextHc\(row\) !== null"[\s\S]*차월 \{\{ miniNextHc\(row\) \}\}/);
    expect(table).not.toContain("차월 {{ miniNextHc(row) ?? '-' }}");
  });

  it('저장 실패 문구를 하단 고정 저장 줄에 별도 alert 노드로 보이고 평소 문구는 polite 영역이다', () => {
    expect(table).toMatch(/saveError\?: string \| null/);
    expect(table).toContain('<div role="alert" aria-atomic="true" class="m-0 min-w-0 flex-1 empty:sr-only">');
    expect(table).toContain(`<template v-if="props.saveState === 'error' && !errorStale">`);
    // 실패 사유 아래에 복구 경로를 적는다(복구 경로별 한 벌, monthly/saveErrors.ts)
    expect(table).toContain("SAVE_RECOVERY_TEXT[props.saveRecovery ?? 'retry']");
    expect(table).toMatch(/v-show="props\.saveState !== 'error' \|\| errorStale"[\s\S]*?aria-live="polite"/);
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
    expect(table).toContain(':aria-describedby="attendanceDescribedBy(row)"');
    expect(table).toContain("attendanceNote(row.member_id) ? `monthly-cleared-${row.member_id}` : ''");
    // 칸 아래는 짧게. 저장 시 삭제는 하단 저장 줄 한 줄로 옮긴다
    expect(table).not.toContain('참석 시 복원 · 저장 시 삭제');
    expect(table).toContain('`저장 시 스코어 삭제 ${droppedScoreList.value.length}명`');
    // 저장 줄 주의는 한 줄(가장 중요한 1건 + 외 N건)로 모은다
    expect(table.match(/class="m-0 text-warning-text"/g)?.length).toBe(1);
    // hover 전용 title 경고는 쓰지 않는다
    expect(table).not.toContain("'불참으로 바꾸면 스코어·조·시상 삭제'");
    // 달 전환·취소 때 보관값도 버린다
    expect(table).toMatch(/function clearLocal\(\)[\s\S]*?delete clearedOnAbsent\[k\]/);
  });

  it('치른 달 참석 판정은 참석 또는 스코어 있음 하나로 헤더·내 상태·상세에 같이 쓴다', () => {
    expect(table).toMatch(/function isPresent\(row: MonthlyRow\): boolean \{\s*return row\.attended \|\| row\.score !== null;/);
    // 읽기 모드는 isPresent, 편집 중에는 같은 규칙을 저장될 값(참석 토글·스코어 칸)에 적용한다.
    expect(table).toMatch(/isEditing\.value \? localAttendance\[d\.member_id\] === true \|\| hasScore : isPresent\(d\)/);
    expect(table).toMatch(/if \(present\) attendedCount\+\+/);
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
    expect(page).toMatch(/mapSaveError\(text\) \?\? \{ text, recovery: 'retry' \}/);
    expect(page).toMatch(/const mapped = describeSaveError\(err\);\s*saveError\.value = mapped\.text;\s*saveRecovery\.value = mapped\.recovery;/);
  });

  // 서버 문장(supabase/migrations/20261021000300_p8_save_meeting_results.sql) 그대로 넣어 규칙마다 고정한다.
  // 서버 문구가 바뀌어 규칙이 빗나가면 여기서 먼저 깨진다(조용히 원문 노출로 후퇴하지 않게).
  it.each([
    ['연월 형식이 올바르지 않습니다.', '조회 중인 달 정보 오류 · 최신 기록 불러온 뒤 다시 저장'],
    ['경기일을 입력해 주세요.', '모임일 없음 · 모임일 입력 후 다시 저장'],
    ['이 달의 기록을 저장할 권한이 없습니다. (관리자 또는 전월 Host)', '저장 권한 없음(관리자·전월 Host 한정) · 로그인 계정 확인 필요'],
    ['저장할 회원 행이 없습니다.', '저장할 회원 없음 · 최신 기록 불러온 뒤 다시 저장'],
    ['스코어는 -10~99 사이의 정수여야 합니다 — 홍길동(150)', '스코어 범위 오류(-10~99 정수) · 확인할 회원 홍길동(150)'],
    ['회원 행이 비었거나 중복되었거나 없는 회원입니다.', '회원 목록이 최신과 다름 · 최신 기록 불러온 뒤 다시 저장'],
    ['조는 1등조·2등조 중 하나여야 합니다.', '결과조 값 오류 · 1등조·2등조 중 선택 후 다시 저장'],
    ['시상은 Winner·Medalist·Host 중 하나여야 합니다.', '시상 값 오류 · Winner·Medalist·Host 중 선택 후 다시 저장'],
    ['conflicting key value violates exclusion constraint "meeting_results_single_award"', 'Winner·Medalist 중복 · 월 1명만 남긴 뒤 다시 저장'],
    ['Host 는 한 명만 지정할 수 있습니다.', 'Host 중복 지정 · 한 명만 남긴 뒤 다시 저장'],
    ['Host 지정이 결과 표와 맞지 않습니다. 새로고침 후 다시 저장해 주세요.', 'Host 지정이 최신 기록과 다름 · 최신 기록 불러온 뒤 다시 저장'],
    ['당월 핸디가 없는 회원이 있어 저장할 수 없습니다 — 홍길동, 김철수. 직전 달 결과가 저장되면 당월 핸디가 생깁니다.', '당월 핸디 없는 회원(홍길동, 김철수) · 직전 달 결과 저장 후 다시 저장'],
  ])('서버 거절 사유 %s 를 사용자 문구로 바꾼다', (server, expected) => {
    expect(mapSaveErrorText(server)).toBe(expected);
  });

  it('규칙에 없는 서버 문구는 null 이라 원문을 그대로 쓴다', () => {
    expect(mapSaveErrorText('알 수 없는 오류')).toBeNull();
  });

  it('월 선택의 비활성 사유와 저장 토스트 문구', () => {
    expect(page).toMatch(/disabledReason: .*'기록 없음'/);
    expect(page).toMatch(/참석 \$\{[^}]+\}명 · 스코어 \$\{[^}]+\}명/);
  });
});

describe('월간 기록 re4 P3 정리', () => {
  it('참석 선택 칸 포커스 링은 offset 2px', () => {
    expect(panel).toContain('focus-visible:ring-offset-2');
    expect(panel).not.toContain('ring-offset-1');
  });

  it('스코어가 지워지는 저장은 확인 버튼 문구도 바꾼다(색만으로 구분하지 않음)', () => {
    expect(table).toMatch(/destructive: hasDelete,\s*okLabel: hasDelete \? '삭제 포함 저장' : '저장'/);
  });

  it('참석으로 되돌렸는데 시상을 못 되살리면 참석 칸 아래에 적는다', () => {
    expect(table).toMatch(/else if \(c\.manualRank && c\.rank && rankTaken\) \{\s*rankNotRestored\[memberId\] = c\.rank/);
    expect(table).toContain("'시상 미복원 · 다른 회원 지정됨'");
    expect(table).toMatch(/function clearLocal\(\)[\s\S]*?delete rankNotRestored\[k\]/);
  });

  it('읽기 셀의 참석 판정은 isPresent 하나로 쓴다', () => {
    expect(table).not.toMatch(/v-else-if="(!isEditing && )?row\.attended && row\.(score|net_score) !== null"/);
    // 스코어가 있으면 곧 참석이라 isPresent 와 겹치는 조건을 두지 않는다
    expect(table).not.toMatch(/isPresent\(row\) && row\.(score|net_score) !== null/);
    expect(table).toMatch(/v-else-if="row\.score !== null">\{\{ row\.score \}\}/);
    expect(table).toMatch(/v-else-if="row\.net_score !== null"/);
  });

  it('재조회 실패는 저장 토스트 한 번으로 알리고, 배너 문구는 버튼 설명으로 이어 둔다', () => {
    // 토스트(항상 있는 live 영역)와 sr-only status 가 같은 내용을 두 번 읽지 않는다
    expect(page).not.toMatch(/role="status" class="sr-only">\{\{ reloadFailed/);
    expect(page).toMatch(/<Alert\s+v-if="reloadFailed"\s+role="none"/);
    // 다음 행동 용어는 배너 버튼과 같은 '다시 불러오기'
    expect(page).toContain("reloadFailed.value ? ' · 표가 이전 값일 수 있음 · 다시 불러오기 필요' : ''");
    expect(page).not.toContain('· 새로고침\'');
    // 배너 문구는 낭독기에서 숨기지 않고 버튼 aria-describedby 로 연결한다
    expect(page).toContain('<span id="monthly-reload-failed" class="min-w-0 flex-1">{{ RELOAD_FAILED_TEXT }}</span>');
    expect(page).toContain('aria-describedby="monthly-reload-failed"');
  });

  it('모바일 편집 표 높이는 고정 상수가 아니라 저장 줄 실측 높이를 뺀다', () => {
    expect(table).not.toContain('100dvh-13rem');
    expect(table).toContain("'max-h-(--monthly-table-max-h)'");
    expect(table).toMatch(/useResizeObserver\(saveBarEl/);
    expect(table).toMatch(/ref="saveBarEl"/);
  });
});

describe('월간 기록 re5 P3 정리', () => {
  it('표 칸 버튼(참석 토글·± 부호)은 Button size="cell" 을 쓰고 높이를 직접 쓰지 않는다', () => {
    expect(table).not.toContain('h-11 sm:h-7');
    expect(table.match(/<Button\s+size="cell"\s+variant="outline"/g)?.length).toBe(2);
    // 참석 토글 접근 이름: aria-pressed 없이 sr-only 이름 + 보이는 참석/불참
    const toggle = table.match(/<Button\s+size="cell"\s+variant="outline"\s+:aria-describedby="attendanceDescribedBy\(row\)"[\s\S]*?<\/Button>/)?.[0] ?? '';
    expect(toggle).not.toBe('');
    expect(toggle).not.toContain('aria-pressed');
    expect(table).toContain('<span class="sr-only">{{ row.member_name }} 참석 여부 </span>');
    expect(table).toMatch(/ATTENDANCE_TOGGLE_ON_CLASS = `[^`]*border-primary bg-primary\/10 text-primary-strong/);
    expect(table).toMatch(/ATTENDANCE_TOGGLE_OFF_CLASS = `[^`]*font-normal text-muted-foreground/);
  });

  it('저장 줄과 확인 창의 스코어 삭제 인원은 같은 목록(서버 저장값 기준)을 쓴다', () => {
    expect(table).not.toContain('heldScoreCount');
    expect(table).toMatch(/const droppedScoreList = computed\(\(\) => droppedScores\(/);
    expect(table).toMatch(/function droppedScoreNames\(\): string\[\] \{\s*return droppedScoreList\.value/);
  });

  it('시상 미복원 안내는 지금 상태로 판정하고, 생길 때 상주 live 영역으로 한 번 알린다', () => {
    expect(table).toMatch(/if \(rankHeldByOther\(memberId, rankNotRestored\[memberId\], localRanks, manualRanks\)\)/);
    expect(table).toContain('<p role="status" class="sr-only">{{ liveNote }}</p>');
    expect(table).toMatch(/rankNotRestored\[memberId\] = c\.rank;[\s\S]{0,200}announce\(/);
  });

  it('삭제 포함 저장 판정은 줄 모양이 아니라 danger 뜻으로 한다', () => {
    expect(table).toContain('const hasDelete = hasDangerLine(lines);');
    expect(table).not.toMatch(/typeof l !== 'string'\)/);
  });
});

describe('월간 기록 re6 P3 정리', () => {
  it('상세 창 차월 핸디·스코어·Net·연간 순위는 표 읽기 칸과 같이 스코어 유무만 본다', () => {
    expect(table).not.toMatch(/detailRow\.attended/);
    expect(table).toContain('v-if="detailRow.score !== null && detailRow.next_hc !== null"');
    expect(table).toContain('<span v-if="detailRow.score !== null" class="font-mono">{{ detailRow.score }}</span>');
    expect(table).toContain('v-if="detailRow.net_score !== null"');
    expect(table).toContain('v-if="detailRow.score !== null && (detailRow.yearly_rank !== null || isYearlyExcluded(detailRow))"');
  });

  it('"나" 배지는 한 상수 클래스를 두 곳이 같이 쓴다', () => {
    expect(table.match(/>나<\/span>/g)?.length).toBe(2);
    expect(table.match(/SELF_BADGE_CLASS/g)?.length).toBe(3);
    expect(table).not.toMatch(/class="[^"]*border-primary px-1 text-\[13px\][^"]*">나</);
  });

  it('저장 줄 주의는 1건 + 외 N건을 보이고 낭독은 전체 문장을 읽는다', () => {
    expect(table).toContain('<span aria-hidden="true">{{ saveBarNotice.brief }}</span>');
    expect(table).toContain('<span class="sr-only">{{ saveBarNotice.full }}</span>');
  });

  it('스코어 범위 오류 문구는 힌트와 저장 시도 뒤가 같은 한 벌이다', () => {
    expect(table).toContain('{{ scoreHintText }}');
    expect(table).not.toContain('사이 정수 입력 필요');
    expect(table).not.toContain('정수만 가능');
  });

  it('시상 복원 판정과 미복원 안내가 같은 함수를 쓴다', () => {
    expect(table).toContain('const rankTaken = rankHeldByOther(memberId, c.rank, localRanks, manualRanks);');
  });
});

describe('re7 월간 P1·P2', () => {
  it('기한 판정은 고정 상수가 아니라 시계(now)로 다시 계산하고 저장 직전에 한 번 더 막는다', () => {
    expect(page).not.toMatch(/const SELECTABLE = /);
    expect(page).toMatch(/const now = ref\(new Date\(\)\)/);
    expect(page).toMatch(/isPastDeadline\(now\.value\)/);
    expect(page).toMatch(/const blocked = deadlineBlock\(/);
    expect(page).not.toContain('서버가 동일 규칙 재검증');
  });

  it('저장 실패는 저장 줄 alert 한 번만 알린다(토스트 중복 없음)', () => {
    expect(page).not.toMatch(/title: '저장 실패'/);
    expect(table).toContain(':aria-describedby="saveBlockedBy ?? (props.saveState === \'error\' ? \'monthly-save-error\' : undefined)"');
  });

  it('편집 진입·종료·저장 실패 뒤 초점을 의미 있는 자리로 옮긴다', () => {
    expect(table).toMatch(/function enterEdit[\s\S]*?focusEditStart\(\);/);
    expect(table).toMatch(/function cancelEdit[\s\S]*?focusEditExit\(\);/);
    expect((table.match(/ref="editEntryRef"/g) ?? []).length).toBe(2);
    expect(table).toContain('ref="saveBarSaveRef"');
  });

  it('모임 행이 없는 달의 날짜는 제목에 예정으로 표시한다', () => {
    expect(page).toContain(':meeting-date-tentative="!selectedMeeting?.meeting_date"');
    expect(table).toContain('<span v-if="headingTentative" class="text-sm font-medium text-muted-foreground"> 예정</span>');
  });

  it('핸디 규칙·CSV 버튼은 보이는 글자를 가진다', () => {
    expect(table).toContain('<CircleHelp class="w-4 h-4" aria-hidden="true" />핸디 규칙');
    expect(table).not.toContain('aria-label="핸디 규칙 보기"');
    expect(table).toContain('<span class="max-sm:hidden">CSV</span>');
  });

  it('± 부호 버튼은 터치 44px(w-11)', () => {
    expect(table).toContain('pointer-coarse:inline-flex w-11 shrink-0');
  });
});

describe('re8 월간 P2·P3', () => {
  const rowTint = table.match(/function rowClass[\s\S]*?function stickyTint[\s\S]*?\n\}/)?.[0] ?? '';

  it('줄 바탕 틴트는 의미색 대비 4.5 를 지키는 농도만 쓴다(Winner 호버 10%·일반 호버 50% 없음)', () => {
    expect(rowTint).not.toBe('');
    expect(table).not.toMatch(/hover:bg-primary\/10 transition-colors/);
    expect(table).not.toContain('group-hover:before:bg-primary/10');
    expect(table).not.toMatch(/'hover:bg-muted\/50 transition-colors'/);
    expect(table).not.toContain('group-hover:before:bg-muted/50');
    expect(table).toContain("const ROW_TINT_WINNER = 'bg-primary/5 transition-colors';");
    expect(table).toContain("const ROW_TINT_HOVER = 'hover:bg-muted/30 transition-colors';");
  });

  it('표 줄 안 주의 글자는 먹색 쪽으로 당긴 호박색 전역 토큰(ROW_WARNING_TEXT = text-warning-text)을 쓴다', () => {
    expect(table).toContain("const ROW_WARNING_TEXT = 'text-warning-text';");
    expect(table).not.toMatch(/color-mix/);
    expect(readFileSync('src/index.css', 'utf8')).toMatch(/--color-warning-text: var\(--warning-text\);/);
    expect(table).toMatch(/:class="cn\('mx-auto mt-0\.5 block max-w-28 text-\[13px\] leading-tight', ROW_WARNING_TEXT\)"/);
    expect(table).toContain("{ text: '미정', class: ROW_WARNING_TEXT }");
  });

  it('응답 불참은 오류 빨강이 아니라 흐린 잉크다', () => {
    expect(table).not.toContain("{ text: '불참', class: 'text-destructive' }");
    expect(table).toContain("if (v === false) return { text: '불참', class: 'text-muted-foreground' };");
  });

  it('편집 중 Winner 줄 틴트·머리 요약·확인 창은 입력값(localRanks)을 한 기준으로 읽는다', () => {
    expect(table).not.toContain('const winnerRow = computed');
    expect(table).toMatch(/function rankHolderIds\(rank: string\): string\[\] \{\s*return isEditing\.value\s*\? props\.monthlyData\.filter\(\(r\) => localRanks\[r\.member_id\] === rank\)/);
    expect(table).toContain("const winnerIds = computed(() => new Set(rankHolderIds('Winner')));");
    expect(rowTint).toContain('winnerIds.value.has(row.member_id)');
    expect(table).toMatch(/winnerName: names\('Winner'\), medalistName: names\('Medalist'\)/);
  });

  it('저장 확인 창은 같은 시상의 지정자를 모두 적는다(find 로 한 명만 적지 않음)', () => {
    expect(table).not.toMatch(/Object\.keys\(localRanks\)\.find\(/);
    expect(table).toMatch(/const names = rankHolderNames\(rank\);[\s\S]*?names\.join\(', '\)\} \(\$\{names\.length\}명\)/);
  });

  it('당월 핸디 막힘 저장 버튼은 aria-disabled 로 초점을 남기고 사유를 잇는다', () => {
    expect(table).not.toContain("saveState === 'saving' || missingHcNames.length > 0\"");
    expect((table.match(/:aria-disabled="!!saveBlockedBy \|\| undefined"/g) ?? []).length).toBe(2);
    expect(table).toContain("if (missingHcNames.value.length > 0) return 'monthly-missing-hc';");
    expect(table).toContain("const SAVE_BLOCKED_CLASS = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-50';");
    expect(table).toMatch(/if \(missingHcNames\.value\.length > 0\) \{\s*announce\(/);
  });

  it('저장 값 직접 지정까지 지우는 되돌리기는 확인 창을 거친다', () => {
    expect(table).toContain('@click="requestResetManual"');
    expect(table).toMatch(/function requestResetManual\(\): void \{\s*if \(storedManualCount\.value === 0\) \{\s*resetManual\(\);/);
    expect(table).toMatch(/okLabel: '직접 지정 해제'[\s\S]*?onOk: resetManual/);
  });

  it('핸디 규칙 창에 시상 기준·동점 처리를 적는다', () => {
    expect(table).toContain('<h3 class="text-sm font-semibold m-0">시상</h3>');
    expect(table).toContain('Net 최저 1명');
    expect(table).toContain('Winner 제외, 스코어(오버파) 최저 1명');
    expect(table).toContain('동점: 자동 계산은 한 명만 지정');
  });

  it('치른 달 읽기 모드는 Net 열 제목 버튼으로 Net 낮은 순 정렬(aria-sort)', () => {
    expect(table).toContain("const netSortActive = computed(() => sortByNet.value && !isEditing.value && !props.isFutureMonth);");
    expect(table).toContain(":aria-sort=\"netSortActive ? 'ascending' : 'none'\"");
    expect(table).toContain('@click="sortByNet = !sortByNet"');
    expect(table).toMatch(/row\.net_score \?\? Number\.POSITIVE_INFINITY/);
  });

  it('저장 줄 polite 영역은 이름을 낭독에서 뺀다', () => {
    expect(table).toContain('당월 핸디 없어 저장 불가<span aria-hidden="true">: {{ namesBrief(missingHcNames) }}</span>');
  });

  it('터치 태블릿(sm 이상 pointer-coarse)에서 표 칸 조작은 44px', () => {
    expect(table).toContain("const CELL_TOUCH = 'sm:pointer-coarse:h-11';");
    expect((table.match(/CELL_TOUCH/g) ?? []).length).toBeGreaterThanOrEqual(6);
  });

  it('스코어 범위 상수는 서버 save_meeting_results 검증값과 같다', () => {
    const sql = readFileSync('supabase/migrations/20261021000300_p8_save_meeting_results.sql', 'utf8');
    const min = table.match(/const SCORE_MIN = (-?\d+);/)?.[1];
    const max = table.match(/const SCORE_MAX = (-?\d+);/)?.[1];
    expect(sql).toContain(`c_score_min constant integer := ${min};`);
    expect(sql).toContain(`c_score_max constant integer := ${max};`);
  });

  it('잠금 해제 사유는 비교 후 쓰기로 덧붙이고 실패하면 사유 원문을 알린다', () => {
    expect(page).toMatch(/raw === null \? query\.is\('notes', null\) : query\.eq\('notes', raw\)/);
    expect(page).toContain('EDIT_NOTE_ATTEMPTS');
    expect(page).toContain('모임 메모에 사유 직접 기록 필요: ${payload.unlockReason}');
  });
});

describe('Winner·Medalist·Host 월 1명 (2027-01-02 결정)', () => {
  it('직접 지정하면 다른 회원의 같은 시상을 비우고 옮긴다(Host 포함, 서버 multiple_hosts 와 같음)', () => {
    expect(table).toContain("const SINGLE_RANKS: readonly string[] = ['Winner', 'Medalist', 'Host'];");
    expect(table).toMatch(/if \(SINGLE_RANKS\.includes\(value\)\)[\s\S]*?delete localRanks\[id\];[\s\S]*?manualRanks\[id\] = true;/);
    expect(table).toContain('이동: ${moved.join');
  });
  it('중복이 남아 있으면 저장을 막고 저장 줄에 사유를 보인다', () => {
    expect(table).toMatch(/if \(duplicateRankText\.value\) \{\s*announce\(/);
    expect(table).toContain('시상 중복 · 월 1명');
    expect(table).toContain('Winner·Medalist·Host: 월 1명 · 공동 수상 없음');
    expect(table).not.toContain('예전 저장값의 Host 뿐');
  });
});

describe('월간 10차 P2 정리 (2027-01-02)', () => {
  it('시상 이동 문장을 낭독과 함께 저장 줄에 보이고, 비운 회원을 기록한다', () => {
    expect(table).toMatch(/announce\(text\);\s*rankMoveNote\.value = text;/);
    expect(table).toContain('vacatedRanks[id] = value;');
    expect(table).toMatch(/v-if="rankMoveNote"\s+:class="cn\('m-0 font-medium text-foreground wrap-break-word', moveNoteYields && 'max-md:hidden'\)"\s*>\{\{ rankMoveNote \}\}<\/p>/);
    // 낭독 이름에도 같은 뜻을 붙인다
    expect(table).toContain('이동으로 비움)` : manualRanks[row.member_id]');
  });

  it('직접 지정으로 비어 버린 시상은 저장 줄 주의로 알린다', () => {
    expect(table).toContain('const vacantRanks = computed<string[]>');
    expect(table).toMatch(/SINGLE_RANKS\.filter\(\(rank\) => expected\.has\(rank\) && rankHolderIds\(rank\)\.length === 0\)/);
    expect(table).toContain("notices.push(`${vacantRanks.value.join('·')} 미정 · 시상 칸 지정 필요`)");
  });

  it('시상 중복이면 저장 버튼 두 벌 모두 aria-disabled 와 사유 문단을 잇는다', () => {
    expect(table.match(/:aria-disabled="!!saveBlockedBy \|\| undefined"/g)?.length).toBe(2);
    expect(table).toContain("if (duplicateRankText.value) return 'monthly-dup-rank';");
    expect(table).toContain('id="monthly-dup-rank"');
  });

  it('재로그인·기한 지남은 입력값 복사 버튼, 관리자 기한 지남은 입력 유지 잠금 해제로 복구한다', async () => {
    const { SAVE_RECOVERY_TEXT } = await import('./monthly/saveErrors');
    expect(Object.values(SAVE_RECOVERY_TEXT).join(' ')).not.toContain('옮겨 적');
    expect(SAVE_RECOVERY_TEXT.relogin).toContain('입력값 복사');
    expect(SAVE_RECOVERY_TEXT.blocked).toContain('입력값 복사');
    expect(SAVE_RECOVERY_TEXT.unlock).toContain('입력값 그대로 유지');
    expect(table).toContain("props.saveRecovery === 'relogin' || props.saveRecovery === 'blocked'");
    expect(table).toContain('@click="copyInput"');
    expect(table).toMatch(/navigator\.clipboard\.writeText\(copyText\.value\)/);
    expect(table).toContain('v-model:open="copyFallbackOpen"');
    // 편집 중 잠금 해제는 입력을 지우지 않는다(enterEdit 를 부르지 않고 돌아간다)
    expect(table).toMatch(/if \(isEditing\.value\) \{\s*emit\('clear-save-error'\);[\s\S]*?return;\s*\}\s*\/\/[^\n]*\n\s*void nextTick\(enterEdit\);/);
    expect(table).toContain("props.saveRecovery === 'unlock' && showUnlock");
    expect(page).toContain("recovery: 'unlock'");
    expect(page).not.toContain('취소 후 잠금 해제');
  });

  it('P3: 당월 핸디 없음은 hover title 대신 보이는 글자, 확인 창 줄 key 는 순번', () => {
    expect(table).not.toContain('title="직전 달 차월 핸디 산정 전"');
    expect(table).toContain('<span v-else class="text-[13px] text-muted-foreground">산정 전</span>');
    expect(table).toContain('v-for="(line, i) in confirmDlg.lines" :key="i"');
  });
});

describe('연간 순위 규칙 통일 (2027-01-02 결정)', () => {
  const data = readFileSync('src/data/index.ts', 'utf8');
  it('월간 표 연간 순위는 ranksFromRounds(그달까지 누적)를 쓴다', () => {
    expect(data).toContain('ranksFromRounds(rounds, countPlayedMeetings(year, upTo, MEETING_RESULTS))');
    expect(data).not.toContain('row.yearly_rank = index + 1');
    expect(table).toContain('그달까지 평균 스코어 순');
  });
  it('CSV 연간 순위는 랭킹 화면과 같은 assignRanks, 서버 일련번호를 쓰지 않는다', () => {
    expect(data).toContain('assignRanks(yearSummary, minRoundsFor(played), DEFAULT_RANK_BASIS)');
    expect(data).not.toContain('yearly_rank: summary?.rank');
  });
});

describe('월간 9차 P2 정리 (2027-01-02)', () => {
  it('저장 실패 뒤 입력을 고치면 실패 문구를 보조 줄로 낮추고 상태·주의 줄을 다시 보인다', () => {
    expect(table).toContain('const errorStale = computed(() => props.saveState === \'error\' && currentSnapshot.value !== errorSnapshot.value);');
    expect(table).toMatch(/now === 'error'\) \{\s*errorSnapshot\.value = snapshot\(\);/);
    expect(table).toContain('지난 저장 실패: {{ props.saveError');
    // 주의 줄(저장 시 스코어 삭제)은 실패 중에도 숨기지 않는다
    expect(table).toContain('v-if="saveBarNotice.brief"');
    expect(table).not.toContain("saveBarNotice.brief && props.saveState !== 'error'");
  });

  it('실패 복구 안내는 입력이 지워지는 행동(새로고침)을 권하지 않고, 화면 안 최신 기록 불러오기를 둔다', async () => {
    const { SAVE_ERROR_RULES, SAVE_RECOVERY_TEXT } = await import('./monthly/saveErrors');
    const samples = ['연월 형식이 올바르지 않습니다.', '저장할 회원 행이 없습니다.', '회원 행이 비었거나', 'Host 지정이 결과 표와 맞지 않습니다.', '저장할 권한이 없습니다'];
    for (const rule of SAVE_ERROR_RULES) {
      const sample = samples.find((t) => rule.pattern.test(t));
      if (sample) expect(rule.text(sample.match(rule.pattern)!)).not.toContain('새로고침');
    }
    expect(Object.values(SAVE_RECOVERY_TEXT).join(' ')).not.toMatch(/새로고침 후 다시 입력|다시 로그인 후 시도/);
    expect(SAVE_RECOVERY_TEXT.reload).toContain('입력값 그대로 유지');
    expect(table).toContain("v-if=\"props.saveState === 'error' && props.saveRecovery === 'reload'\"");
    expect(table).toContain("@click=\"!props.reloading && emit('reload-keep-input')\"");
    // 불러오는 동안 달 판정이 바뀌어도 입력을 비우지 않는다
    expect(table).toContain('if (before && props.reloading && isEditing.value && now[0] === before[0] && now[2]) return;');
    expect(page).toContain('@reload-keep-input="reloadKeepInput"');
    expect(page).toMatch(/async function reloadKeepInput\(\)[\s\S]*?await loadData\(\);\s*\/\/[^\n]*\n\s*await nextTick\(\);\s*reloading\.value = false;/);
    // 수정 기한 차단은 '다시 저장' 안내 대신 취소 전 입력 옮기기를 적는다
    expect(page).toContain('saveRecovery.value = blocked.recovery;');
    expect(page).toContain("recovery: 'blocked'");
  });

  it('편집 중 본인 줄 이름 칸은 참석 창을 열지 않는다(참석 조작은 토글 하나)', () => {
    expect(table).toContain('v-if="row.member_id === attendanceMemberId && !isEditing"');
  });

  it('잠금 해제 편집에서 변경 없이 저장하면 저장하지 않아 수정 사유가 메모에 남지 않는다', () => {
    expect(table).toMatch(/if \(unlockReason\.value && !isDirty\.value\) \{\s*unlockNoChangeTried\.value = true;\s*announce\(UNLOCK_NO_CHANGE_TEXT\);\s*return;/);
    expect(table).toContain('변경 없음 · 저장 불필요');
  });

  it('P3 문구 정리: 사유 콜론, 시상 열 제목, 조 편성 홀수, 주소 형식 오류, 응답 메모 낭독 연결', () => {
    expect(table).toContain('`수정 사유: ${unlockReason.value}`');
    expect(table).toContain('· 사유: {{ unlockReason }}');
    expect(table).toContain('<TableHead class="font-bold text-center whitespace-nowrap">시상</TableHead>');
    expect(table).toContain('<DetailItem label="시상">');
    expect(table).toContain('홀수면 2등조 1명 더');
    expect(table).toContain(':id="`monthly-response-${row.member_id}`"');
    expect(table).toContain('기록 확정 전 · ${editDeadlineLabel.value}까지 Host·관리자 수정 가능(순위·시상 변동 가능)');
    expect(page).toContain('주소의 달 형식 오류');
    expect(page).toContain("c.name.replace(/\\s+/g, '') === courseKey");
  });
});

describe('월간 기록 re11 P2·P3 정리', () => {
  it('다음 달 계획: 전원 당월 핸디 없음은 이름 나열 대신 원인 한 줄로 묶고 저장은 계속 막는다', () => {
    expect(table).toContain('missingHcText(missingHcNames.value, props.monthlyData.length, prevMonthLabel(props.yearMonth))');
    expect(table).not.toContain("당월 핸디 없는 회원({{ missingHcNames.join(', ') }})");
    expect(table).toContain('{{ missingHc.text }}');
    expect(table).toContain('<template v-else-if="missingHc.all">{{ missingHc.bar }}</template>');
    // 저장 차단은 그대로(서버 no_handicap 거절과 같은 규칙)
    expect(table).toContain("if (missingHcNames.value.length > 0) return 'monthly-missing-hc';");
    expect(table).toMatch(/if \(missingHcNames\.value\.length > 0\) \{\s*announce\([\s\S]*?\);\s*return;/);
  });

  it("'기록 입력' 진입 전에 저장 가능 여부를 버튼 설명으로 알린다", () => {
    expect(table).toMatch(/const entryHcNote = computed\(\(\) =>\s*canManage\.value && !isEditing\.value && props\.isFutureMonth \? missingHc\.value\.text : ''/);
    expect(table).toContain('<span v-if="entryHcNote" id="monthly-entry-hc">');
    expect(table).toContain(":aria-describedby=\"entryHcNote ? 'monthly-entry-hc' : undefined\"");
  });

  it('375px 저장 줄: 문구가 붙으면 글 칸을 한 줄 전체로 펴고 높이 상한, 복구 버튼은 버튼 줄로', () => {
    expect(table).toContain("barStacked && 'max-md:flex-wrap'");
    expect(table).toContain("const BAR_TEXT_CAP = 'max-md:basis-full max-md:max-h-[min(5rem,20dvh)] max-md:overflow-y-auto';");
    expect(table).toContain("cn('min-w-0 flex-1 text-sm', barStacked && BAR_TEXT_CAP)");
    // 복구 버튼이 글 칸 안(mt-1 줄)으로 돌아가지 않는다
    expect(table).not.toMatch(/size="bar"\s+variant="outline"\s+class="mt-1/);
    const buttonRow = table.slice(table.indexOf('<div class="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">'));
    expect(buttonRow.indexOf("'최신 기록 불러오기'")).toBeGreaterThan(-1);
    expect(buttonRow.indexOf("'최신 기록 불러오기'")).toBeLessThan(buttonRow.indexOf('@click="handleSave"'));
  });

  it('치른 달 편집 시드는 읽기 화면과 같은 isPresent 기준(참석 false·스코어 있음 행도 참석·스코어 유지)', () => {
    expect(table).toContain('localAttendance[row.member_id] = isPresent(row);');
    expect(table).not.toContain('localAttendance[row.member_id] = row.attended;');
    expect(table).not.toContain('if (row.attended && row.score !== null) {');
    expect(table).not.toContain('if (!row.attended || row.score === null) continue;');
  });

  it('회원 머리글은 정렬 조작이 없어 aria-sort 를 두지 않는다(Net 머리글만)', () => {
    expect(table).not.toContain("(netSortActive ? 'none' : 'ascending')");
    expect((table.match(/:aria-sort=/g) ?? []).length).toBe(1);
  });

  it('미응답 회원 응답 메모는 "응답 없음", 변경 없는 저장은 확인 창 첫 줄에 알린다', () => {
    expect(table).toContain("return v === undefined ? '응답 없음' : `응답 ${responseLabel(v).text}`;");
    expect(table).toContain("if (!isDirty.value) lines.unshift('변경 없음 · 같은 값으로 다시 저장');");
  });
});

describe('스코어 검증 : 서버 규칙과 한 기준', () => {
  const server = readFileSync('supabase/migrations/20261021000300_p8_save_meeting_results.sql', 'utf8');
  it('화면 정규식이 서버 save_meeting_results 정규식과 같다', () => {
    const src = table.match(/const SCORE_PATTERN = \/(.+)\/;/)?.[1];
    expect(src).toBe('^-?\\d{1,3}$');
    expect(server).toContain("btrim(e->>'score') ~ '^-?\\d{1,3}$'");
  });
  it('"5.0"·"+5"·"1e1"·" 5 " 판정이 서버와 일치한다', () => {
    const re = new RegExp(table.match(/const SCORE_PATTERN = \/(.+)\/;/)![1]);
    const ok = (v: string) => re.test(v.trim());
    expect(['5.0', '+5', '1e1', '0x5', '5a', '']).toEqual(['5.0', '+5', '1e1', '0x5', '5a', ''].filter((v) => !ok(v)));
    expect(['5', '-3', ' 12 ', '-05', '60'].every(ok)).toBe(true);
  });
  it('검증·Net·조 계산이 모두 parseScore 하나를 쓴다', () => {
    expect(table).not.toMatch(/parseInt\(/);
    expect(table).not.toMatch(/const n = Number\(raw\)/);
    expect(table).toMatch(/function isScoreInvalid[\s\S]{0,200}parseScore\(raw\) === null/);
    expect(table).toMatch(/const score = parseScore\(raw\);/);
    expect(table).toMatch(/return parseScore\(val\) !== null;/);
  });
});

describe('12차 월간 P2·P3', () => {
  it("'-' 만 친 입력 중간 상태는 참석을 켜지 않고 범위 오류도 띄우지 않는다(저장 시에는 막는다)", () => {
    expect(table).toMatch(/function isSignOnly\(raw: string \| undefined\): boolean \{\s*return \(raw \?\? ''\)\.trim\(\) === '-';/);
    expect(table).toMatch(/function setScore\([\s\S]{0,200}if \(hasScoreInput\(value\)\) \{\s*localAttendance\[memberId\] = true/);
    expect(table).toMatch(/function isScoreInvalid[\s\S]{0,120}if \(!hasScoreInput\(raw\) && !\(isSignOnly\(raw\) && signFlagged\.has\(memberId\)\)\) return false;/);
    // 저장을 누르면 '-' 칸을 표시하고 범위 오류로 막는다
    expect(table).toMatch(/if \(isSignOnly\(localScores\[row\.member_id\]\)\) signFlagged\.add\(row\.member_id\);\s*\}\s*if \(invalidScoreNames\.value\.length > 0\) \{\s*validationError\.value = true;\s*focusFirstInvalid\(\);/);
    // 칸을 고치면 표시를 거둔다
    expect(table).toMatch(/localScores\[memberId\] = value;\s*signFlagged\.delete\(memberId\);/);
    // 당월 핸디 없음·머리 인원 집계도 '-' 를 스코어로 세지 않는다
    expect(table).toContain('|| hasScoreInput(localScores[row.member_id]),');
    expect(table).toContain('const hasScore = isEditing.value ? hasScoreInput(localScores[d.member_id]) : d.score !== null;');
  });

  it('잠금 해제 편집에서 변경이 없으면 저장 버튼이 막힘으로 보이고 취소 안내가 눈에 보인다', () => {
    expect(table).toMatch(/if \(unlockReason\.value && !isDirty\.value\) return 'monthly-unlock-no-change';/);
    expect(table).toMatch(/v-else-if="unlockReason"\s+id="monthly-unlock-no-change"[\s\S]{0,120}>\{\{ UNLOCK_NO_CHANGE_TEXT \}\}<\/span>/);
    expect(table).toContain("'변경 없음 · 저장 불필요(수정 사유 미기록) · 취소로 편집 종료'");
  });

  it('툴바 저장 버튼도 저장 실패 문단을 설명으로 잇는다', () => {
    const describedBy = ":aria-describedby=\"saveBlockedBy ?? (props.saveState === 'error' ? 'monthly-save-error' : undefined)\"";
    expect(table.split(describedBy).length - 1).toBe(2);
    expect(table).not.toContain(':aria-describedby="saveBlockedBy"\n');
  });

  it('저장 줄 버튼은 터치 태블릿(sm 이상)에서도 44px', () => {
    expect(table).toContain("const BAR_TOUCH = 'sm:pointer-coarse:h-11';");
    const bars = table.split('size="bar"').slice(1).map((chunk) => chunk.slice(0, chunk.indexOf('>')));
    expect(bars.length).toBeGreaterThan(0);
    for (const b of bars) expect(b).toContain('BAR_TOUCH');
  });

  it("잠금 해제 버튼은 보이는 글자 '잠금 해제'로 시작하는 접근 이름", () => {
    expect(table).toMatch(/aria-label="잠금 해제 후 수정"[\s\S]{0,200}<LockOpen class="h-4 w-4" aria-hidden="true" \/>잠금 해제\s*<\/Button>/);
  });

  it('마지막 스코어 칸 Enter 는 저장 줄 저장 버튼으로 간다', () => {
    expect(table).toMatch(/function onScoreKeydown[\s\S]{0,700}saveBarSaveRef\.value\?\.\$el[\s\S]{0,80}save\.focus\(\)/);
  });
  it("계산에서 빠진 칸('-'·범위 밖·핸디 없음)은 직전 자동 조·시상·차월 핸디를 비운다", () => {
    const fn = table.slice(table.indexOf('function computeAutoFields'), table.indexOf('function computeAutoFields') + 2000);
    expect(fn).toContain('const scoredIds = new Set(scored.map((r) => r.member_id));');
    expect(fn).toMatch(/else if \(!scoredIds\.has\(id\)\) \{\s+delete localNextHc\[id\];\s+if \(!manualGroups\[id\]\) delete localGroups\[id\];\s+if \(!manualRanks\[id\]\) delete localRanks\[id\];/);
  });
});

describe('월간 13차 P2 정리 (2027-01-02)', () => {
  it('잔존값: 스코어가 parseScore 를 통과하지 못한 칸은 자동 조·시상·차월 핸디를 비우고 수동 지정은 남긴다', () => {
    expect(table).toContain('const scoredIds = new Set(scored.map((r) => r.member_id));');
    expect(table).toMatch(/\} else if \(!scoredIds\.has\(id\)\) \{\s*delete localNextHc\[id\];\s*if \(!manualGroups\[id\]\) delete localGroups\[id\];\s*if \(!manualRanks\[id\]\) delete localRanks\[id\];/);
  });

  it('저장 막힘 문단은 한 묶음이고 2건 이상이면 1건 + 외 N건 보기로 접는다(id 는 DOM 에 남긴다)', () => {
    expect(table).toContain('<div v-if="blockNoteIds.length > 0" class="flex flex-col gap-0.5 text-destructive">');
    for (const id of ['monthly-missing-hc', 'monthly-score-hint', 'monthly-dup-rank']) {
      expect(table).toContain(`v-show="blockNoteVisible('${id}')"`);
      expect(table).toContain(`id="${id}"`);
    }
    // 순서는 저장 줄·handleSave 와 같다: 당월 핸디 > 스코어 범위 > 시상 중복
    expect(table).toMatch(/ids\.push\('monthly-missing-hc'\);[\s\S]{0,120}ids\.push\('monthly-score-hint'\);[\s\S]{0,120}ids\.push\('monthly-dup-rank'\);/);
    expect(table).toContain(':aria-expanded="blockNotesExpanded"');
    expect(table).toContain("`저장 막힘 외 ${blockNoteIds.length - 1}건 보기`");
    // 접힘은 v-if 가 아니라 v-show: aria-describedby 대상이 사라지지 않는다
    expect(table).not.toMatch(/v-if="blockNoteVisible/);
  });

  it('잠금 해제 사유와 직접 지정 칸 수는 편집 상태 한 줄(보조 글자)에 모은다', () => {
    expect(table).toContain('v-if="isEditing && (unlockReason || manualCount > 0)"');
    expect(table).toContain('class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted-foreground"');
  });

  it('표 위 글자 버튼과 Net 정렬 버튼은 sm 이상 터치 태블릿에서도 44px', () => {
    expect(table).toContain("sm:min-h-0 sm:pointer-coarse:min-h-11';");
    expect(table).toMatch(/:class="cn\(INLINE_TEXT_BUTTON_CLASS, 'ml-1 text-primary'\)"\s*@click="requestResetManual"/);
    expect(table).toMatch(/sm:min-h-0 sm:pointer-coarse:min-h-11', netSortActive && 'bg-primary\/10 text-primary-strong'\)"/);
    // 'sm:min-h-0' 만 있고 터치 보정이 없는 글자 버튼이 남지 않는다
    expect(table).not.toMatch(/focus-visible:ring-ring sm:min-h-0"/);
  });

  it('좁은 화면 저장 줄은 실패·막힘·주의가 있으면 시상 이동 문장을 감추고, 주의 줄은 실패 중에도 남긴다', () => {
    expect(table).toContain("(props.saveState === 'error' && !errorStale.value) || barBlocked.value || !!saveBarNotice.value.brief");
    expect(table).toContain("props.saveState === 'error' || (!!rankMoveNote.value && !moveNoteYields.value) || !!saveBarNotice.value.brief");
    expect(table).toContain(":class=\"barBlocked ? 'text-destructive' : 'text-muted-foreground'\"");
    expect(table).toContain('v-if="saveBarNotice.brief"');
  });

  it('핸디 규칙 창은 요약 3줄을 먼저 두고 세부 규칙은 접는다(규칙 문구는 유지)', () => {
    const help = table.slice(table.indexOf('<Dialog v-model:open="showHcHelp"'), table.indexOf('<!-- 저장 전 요약·입력 폐기 확인 -->'));
    expect(help.indexOf('적용 시점')).toBeGreaterThan(0);
    expect(help.indexOf('적용 시점')).toBeLessThan(help.indexOf('<h3 class="text-sm font-semibold m-0">용어</h3>'));
    expect(help).toContain('<details class="group rounded-md border border-border">');
    expect(help).toMatch(/<summary class="[^"]*min-h-11[^"]*sm:pointer-coarse:min-h-11[^"]*">/);
    for (const rule of ['홀수 핸디도 그대로 인정', '마지막 편성 달 = 마지막으로 조에 편성된 달', '불참한 달은 당월 핸디를 그대로 차월로 이월', '기준핸디로 복귀하면 모든 것을 초기화', '매년 12월은 최근 기준핸디를 적용']) {
      expect(help).toContain(rule);
    }
    // 당월·차월 정의는 요약에 한 번만
    expect(help.match(/<dt class="font-semibold text-foreground">당월 핸디<\/dt>/g)?.length).toBe(1);
  });

  it('잠금 해제 창은 대상 달을 보인다', () => {
    expect(table).toMatch(/<DialogTitle class="mb-0">잠금 해제 후 수정<\/DialogTitle>\s*<!--[^>]*-->\s*<p class="text-sm font-semibold">대상: \{\{ displayHeading \}\}<\/p>/);
  });

  it('월간 화면 스크립트에 연속 빈 줄이 없다', () => {
    expect(page).not.toMatch(/\n\n\n/);
  });
});

describe('14차 월간 정리', () => {
  const deadlineSrc = readFileSync('src/components/monthly/editDeadline.ts', 'utf8');

  it('수정 기한(+3일) 규칙은 monthly/editDeadline.ts 한 곳에서 내보내 페이지와 표가 공유한다', () => {
    expect(deadlineSrc).toContain('export const EDIT_GRACE_DAYS = 3;');
    expect(page).toContain("from '@/components/monthly/editDeadline'");
    expect(table).toContain("from '@/components/monthly/editDeadline'");
    expect(page).not.toMatch(/getDate\(\) \+ 3/);
    expect(table).not.toMatch(/const EDIT_GRACE_DAYS\s*=/);
    expect(page).toContain('isPastEditDeadline(effectiveMeetingDate.value, at)');
  });

  it('모임일이 지났는데 결과가 없는 달은 결과 입력 전 한 줄과 사전 응답 표기로 가른다', () => {
    expect(page).toMatch(/const awaitingResults = computed\(\(\) =>\s*isAwaitingResults\(selectedMeeting\.value\?\.meeting_date, !isFutureMonth\.value, now\.value\)/);
    expect(page).toContain(':awaiting-results="awaitingResults"');
    expect(table).toContain('`결과 입력 전 · ${editDeadlineLabel.value}까지 ${props.prevHostName ? `${props.prevHostName}(전월 Host)` : \'전월 Host\'} 입력`');
    expect(table).toContain('id="monthly-awaiting"');
    expect(table).toContain("isEditing ? '참석' : awaitingResults ? '사전 응답' : '참석 여부'");
    expect(table).toContain("awaitingResults ? '결과 입력 대기' : '응답 마감'");
    expect(table).toContain('<span v-if="awaitingResults" class="font-medium text-muted-foreground whitespace-nowrap">사전 응답</span>');
  });

  it('치른 달 읽기 표의 빈 스코어 칸은 불참과 스코어 없음을 글자로 가른다', () => {
    expect(table).toContain("{{ isPresent(row) ? '스코어 없음' : '불참' }}");
  });

  it('연간 순위는 동점이면 공동, 참석 기준 미달이면 제외 사유를 적는다', () => {
    expect(table).toContain("const YEARLY_EXCLUDED_TEXT = '순위 제외 · 참석 50% 미만';");
    expect(table).toContain('<template v-if="isYearlyTied(detailRow)">공동 </template>');
    expect(table).toContain('연간 <template v-if="isYearlyTied(selfRow)">공동 </template>');
  });

  it('화면 문구는 모임일로 통일하고 빈 화면 안내는 권한에 따라 나눈다', () => {
    expect(table).not.toMatch(/경기일\+/);
    expect(table).toContain('ariaLabel="모임일"');
    expect(table).toContain(":empty-hint=\"canManage ? '다른 달 선택 또는 기록 입력으로 결과 저장' : '다른 달 선택'\"");
  });

  it('저장 단축키·저장 줄 스크롤 영역·사유 글자 수·정렬 단서·숫자 고정폭', () => {
    expect(table).toMatch(/e\.code !== 'KeyS'/);
    expect(table).toContain("document.querySelector('[aria-modal=\"true\"]')");
    expect((table.match(/:aria-keyshortcuts="SAVE_SHORTCUT"/g) ?? []).length).toBe(2);
    expect(table).toContain(':tabindex="barTextOverflows ? 0 : undefined"');
    expect(table).toContain('{{ unlockInput.length }}/200');
    // 활성 배경이 머리 칸 bg-muted 와 같아 보이지 않던 단서. primary-strong 은 primary/10 위 4.5:1 이상(index.css).
    expect(table).toContain("netSortActive && 'bg-primary/10 text-primary-strong'");
    expect(table).not.toContain("netSortActive && 'bg-muted");
    expect(table).toContain('<span class="font-mono">{{ stats.attendedCount }}</span>명');
  });
});

describe('15차 P2 : 참석 버튼 터치·참고 안내 한 줄·저장 변경 목록', () => {
  it('넓은 화면 거친 포인터에서도 참석 버튼 44px', () => {
    expect(table).toContain('md:pointer-coarse:min-h-11');
  });
  it('참고 안내 셋을 한 문단 조각으로 묶는다', () => {
    expect(table).toContain('v-if="editRuleNote || awaitingNote || entryHcNote"');
    expect(table).toContain('<span v-if="editRuleNote" id="monthly-edit-rule">');
  });
  it('저장 확인 창에 회원별 스코어 변경(이전→새 값)을 적는다', () => {
    expect(table).toContain('const changed = changedScores(props.monthlyData, localScores);');
  });
});

describe('16차 P2 : 결과 대기 기한 문구·입력 직렬화·빈칸 표시', () => {
  it('기한이 지난 결과 대기 달은 지난 날짜를 까지로 보이지 않는다', () => {
    expect(table).toContain('`결과 입력 전 · 입력 기한 ${editDeadlineLabel.value} 지남 · 관리자 잠금 해제로 입력`');
  });
  it('isDirty·errorStale 이 직렬화 한 번(currentSnapshot)을 나눠 쓴다', () => {
    expect(table).toContain('const currentSnapshot = computed(');
    expect(table).toContain('currentSnapshot.value !== baseline.value');
    expect(table).toContain('currentSnapshot.value !== errorSnapshot.value');
  });
  it('스코어 빈칸에 부호와 같은 - 표시를 두지 않는다', () => {
    expect(table).not.toContain('placeholder="-"');
  });
  it('수정 사유 기록 실패 토스트는 직접 닫을 때까지 남는다', () => {
    expect(page).toMatch(/title: '수정 사유 기록 실패',[\s\S]{0,300}duration: 0,/);
  });
});

describe('17차 월간 저장 안내', () => {
  it('저장 바 안내는 경고 글자색 토큰, 편집 중 요지는 live region 으로 한 번 읽음', () => {
    expect(table).toContain('<p class="sr-only" aria-live="polite">{{ isEditing ? saveBarNotice.brief : \'\' }}</p>');
  });
  it('저장 확인 창 이름 목록은 줄여 보인다', () => {
    expect(table).toContain('직접 지정한 조·시상 ${manualNames.length}명: ${namesBrief(manualNames)}');
    expect(table).toContain('참석·스코어 없음 ${attendedNoScoreNames.value.length}명: ${namesBrief(attendedNoScoreNames.value)} (참석으로 저장)');
  });
});

describe('18차 월간 정리 (2027-01-02)', () => {
  it('관리자 차월 핸디 저장값 불일치는 md 이상 표 칸과 sm 미만 요약 줄에도 보인다', () => {
    expect(table).toContain('※ 저장값 불일치<span class="sr-only">(관리자 확인 필요)</span>');
    expect(table).toContain('※ 차월 저장값 불일치');
    expect(table).not.toMatch(/next_hc_mismatch[^\n]*text-warning font-normal/);
  });
  it('결과 입력 안내는 전월 Host 이름 또는 내 차례를 밝힌다', () => {
    expect(table).toContain('결과 입력 전 · 내 입력 차례(전월 Host) · ');
    expect(table).toContain('prevHostName?: string');
    expect(page).toContain(':prev-host-name="prevHostName"');
    expect(page).toContain(':self-is-prev-host="selfIsPrevHost"');
  });
  it('불러오기 버튼은 aria-disabled 로 초점을 유지한다', () => {
    expect(table).toContain(':aria-disabled="props.reloading || undefined"');
    expect(page).toContain(':aria-disabled="reloading || undefined"');
    expect(table).toContain('(그달까지 평균 스코어 순)');
  });
});

describe('19차 월간 정리 (2027-01-02)', () => {
  it('저장 확인 창은 줄이 많을 때 주의·저장 결과·변경 소제목으로 나눈다', () => {
    expect(table).toContain("{ text: '주의', section: true }");
    expect(table).toContain("{ text: '저장 결과', section: true }");
    expect(table).toContain("{ text: '변경', section: true }");
    expect(table).toContain(`v-else-if="'section' in line"`);
  });
});


describe('20차 월간 정리 (2027-01-02)', () => {
  it('저장 실패 알림 틀은 상시 두고 안쪽 내용만 바꾼다', () => {
    expect(table).toContain('<div role="alert" aria-atomic="true" class="m-0 min-w-0 flex-1 empty:sr-only">');
    expect(table).not.toMatch(/v-if="props\.saveState === 'error' && !errorStale" role="alert"/);
    expect(table).toContain(`v-if="props.saveState === 'error' && errorStale"`);
    // 기한 차단 재실패도 내용을 비웠다 채워 다시 읽힌다
    expect(page).toMatch(/if \(saveState\.value === 'error'\) \{\s*saveState\.value = 'idle';\s*await nextTick\(\);/);
  });
  it('미래 달 sm 미만 요약은 참석·미응답 두 수, 미정·불참은 낭독용으로 남긴다', () => {
    expect(table).toContain('whitespace-nowrap max-sm:sr-only"><span class="text-muted-foreground">미정</span>');
    expect(table).toContain('whitespace-nowrap max-sm:sr-only"><span class="text-muted-foreground">불참</span>');
    expect(table).toContain('<span class="flex items-center gap-1 whitespace-nowrap"><span class="text-muted-foreground">참석</span>');
    expect(table).toContain('<span class="flex items-center gap-1 whitespace-nowrap"><span class="text-muted-foreground">미응답</span>');
  });
  it('미래 달 내 상태 줄은 sm 미만에서 이름표를 낭독용으로 낮춘다', () => {
    expect(table).toContain(`<span class="max-sm:sr-only">{{ awaitingResults ? '사전 응답' : '응답' }} </span>`);
    expect(table).toContain('<span class="max-sm:sr-only">당월 </span>핸디');
  });
});

describe('21차 월간 정리 (2027-01-02)', () => {
  it('저장 줄 넘침 측정은 갱신마다가 아니라 문구를 만드는 값이 바뀔 때(DOM 반영 후)와 크기 변화에만 한다', () => {
    expect(table).not.toContain('onUpdated');
    expect(table).toMatch(/watch\(\s*\[\s*barTextEl,[\s\S]*?\],\s*measureBarText,\s*\{ flush: 'post' \},\s*\);/);
    expect(table).toContain('useResizeObserver(barTextEl, measureBarText);');
  });
  it('좁은 화면 새 저장 실패는 사유 한 줄 + 복구 방법 펼치기, 복구 문구는 상시 alert 틀 안에 낭독용으로 남긴다', () => {
    expect(table).toContain('<div role="alert" aria-atomic="true" class="m-0 min-w-0 flex-1 empty:sr-only">');
    expect(table).toContain("const barCondensed = computed(() => props.saveState === 'error' && !errorStale.value);");
    expect(table).toContain(":class=\"cn('m-0 text-muted-foreground', !barRecoveryOpen && 'max-md:sr-only')\"");
    expect(table).toContain('aria-controls="monthly-save-recovery"');
    expect(table).toContain(":aria-expanded=\"barRecoveryOpen\"");
    expect(table).toContain("{{ barRecoveryOpen ? '접기' : '복구 방법' }}");
    expect(table).toContain("'shrink-0 text-primary md:hidden'");
    // 새 실패가 오면 접힌 상태로 시작한다
    expect(table).toMatch(/if \(state !== 'error'\) barRecoveryOpen\.value = false;/);
  });
  it('편집 중 저장 막힘과 편집 상태는 한 블록(막힘 → 상태 순서)이다', () => {
    const start = table.indexOf('v-if="blockNoteIds.length > 0 || (isEditing && (unlockReason || manualCount > 0))"');
    expect(start).toBeGreaterThan(0);
    const blockAt = table.indexOf('<div v-if="blockNoteIds.length > 0" class="flex flex-col gap-0.5 text-destructive">');
    const statusAt = table.indexOf('v-if="isEditing && (unlockReason || manualCount > 0)"');
    expect(blockAt).toBeGreaterThan(start);
    expect(statusAt).toBeGreaterThan(blockAt);
  });
  it('결과 있는 달 내 상태 줄은 sm 미만에서 Net·차월 핸디·연간 순위 위주로 줄인다', () => {
    expect(table).toContain('<span class="font-semibold text-primary-strong max-sm:sr-only">참석</span>');
    expect(table).toContain('<span class="whitespace-nowrap max-sm:sr-only">스코어 <span');
    expect(table).toContain(':group="selfRow.result_group" class="max-sm:hidden"');
    expect(table).toContain('<span class="text-[13px] text-muted-foreground max-sm:sr-only"> (그달까지 평균 스코어 순)</span>');
  });
});
