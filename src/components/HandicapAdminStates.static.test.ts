import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cappedMembersOf } from '@/components/handicap/capped';

// 핸디 산정결과 표·관리자 회원 화면의 상태 표시와 확인 단계를 정적으로 점검한다.
const table = readFileSync('src/components/HandicapResultsTable.vue', 'utf-8');
const admin = readFileSync('src/pages/AdminMembers.vue', 'utf-8');
const policy = readFileSync('src/pages/HandicapPolicy.vue', 'utf-8');
const attend = readFileSync('src/components/AttendancePanel.vue', 'utf-8');
const policyCss = readFileSync('src/components/handicap/policy.css', 'utf-8');
const section = readFileSync('src/components/PolicySection.vue', 'utf-8');
const confirmed = readFileSync('src/components/handicap/confirmed2027.ts', 'utf-8');

describe('인간미 저장 확인', () => {
  it('확정 뒤 수정 : 확인 창이 확정값 변경과 1월 월간 핸디 미반영을 알린다', () => {
    const dlg = table.slice(table.indexOf('label="인간미 저장 확인"'), table.indexOf('label="인간미 변경 취소 확인"'));
    expect(dlg).toMatch(/role="note"[^>]*border-warning-border[^>]*>\s*<strong>확정값 변경<\/strong> : 2026-12-05 연말모임 확정 27년 기준 수정 · 이미 적용된 1월 월간 핸디는 자동 변경 안 됨/);
    expect(dlg).not.toContain('아래 값으로 27년 기준 확정');
    expect(dlg).toContain('아래 값으로 27년 기준 변경');
  });
  it('정책 6번 인간미 결과 문장은 확정 시점 값이고 현재값은 표를 따른다', () => {
    expect(policy).toContain('<strong>27년 기준(2026-12-05 확정 시점)</strong>');
    expect(policy).toContain('이후 수정분 포함 현재값은 1번 산정결과 표 기준');
  });
  it('저장 버튼과 Enter 는 확인 창을 먼저 연다', () => {
    expect(table).toMatch(/@click="requestSave"/);
    expect(table).toMatch(/@keydown\.enter\.prevent="requestSave"/);
    expect(table).not.toMatch(/@click="saveEdit"/);
  });
  it('확인 후에만 RPC 를 부르고 서버 재조회를 유지한다', () => {
    expect(table).toMatch(/async function confirmSave[\s\S]*await saveEdit\(\)/);
    expect(table).toMatch(/rpc\('save_handicap_humanity'[\s\S]*await load\(/);
  });
});

describe('상태 표시 통일', () => {
  it('산정결과 표는 AsyncState 와 emptyHint 를 쓴다', () => {
    expect(table).toMatch(/<AsyncState[\s\S]*empty-hint=/);
    expect(table).not.toContain('산정결과 불러오는 중</p>');
  });
  it('회원 없음·핸디캡 정보 없음에 이유 한 줄이 있다', () => {
    expect(admin).toMatch(/empty-title="회원 없음"\s+empty-hint=/);
    expect(attend).toContain('직전 달 핸디가 등록되면 표시');
  });
});

describe('임시 PIN 창', () => {
  it('바깥 클릭·Esc·X 로 닫히지 않고 버튼으로만 닫힌다', () => {
    expect(admin).toMatch(/v-model:open="tempPinOpen"[^>]*:dismissible="false"/);
    // 닫기 버튼 이름은 복사 여부에 따라 '확인' 또는 '복사 안 하고 닫기' (AdminMembers re8).
    expect(admin).toMatch(/<Button[^>]*@click="tempPinOpen = false">\s*\{\{ tempPinCopied \? '확인' : '복사 안 하고 닫기' \}\}/);
  });
});

describe('글자 크기', () => {
  it('관리자 회원 창 오류 문구는 text-sm 이다', () => {
    expect(admin).not.toMatch(/text-xs text-destructive/);
  });
  it('핸디 정책 화면용 표는 14px 이고 인쇄 스타일은 그대로다', () => {
    expect(policyCss).toMatch(/\.policy-table \{[^}]*font-size: 0\.875rem;/);
    expect(policy).toMatch(/@media print/);
  });
});

describe('핸디 정책 F2 보강', () => {
  it('결과 표는 제안·인간미·색·배지 뜻을 범례로 설명한다 (re9 : 표 앞 한 줄 + 표 아래 표 읽는 법)', () => {
    expect(table).toContain('class="pp-legend pp-legend-after"');
    expect(table).toContain('인간미는 관리자가 −5 ~ +5 정수로 가감하는 보정값');
  });
  it('모바일 표는 숨은 증감을 2027 기준 칸 캡션으로 합친다', () => {
    expect(table).toMatch(/class="pp-sm-cap"[\s\S]*deltaLabel\(finalChange\(r\)\)/);
  });
  it('조회 오류는 원문 대신 describeError 로 바꿔 보인다', () => {
    expect(table).toContain("describeError(err, '산정결과를 불러오지 못했음')");
    expect(policy).toContain("errorCause(describeError(error, '골프장 정보를 불러오지 못했음'))");
    expect(policy).not.toMatch(/courseRatingsError\.value = error\.message/);
  });
  it('인쇄 직전 details 를 펼치고, 수치는 상수에서 파생하며, 단계 목록은 의미를 유지한다', () => {
    expect(policy).toContain("addEventListener('beforeprint', openAllDetails)");
    expect(policy).toContain('cappedList.length');
    expect(policy).toMatch(/<ol[^>]*role="list"/);
  });
});

describe('핸디 정책 2027-01-01 감사 보강', () => {
  it('증감과 총합은 인간미를 더한 27년 기준으로 계산한다', () => {
    expect(table).toMatch(/function finalChange\(r: Row\)[\s\S]*finalOf\(r\)/);
    expect(table).toMatch(/27년 제안 \{\{ totalProposal \}\} →\s*<strong>27년 기준 \{\{ totalFinalText \}\}/);
  });
  it('저장 중 확인 창은 닫히지 않고, 저장 뒤 편집 버튼으로 포커스를 돌려준다', () => {
    expect(table).toContain(':busy="saving"');
    expect(table).toMatch(/if \(ok\) focusEditButton\(\)/);
  });
  it('저장 안 한 인간미가 있으면 앱 안 이동도 확인한다', () => {
    expect(table).toMatch(/onBeforeRouteLeave\([\s\S]*hasUnsaved/);
  });
  it('본인 행은 바탕색과 "나" 배지로 함께 표시한다', () => {
    expect(table).toContain('pp-row-self');
    expect(table).toMatch(/pp-flag-self[^>]*>나</);
  });
  it('결과 표와 정책 표에 캡션이 있고, 산식에 ⑨ 인간미 단계가 있다', () => {
    expect(table).toContain('<caption class="sr-only">');
    expect(policy).toContain("no: '⑨'");
    expect(policy).toContain('<h3 class="policy-card-title">');
    expect(policy).toContain('@ref-jump="onTableRefJump"');
  });
});

describe('핸디 정책 2027-01-01 재감사 보강', () => {
  it('화면 스타일은 scoped + @layer components 라 Tailwind 간격 유틸이 이긴다', () => {
    for (const src of [policy, table]) {
      expect(src).toMatch(/<style scoped>\s*\/\*[\s\S]*?\*\/\s*@layer components \{/);
      expect(src).not.toMatch(/<style>/);
    }
    expect(policyCss).toMatch(/^@layer components \{/m);
    // PolicySection 은 SSR 문자열 테스트(섹션 번호 추출) 때문에 scoped 대신 policy.css(전역, policy-* 접두어)를 쓴다.
    expect(section).not.toMatch(/<style/);
    expect(policyCss).toContain('transition: rotate');
    expect(section).toContain("import './handicap/policy.css'");
    expect(policyCss).not.toContain('transition: transform');
  });
  it('상세 창은 산식 ①~⑨ 순서로 번호를 붙이고 번호로 산식 단계에 이동한다', () => {
    const steps = [...table.matchAll(/<HandicapDetailStep no="(.)" :step="(\d)"/g)];
    expect(steps.map((m) => m[1]).join('')).toBe('①②③④⑤⑥⑦⑧⑨');
    expect(steps.map((m) => m[2]).join('')).toBe('123456789');
    expect(table).toContain('`formula-step-${step}`');
    expect(policy).toContain(':id="`formula-step-${i + 1}`"');
  });
  it('정렬 열 제목에 aria-sort 와 같은 방향 아이콘을 보인다', () => {
    expect(table).toMatch(/:aria-sort="ariaSort\(c\.key\)"[\s\S]*:is="sortIcon\(c\.key\)"/);
    expect(table).toMatch(/function sortIcon[\s\S]*ChevronsUpDown[\s\S]*ArrowUp : ArrowDown/);
  });
  it('결과 표 열 제목은 sticky 이고 래퍼·섹션은 스크롤 상자를 만들지 않는다', () => {
    expect(table).toMatch(/\.pp-results thead th \{\s+position: sticky;\s+top: 0;/);
    expect(table).toMatch(/\.pp-results-wrap \{\s+overflow: clip;/);
    expect(policyCss).toMatch(/\.policy-section \{[^}]*overflow: clip;/);
  });
  it('수정 중 저장·취소는 하단 고정 줄에 있고 오류 문구는 polite 로 칸과 연결된다', () => {
    expect(table).toMatch(/\.pp-save-bar \{\s+position: sticky;\s+bottom: 0;/);
    expect(table).toMatch(/:id="ERROR_ID"[\s\S]*?<p class="sr-only" role="status" aria-live="polite">\{\{ saveLiveMsg \}\}<\/p>/);
    expect(table).not.toContain('role="alert"');
    expect(table).toContain(':ariaDescribedby="showInvalid(r) ? ERROR_ID : undefined"');
  });
  it('오류 표시는 칸을 떠날 때·저장할 때만 한다', () => {
    expect(table).toContain('@focusout="editing && markTouched(r.member_id)"');
    expect(table).toMatch(/function requestSave[\s\S]*saveAttempted\.value = true/);
  });
  it('변경이 있으면 취소 전에 확인하고, 저장 확인 창은 27년 기준 최종값을 보인다', () => {
    expect(table).toMatch(/function cancelEdit[\s\S]*if \(dirty\.value\)[\s\S]*discardOpen\.value = true/);
    expect(table).toContain('@click="discardEdit"');
    expect(table).toMatch(/\{\{ it\.finalFrom \}\} → \{\{ it\.finalTo \}\}/);
  });
  it('인간미 칸 테두리는 공유 --input 을 쓰고 입력 칸 테두리를 덮어쓰지 않는다', () => {
    expect(table).toMatch(/\.pp-hum-cell \{[^}]*border: 1px dashed var\(--input\);/);
    expect(table).not.toMatch(/\.pp-hum input[^{]*\{[^}]*border-color/);
  });
  it('WHS 대조 표의 27년 제안은 확정값 보라를 쓰지 않는다', () => {
    const whs = policy.slice(policy.indexOf('id="sec-whs"'), policy.indexOf('id="sec-schedule"'));
    expect(whs).not.toContain('pp-std');
    expect(whs).not.toContain('2027 제안');
  });
  it('시상 예시 표는 좁은 화면에서 구간·가중을 한 칸으로 합친다', () => {
    expect(policy).toContain('<td class="num pw-only-cell">{{ e.band }} · {{ e.wgt }}</td>');
  });
  it('본인 행 바탕과 테두리형 "나" 배지를 유지한다', () => {
    expect(table).toMatch(/tr\.pp-row-self > td \{\s+background: var\(--row-self\);/);
    expect(table).toMatch(/\.pp-flag-self \{[\s\S]*?background: transparent;/);
  });
});

describe('핸디 정책 2027-01-01 3회차 보강', () => {
  const step = readFileSync('src/components/handicap/HandicapDetailStep.vue', 'utf-8');
  it('상세 창 각 단계에 본문 산식 원문을 병기한다 (정책 화면 정의를 그대로 넘김)', () => {
    expect(policy).toContain('const FORMULA_TEXTS = FORMULA_STEPS.map((s) => s.formula);');
    expect(policy).toContain(':formulas="FORMULA_TEXTS"');
    const withFormula = [...table.matchAll(/:step="(\d)"[^>]*:formula="formulaOf\((\d)\)"/g)];
    expect(withFormula.map((m) => m[1] + m[2])).toEqual(['11', '22', '33', '44', '55', '66', '77', '88', '99']);
    expect(step).toContain('class="hds-formula"');
  });
  it('"읽던 곳으로"는 상세 창을 같은 단계 위치로 다시 연다', () => {
    expect(table).toMatch(/emit\('ref-jump', targetId, back, [\s\S]*?reopenDetail\(id, step\)/);
    expect(step).toContain(':id="`hds-step-${props.step}`"');
    expect(policy).toMatch(/function goBack[\s\S]*reopen\?\.\(\)/);
  });
  it('번호 없는 줄도 번호 원 폭만큼 비워 라벨 시작선을 맞춘다', () => {
    expect(step).toContain('<span v-else class="hds-no-space" aria-hidden="true"></span>');
  });
  it('저장 실패는 저장 줄에 남고 버튼이 "다시 저장"이 된다', () => {
    expect(table).toMatch(/saveError\.value = errorCause\(describeError\(e, '인간미를 저장하지 못했음'\)\)/);
    expect(table).not.toContain("'서버 오류'");
    expect(table).toContain('저장 실패 : {{ saveError }} · 입력값 {{ changed.length }}건 유지, 다시 저장 가능');
    expect(table).toContain("saveError ? '다시 저장' : '저장'");
  });
  it('머리·저장 줄 버튼은 공용 size="bar" 규격을 쓰고 높이를 덮어쓰지 않는다', () => {
    expect(table).not.toContain('min-h-11 sm:min-h-0');
    // 본인 요약 산정 근거 보기·내 줄 보기 · 인간미 수정 · 저장 줄 취소·저장 · 인간미 조회 실패 다시 시도 · 저장 후 갱신 실패 다시 불러오기
    expect(table.match(/size="bar"/g)?.length).toBe(7);
  });
  it('로그인 회원 행이 있을 때만 "내 줄 보기"를 보인다', () => {
    expect(table).toMatch(/<Button v-if="selfRow"[^>]*@click="goSelfRow">내 줄 보기<\/Button>/);
  });
  it('관리자 인간미 칸 버튼 이름은 보이는 값으로 시작한다 (WCAG 2.5.3)', () => {
    expect(table).not.toContain('인간미 입력`"');
    expect(table).toMatch(/fmtSignedInt\(r\.humanity\) \}\}<span class="sr-only"> \{\{ r\.member_name \}\} 인간미, 눌러 입력<\/span><\/button>/);
  });
  it('상세 창은 형식이 틀린 입력에도 NaN 대신 "—"를 보인다', () => {
    expect(table).not.toMatch(/\{\{ finalOf\(selected\) \}\}/);
    expect(table).toContain('{{ fmtFinal(selected) }}');
  });
});

describe('핸디 정책 re7 보강', () => {
  it('인간미 조회 실패를 빈 값으로 삼키지 않고 상태로 보관한다', () => {
    expect(table).not.toMatch(/hum\.error \? \[\] : \(hum\.data \?\? \[\]\)\)\.map/);
    expect(table).toContain("humError.value = hum.error ? errorCause(describeError(hum.error, '인간미를 불러오지 못했음')) : null;");
    expect(table).toContain('return !hum.error;');
  });
  it('실패 중에는 27년 기준·증감·총합·상세 ⑨ 를 막는다', () => {
    expect(table).toMatch(/function fmtFinal\(r: Row\): string \{\s+if \(humBlocked\.value\) return '—';/);
    expect(table).toMatch(/function finalChange[\s\S]*?humBlocked\.value\) return null;/);
    expect(table).toContain("humBlocked.value ? '— (인간미 조회 실패)'");
    expect(table.match(/<template v-if="!humBlocked">\(<span :class="deltaClass\(totalChange\)">/g)?.length).toBe(3);
    expect(table).toContain("humBlocked ? '27년 기준 (표시 중지)'");
  });
  it('실패 중에는 인간미 수정·칸 버튼·저장을 막는다', () => {
    // 잠금은 aria-disabled + 클릭 가드(startEdit) : 초점을 받아 사유(aria-describedby)를 낭독한다.
    expect(table).toMatch(/:id="EDIT_BUTTON_ID"[\s\S]*?:aria-disabled="humBlocked \|\| undefined"[\s\S]*?:aria-describedby="humBlocked \? HUM_ERROR_ID : undefined"/);
    expect(table).not.toContain(':disabled="humBlocked"');
    expect(table).toMatch(/v-else-if="humBlocked">—<span class="sr-only"> 조회 실패<\/span><\/template>\s+<button\s+v-else-if="isAdmin"/);
    expect(table).toMatch(/function startEdit[\s\S]*?if \(humBlocked\.value\) return;/);
    expect(table).toMatch(/function saveEdit[\s\S]*?\|\| humBlocked\.value\) return false;/);
  });
  it('표 위 알림에 사유와 다시 시도를 두고, 결과는 상시 live 영역이 읽는다', () => {
    expect(table).toMatch(/<Alert v-if="humError" variant="warning"[\s\S]*?인간미 불러오기 실패[\s\S]*?@click="retryHumanity"/);
    expect(table).toContain('<p class="sr-only" role="status" aria-live="polite">{{ humStatus }}</p>');
    expect(table).toMatch(/async function retryHumanity[\s\S]*?humError\.value = null;[\s\S]*?focus\(/);
  });
  it('"읽던 곳으로" 띠는 탭을 가로채지 않고 Esc 로 닿는다', () => {
    expect(policy).toMatch(/class="policy-return pointer-events-none[^"]*"/);
    expect(policy).toMatch(/class="pointer-events-auto[^"]*"\s+aria-keyshortcuts="Escape"/);
    expect(policy).toContain("{{ returnEl ? RETURN_HINT : '' }}");
    expect(policy).toMatch(/function onReturnKey[\s\S]*?aria-modal="true"[\s\S]*?goBack\(\)/);
  });
  it('4번 섹션은 없는 열 대신 상세 창 ④ 를 가리킨다', () => {
    expect(policy).not.toContain('「가중 시상횟수」 열');
    expect(policy).toContain('상세 창 ④의 「가중 시상 W · M · H」');
    expect(table).toContain('<template #sub>가중 시상 W');
  });
  it('참고 표 조회 안내는 상시 live 영역, 목차 번호 hover 는 진한 초록, 성명 버튼 초점 offset 0', () => {
    expect(policy).not.toMatch(/courseRatingsError" class="policy-note" role="alert"/);
    expect(policy).toMatch(/<div role="status" aria-live="polite">\s+<p v-if="courseRatingsLoading"/);
    expect(policy).toMatch(/\.policy-toc-link:hover \.policy-toc-no \{[^}]*color: var\(--primary-strong\);/);
    expect(table).toMatch(/\.pp-expand:focus-visible \{[^}]*outline-offset: 0;/);
  });
});

describe('핸디 정책 re8 보강', () => {
  const step = readFileSync('src/components/handicap/HandicapDetailStep.vue', 'utf-8');
  it('정책 표 숫자 열 머리글과 한글 섞인 값 칸은 본문 글꼴이다 (공용 규칙)', () => {
    expect(policyCss).toMatch(/\.policy-table thead th\.num,\s+\.policy-table \.num\.num-ko \{\s+font-family: inherit;/);
    expect(table).not.toMatch(/\.pp-results thead th\.num \{\s+font-family/);
    expect(policy).toContain('<td class="num num-ko">{{ l.limit }}</td>');
    expect(policy).toContain('<td class="num num-ko" :class="{ \'pp-disadv\': c.vsTarget > 0 }">');
    expect(policy).toContain('<td class="num num-ko">{{ c.over }}</td>');
  });
  it('결과 표 정렬은 빈 값을 0 으로 보지 않고 방향과 관계없이 끝으로 보낸다', () => {
    expect(table).not.toContain('(av ?? 0) - (bv ?? 0)');
    expect(table).toMatch(/if \(aNil !== bNil\) return aNil \? 1 : -1;/);
  });
  it('참고 표 문장 열(설명·의미·사유)은 머리글·칸 모두 왼쪽 정렬이다', () => {
    for (const h of ['설명', '의미', '사유']) expect(policy).toContain(`<th scope="col" class="pp-left">${h}</th>`);
    expect(policy).toContain('<td class="pp-left">{{ b.desc }}</td>');
    expect(policy).toContain('<td class="pp-left">{{ a.meaning }}</td>');
    expect(policy).toContain('<td class="pp-left">{{ l.reason }}</td>');
  });
  it('모바일 보조 줄은 캡션 규격(13px·400·흐린 잉크)이다', () => {
    expect(policy).toMatch(/\.pw-only \{[^}]*font-size: 0\.8125rem;[^}]*font-weight: 400;[^}]*color: var\(--muted-foreground\);/);
    // WHS 보조 줄 값은 부호색 없이 본문 잉크 600 (re11 P2).
    expect(policy).toMatch(/\.pw-cap-val \{\s+color: var\(--foreground\);\s+font-weight: 600;/);
  });
  it('한도 적용자 목록은 "산정 증감" 라벨·부호 색·적용 한도를 함께 보인다', () => {
    expect(policy).toMatch(/산정 증감 <span class="font-mono" :class="signClass\(m\.before\)">/);
    expect(policy).toContain(':class="signClass(m.after)"');
    expect(policy).toContain("rule: '표본 부족 ±1타'");
    expect(policy).toContain('({{ m.rule }})');
  });
  it('저장 성공 뒤 재조회 실패 : 저장값을 표에 반영하고 표 위 경고 줄과 다시 불러오기를 남긴다', () => {
    expect(table).toMatch(/savedMap\.has\(r\.member_id\)[\s\S]*?await load\(\{ silent: true \}\);\s+\/\/[^\n]*\n\s+refreshFailed\.value = !reloaded && !humError\.value;/);
    expect(table).toMatch(/<Alert v-if="refreshFailed && !humError" variant="warning"[\s\S]*?인간미 저장 완료[\s\S]*?@click="retryRefresh"/);
  });
  it('앱 안 이동 확인은 브라우저 confirm 대신 변경 버리기 창을 쓴다', () => {
    expect(table).not.toContain('window.confirm');
    expect(table).toMatch(/onBeforeRouteLeave\([\s\S]*?new Promise<boolean>[\s\S]*?discardOpen\.value = true/);
    expect(table).toMatch(/function discardEdit[\s\S]*?settleLeave\(true\);[\s\S]*?discardOpen\.value = false;/);
  });
  it('인간미 입력 칸은 공용 size="cell" 규격을 쓴다', () => {
    expect(table).toMatch(/v-model="draft\[r\.member_id\]"[\s\S]*?size="cell"/);
    expect(table).not.toContain('h-11 sm:h-8');
  });
  it('상세 창 단계 번호 버튼 이름은 보이는 번호로 시작한다 (WCAG 2.5.3)', () => {
    expect(step).toContain('{{ props.no }}<span class="sr-only"> 산식 {{ props.step }}단계 설명으로 이동</span>');
    expect(step).not.toContain('<span aria-hidden="true">{{ props.no }}</span>');
  });
  it('문구 : 6번 접힌 제목은 한도 사례(re14), 퍼센트 한 형식, "병기" 대신 쉬운 말', () => {
    expect(policy).toContain('<summary>사례 : 산정상 {{ RAISE_SUMMARY.proposals }}타 인상');
    expect(policy).not.toMatch(/위 60% /);
    expect(table).toContain('subtitle="27년 기준핸디 산정 근거 · 번호 누르면 산식 설명"');
  });
});

describe('핸디 정책 re9 보강', () => {
  it('375px 증감 캡션은 비교 기준 "26년 대비"를 값 앞에 붙이고, 기준·값을 각자 한 덩어리로 줄바꿈한다', () => {
    expect(table).toMatch(/class="pp-sm-cap">\s*<span class="pp-sm-cap-base">26년 대비<\/span>\s*<span class="pp-sm-cap-val" :class="deltaClass\(finalChange\(r\)\)">/);
    expect(table).toMatch(/\.pp-sm-cap-base,\s+\.pp-sm-cap-val \{\s+white-space: nowrap;/);
    expect(table).not.toMatch(/\.pp-sm-cap \{[^}]*white-space: nowrap;/);
  });
  it('정렬 머리글 버튼은 칸 폭 전체, 인간미 칸 버튼은 폭 44px 이상', () => {
    expect(table).toMatch(/\.pp-sort \{[^}]*width: 100%;[^}]*min-height: 2\.75rem;/);
    expect(table).toMatch(/\.pp-hum-cell \{[^}]*min-width: 2\.75rem;/);
  });
  it('로그인 회원 본인 결과를 표 앞 한 줄로 요약하고 산정 근거 창을 바로 연다', () => {
    expect(table).toMatch(/<div v-if="selfSummary" class="pp-self-sum">[\s\S]*?내 27년 기준[\s\S]*?26년 대비[\s\S]*?@click="selectedId = selfSummary\.id">산정 근거 보기<\/Button>/);
    // 저장값 기준, 인간미 조회 실패 중에는 숫자를 막는다.
    expect(table).toMatch(/const selfSummary = computed\([\s\S]*?savedFinalOf\(r\)[\s\S]*?final: humBlocked\.value \? null : final,/);
    expect(table).toContain('인간미 조회 실패로 표시 중지</template>');
    expect(table).toMatch(/\.pp-self-sum \{[^}]*background: var\(--row-self\);/);
  });
  it('표 앞은 핵심 한 줄, 증감·배지 범례는 표 아래 "표 읽는 법"', () => {
    const head = table.slice(table.indexOf('class="pp-head-row"'), table.indexOf('class="policy-table-wrap pp-results-wrap"'));
    expect(head).toContain('class="pp-legend-lead"');
    expect(head).not.toContain('pp-legend-flags');
    expect(head).not.toContain('class="pp-legend"');
    const after = table.slice(table.indexOf('</table>'));
    expect(after).toMatch(/<ul class="pp-legend pp-legend-after" aria-label="표 읽는 법">[\s\S]*?pp-legend-flags/);
  });
  it('인간미 칸은 증감 클래스를 빌리지 않고 청록 전용 pp-hum-set 을 쓴다', () => {
    expect(table).not.toContain('deltaClass(humanityOf(r)');
    expect(table).toContain('<td class="num pp-hum" :class="humClass(r)"');
    expect(table).not.toMatch(/\.pp-hum[^{]*\.pp-(up|down)/);
    expect(table).toMatch(/\.pp-hum\.pp-hum-set \{\s+color: var\(--humanity\);/);
  });
  it('변경 없는 저장·Enter 는 "바뀐 값 없음"을 알리고, 저장 버튼은 aria-disabled 로 탭 순서에 남는다', () => {
    expect(table).toMatch(/if \(changed\.value\.length === 0\) \{\s+noChangeNotice\.value = true;\s+return;/);
    expect(table).toContain('<template v-else-if="noChangeNotice">바뀐 값 없음');
    expect(table).toMatch(/:disabled="saving"\s+:aria-disabled="\(changed\.length === 0 && !hasInvalid\) \|\| undefined"\s+:aria-describedby="ERROR_ID"\s+@click="requestSave"/);
    expect(table).not.toContain(':disabled="saving || (changed.length === 0 && !hasInvalid)"');
  });
  it('저장 확인 창 닫기 버튼은 "계속 수정" (저장 줄 "취소"와 구분)', () => {
    expect(table).toContain('@click="confirmOpen = false">계속 수정</Button>');
  });
  it('정책 본문 : 시상 계수 부호색, 외부 용어 풀이, WHS 차이 부호 뜻, 개조식 문구', () => {
    expect(policy).toContain('<td class="num" :class="signClass(a.weight)">{{ a.weight }}</td>');
    expect(policy).toContain('PCC(당일 코스 상태 보정)');
    expect(policy).toContain('Score Differential(라운드별 핸디 환산 점수)');
    expect(policy).toContain('<strong>차이</strong> : Handicap Index − 기준핸디');
    const tpl = policy.slice(policy.indexOf('<template>'), policy.indexOf('<style scoped>'));
    expect(tpl).not.toMatch(/(임|함|됨|음)\.\s*$/m);
    expect(tpl).not.toMatch(/(임|함|됨|음)\.\s+\S/);
  });
});

describe('이성남 안내 문장(re10 P2)', () => {
  it('산정 줄은 27로 산정까지 완결된 문장', () => {
    expect(policy).toContain('만 적용해 27년 제안 {{ DORMANT_PROPOSAL_2027 }} · 2회 기록만으로 6타 인상은 근거 부족');
  });
});

describe('핸디 정책 re10 P2·P3', () => {
  const whs = policy.slice(policy.indexOf('id="sec-whs"'), policy.indexOf('id="sec-schedule"'));
  it('WHS 대조 표 375px 보조 줄은 비교 기준 "Index 차"를 값 앞에 붙인다 (본문·평균 줄 4곳)', () => {
    const caps = whs.match(/<small class="pw-only">[\s\S]*?<\/small>/g) ?? [];
    expect(caps).toHaveLength(4);
    for (const c of caps) {
      expect(c).toMatch(/^<small class="pw-only"><span class="pw-cap-base">Index 차<\/span> <span class="pw-cap-val">/);
    }
    expect(whs).not.toContain('diffClass');
  });
  it('이성남 안내 산정 줄은 "27로 산정"까지 완결', () => {
    expect(policy).toContain('<strong>{{ fmtSigned2(DORMANT_RAISE_2027.applied) }}</strong> 만 적용해 27년 제안 {{ DORMANT_PROPOSAL_2027 }} · 2회 기록만으로 6타 인상은 근거 부족');
    expect(policy).not.toMatch(/적용해 27 ·/);
  });
  it('저장 줄 문구는 live 영역이 아니고, 행동 필요 상태만 별도 live 영역이 읽는다', () => {
    expect(table).not.toMatch(/:id="ERROR_ID"[^>]*aria-live/);
    const live = table.slice(table.indexOf('const saveLiveMsg'), table.indexOf('const saveLiveMsg') + 700);
    expect(live).toContain("return '';");
    expect(live).not.toContain('저장하지 않은 변경');
  });
  it('머리·저장 줄 bar 버튼 7개 모두 640px 이상 터치 기기에서 44px', () => {
    const bars = table.match(/<Button[^>]*size="bar"[^>]*>/g) ?? [];
    expect(bars).toHaveLength(7);
    for (const b of bars) expect(b).toContain('sm:pointer-coarse:h-11');
  });
  it('문구 : Medalist 의미 방향 통일, 분모 어순', () => {
    expect(policy).toContain("meaning: 'Gross 최저타 → 핸디 인하(소폭)'");
    expect(policy).not.toContain('실력 입증');
    expect(policy).toContain('<li>기본 : 분모 12 (13명)</li>');
  });
});

describe('핸디 정책 re11 P2·P3', () => {
  const whs = policy.slice(policy.indexOf('id="sec-whs"'), policy.indexOf('id="sec-schedule"'));
  const sec6 = policy.slice(policy.indexOf('id="sec-limits"'), policy.indexOf('id="sec-course"'));
  it('WHS 차이 열은 증감 부호색(pp-up·pp-down)을 쓰지 않고 본문 잉크 + 부호만 둔다', () => {
    expect(whs).not.toMatch(/pp-up|pp-down|diffClass|signClass/);
    expect(policy).not.toContain('function diffClass');
    expect(whs).toContain('1번 표 「26년 대비」의 빨강·파랑과 뜻이 달라 색 없이 부호만 표시');
    expect(whs).not.toContain('색은 부호 보조');
  });
  it('6번 사례 값은 확정 시점 27년 기준(공용 스냅샷)과 WHS_ROWS 에서 계산하고, 본문에 숫자를 박지 않는다', () => {
    expect(policy).not.toContain('CONFIRMED_HUMANITY_2026_12_05');
    expect(policy).toMatch(/humanity: final - w\.std2027, final, change: final - w\.std2026/);
    expect(policy).not.toContain('남정곤 16 (인간미');
    expect(policy).not.toContain('정재욱 17 (인간미');
    expect(sec6).toMatch(/<template v-for="\(c, i\) in RAISE_CASES"/);
  });
  it('6번 사례의 확정 시점 인간미(확정값 − 27년 제안)는 남정곤 −2 · 정재욱 −4 (p17 마이그레이션과 같음)', () => {
    const sql = readFileSync('supabase/migrations/20261206000200_p17_handicap_humanity_range5.sql', 'utf-8');
    const rows: Record<string, number> = { 남정곤: 18, 정재욱: 21 };
    const hum: Record<string, number> = { 남정곤: -2, 정재욱: -4 };
    for (const name of Object.keys(rows)) {
      expect(policy).toMatch(new RegExp(`name: '${name}', index: [\\d.]+, std2026: \\d+, std2027: ${rows[name]} \\}`));
      expect(confirmed).toMatch(new RegExp(`${name}: ${rows[name]! + hum[name]!}[,\\s]`));
      expect(sql).toContain(`('${name}', ${rows[name]! + hum[name]!})`);
    }
  });
  it('6번 본문 첫 줄이 확정 시점 값 (접힌 제목은 re14 에서 한도 사례로 바뀜)', () => {
    const body = sec6.slice(sec6.indexOf('</summary>'));
    expect(body.indexOf('27년 기준(2026-12-05 확정 시점)')).toBeLessThan(body.indexOf('핸디 인상은 불이익이 아니라 혜택'));
  });
  it('휴면 포함 평균 절대차는 이름 붙은 상수 한 곳 (1.0타 고정)', () => {
    expect(policy).toContain("const DORMANT_MEAN_ABS_DIFF_2026 = '1.0';");
    expect(policy).toContain('평균 절대차 {{ DORMANT_MEAN_ABS_DIFF_2026 }}타');
  });
  it('참고 표 상자 10곳 모두 넘칠 때만 키보드 초점 영역이 된다', () => {
    const tpl = policy.slice(policy.indexOf('<template>'), policy.indexOf('<style scoped>'));
    const wraps = tpl.match(/<div [^>]*class="policy-table-wrap[^"]*"/g) ?? [];
    expect(wraps.length).toBeGreaterThanOrEqual(10);
    for (const w of wraps) expect(w).toContain('v-scroll-region');
    expect(policy).toMatch(/function syncScrollRegion[\s\S]*?overflowX === 'auto' && el\.scrollWidth > el\.clientWidth[\s\S]*?setAttribute\('tabindex', '0'\)[\s\S]*?setAttribute\('role', 'region'\)[\s\S]*?removeAttribute\('tabindex'\)/);
  });
  it('인간미 저장 확인 창의 스크롤 목록은 넘칠 때만 키보드 초점과 이름을 가진다', () => {
    const dlg = table.slice(table.indexOf('label="인간미 저장 확인"'), table.indexOf('label="인간미 변경 취소 확인"'));
    expect(dlg).toMatch(/<ul v-scroll-list class="[^"]*overflow-y-auto[^"]*">/);
    expect(dlg).not.toContain('tabindex="0"');
    expect(table).toMatch(/function syncScrollList[\s\S]*?el\.scrollHeight > el\.clientHeight[\s\S]*?setAttribute\('tabindex', '0'\)[\s\S]*?setAttribute\('aria-label', '인간미 변경 목록'\)[\s\S]*?removeAttribute\('tabindex'\)/);
  });
  it('증감 부호색은 policy.css 한 곳에서 정의한다', () => {
    expect(policyCss).toMatch(/\.pp-up \{\s+color: var\(--delta-up\);\s+\}\s+\.pp-down \{\s+color: var\(--delta-down\);/);
    expect(policy).not.toMatch(/^\s+\.pp-(up|down) \{/m);
    expect(table).not.toMatch(/^\s+\.pp-(up|down) \{/m);
  });
  it('머리글 부제에 적용 시점을 함께 적는다', () => {
    expect(policy).toContain('연말모임을 통해 확정된 핸디 · 2027년 1월 모임부터 적용</p>');
  });
});

describe('핸디 정책 re12 P2·P3', () => {
  const sec6 = policy.slice(policy.indexOf('id="sec-limits"'), policy.indexOf('id="sec-course"'));
  it('360px 증감 캡션 : 부모 td.num 의 nowrap 을 끊어 기준·값 사이에서 접힌다', () => {
    expect(policyCss).toMatch(/\.policy-table \.num \{[^}]*white-space: nowrap;/);
    expect(table).toMatch(/\.pp-sm-cap \{[^}]*white-space: normal;[^}]*\}/);
    expect(table).toMatch(/\.pp-sm-cap-base,\s+\.pp-sm-cap-val \{\s+white-space: nowrap;/);
  });
  it('6번 : 확정 줄에 방향(인상·인하)을 데이터로 적고, 인상 근거는 "산정 근거 · 인간미 반영 전" 묶음 안에 둔다', () => {
    expect(sec6).toContain('{{ changeWord(c.change) }}');
    expect(policy).toMatch(/function changeWord\(v: number\): string \{\s+return v > 0 \? '인상' : v < 0 \? '인하' : '유지';/);
    const group = sec6.slice(sec6.indexOf('산정(27년 제안) 근거 · 인간미 반영 전</h3>'));
    expect(sec6.indexOf('{{ changeWord(c.change) }}')).toBeLessThan(sec6.indexOf('산정(27년 제안) 근거 · 인간미 반영 전</h3>'));
    expect(group).toContain('핸디 인상은 불이익이 아니라 혜택');
    expect(group).toContain('두 회원 모두 26년 기준핸디가 실제 기량보다 낮게 묶인 상태');
    // 인간미 사유는 만들어 내지 않는다
    const raise = sec6.slice(sec6.indexOf('<summary>사례'));
    expect(raise.replace(/<!--[\s\S]*?-->/g, '')).not.toMatch(/사유/);
  });
  it('확정 후 수정 : 인간미 수정 시각·수정자를 읽고, 확정 시점 값(p17 검증 블록)과 비교해 판정한다', () => {
    expect(table).toContain("const HUM_COLUMNS = 'member_id, adj, updated_at, updated_by';");
    expect(table.match(/from\('handicap_humanity'\)\.select\(HUM_COLUMNS\)/g)?.length).toBe(2);
    expect(confirmed).toContain("export const CONFIRMED_ON = '2026-12-05';");
    expect(table).toMatch(/if \(updatedBy == null \|\| typeof updatedAt !== 'string'\) return null;/);
    expect(table).toMatch(/return day > CONFIRMED_ON \? day : null;/);
    const sql = readFileSync('supabase/migrations/20261206000200_p17_handicap_humanity_range5.sql', 'utf-8');
    const block = confirmed.slice(confirmed.indexOf('const CONFIRMED_FINAL_2027'), confirmed.indexOf('};', confirmed.indexOf('const CONFIRMED_FINAL_2027')));
    const pairs = [...block.matchAll(/([가-힣]+): (\d+)/g)];
    expect(pairs.length).toBe(15);
    for (const [, name, v] of pairs) expect(sql).toMatch(new RegExp(`\\('${name}',\\s+${v}\\)`));
  });
  it('확정 후 수정 : 표 성명 칸 배지·범례, 상세 ⑨ 라벨·보조 줄, 본인 요약, 정책 제목 아래 안내', () => {
    expect(table).toContain('<span v-if="confirmEditOf(r)" class="policy-flag pp-flag-edited">확정 후 수정</span>');
    expect(table).toContain('<span class="policy-flag pp-flag-edited">확정 후 수정</span>2026-12-05 확정 뒤 인간미 변경 · 1월 월간 핸디 자동 변경 안 됨');
    expect(table).toContain("confirmEditOf(selected) ? '27년 기준 (확정 후 수정)' : '27년 기준 (확정)'");
    expect(table).toContain('<template v-if="confirmedFinalOf(selected) !== null"> · 확정 시점 {{ confirmedFinalOf(selected) }}</template></template>');
    expect(table).toContain('edited: confirmEditOf(r),');
    expect(table).toMatch(/\.pp-flag-edited \{\s+border-color: var\(--humanity\);\s+color: var\(--humanity\);/);
    expect(table).toMatch(/watch\(confirmEdits, \(v\) => emit\('confirm-edits', v\), \{ immediate: true \}\);/);
    expect(policy).toContain('@confirm-edits="confirmEdits = $event"');
    expect(policy).toMatch(/<p v-if="confirmEdits\.count > 0" class="text-sm m-0">\s*<strong>확정 후 수정<\/strong> : \{\{ confirmEdits\.count \}\}명/);
  });
  it('쉬운 P3 : 인간미 "—" 뜻, ⑤ 부호색, 확인 창 주의 본문은 본문 잉크, 인간미 칸 버튼 커서', () => {
    expect(table).toContain('· — : 미입력(0으로 계산)</li>');
    expect(table).toContain('<span :class="deltaClass(selected.award_adj)">{{ fmtSigned2(selected.award_adj) }}</span>');
    const dlg = table.slice(table.indexOf('label="인간미 저장 확인"'), table.indexOf('label="인간미 변경 취소 확인"'));
    expect(dlg).toMatch(/role="note" class="[^"]*text-foreground"/);
    expect(dlg).not.toMatch(/role="note" class="[^"]*text-warning"/);
    expect(table).toMatch(/\.pp-hum-cell \{[^}]*cursor: pointer;/);
  });
  it('가까운 참조 이동 뒤 출발 버튼이 아직 보이면 "읽던 곳으로"를 거둔다', () => {
    expect(policy).toMatch(/function goRef[\s\S]*?setTimeout\(\(\) => \{[\s\S]*?getBoundingClientRect\(\)[\s\S]*?clearReturn\(\);[\s\S]*?\}, REF_SETTLE_MS\);/);
    expect(policy).toMatch(/onBeforeUnmount\(\(\) => \{[\s\S]*?clearTimeout\(refSettleTimer\);/);
  });
});

describe('핸디 정책 re13 P2·P3', () => {
  it('⑧ 한도 : 본문 원문은 유지하고, 설명·상세 창에 표본 부족 ±1 한도를 적는다 (6번 표 LIMITS 와 같은 규칙)', () => {
    expect(policy).toContain("const STEP8_FORMULA = '26년 기준핸디 + 증감   ※ −2 ~ +3 한도, 0.5는 올림';");
    expect(policy).toMatch(/no: '⑧',\s+name: '27년 제안',\s+formula: STEP8_FORMULA,/);
    expect(policy).toContain("detailFormula: STEP8_FORMULA.replace('−2 ~ +3 한도', '−2 ~ +3 한도(표본 부족 ±1)'),");
    expect(policy).toContain('표본 부족(가중 라운드 3.00 미만) ±1타. 적용자는 {ref} 참조');
    expect(policy).toMatch(/표본 부족\(가중 라운드 3\.00 미만\) ±1타[^\n]*\n\s+ref: \{ id: 'sec-limits', label: '6번 증감 한도' \}/);
    // 6번 표와 같은 기준
    expect(policy).toContain("{ kind: '표본 부족 시', limit: '±1타', reason: '가중 라운드 3.00 미만' }");
    // 상세 창 ⑧ 보조 줄 : 표본 부족 회원은 어떤 한도인지 밝힌다
    expect(table).toContain("selected.low_sample ? '표본 부족 ±1 한도 적용' : '한도 적용'");
    expect(table).toContain('<span v-else-if="selected.low_sample" class="pp-flag-low-text"> · 표본 부족 ±1 한도 이내</span>');
  });
  it('375px 성명 칸 : "확정 후 수정" 배지는 배지 안에서 줄을 바꿔 옆 칸으로 넘치지 않는다', () => {
    const narrow = table.slice(table.indexOf('@media (max-width: 639px)'), table.indexOf('@media (min-width: 640px) and (pointer: coarse)'));
    expect(narrow).toMatch(/\.pp-results tbody th \.pp-flag-edited \{\s+max-width: 100%;\s+white-space: normal;\s+word-break: keep-all;/);
  });
  it('쉬운 P3 : 제목 아래 확정 후 수정 한 줄(21차 축약), 좁은 화면 계수 캡션 부호색 바인딩 제거, 접기 제목 글자 크기 토큰', () => {
    expect(policy).not.toContain('1번 표에 「확정 후 수정」 표시');
    expect(policy).toContain('<small class="pw-only">계수 {{ e.coef }}</small>');
    expect(policyCss).toContain('font-size: var(--text-base, 1rem);');
  });
});

describe('핸디 정책 re14 P2·P3', () => {
  const sec6 = policy.slice(policy.indexOf('id="sec-limits"'), policy.indexOf('id="sec-course"'));
  const step = readFileSync('src/components/handicap/HandicapDetailStep.vue', 'utf-8');
  it('"증감" 두 뜻 분리 : 표 열은 "26년 대비", 6번·상세 ⑦⑧·인쇄 표는 "산정 증감"', () => {
    expect(table).toContain("{ key: 'final_change', label: '26년 대비', cls: 'num pp-hide-sm' },");
    expect(table).not.toContain("label: '증감'");
    expect(table).toContain('<li><strong>26년 대비</strong> : 27년 기준 − 26년 기준 (인간미 포함)');
    expect(table).toContain('label="산정 증감 (한도 적용 전)"');
    expect(table).toContain('한도 적용 후 산정 증감 <span');
    expect(table).toContain('<th scope="col">⑦ 한도 적용 전 산정 증감</th>');
    expect(table).toContain('<th scope="col">⑧ 한도 적용 후 산정 증감</th>');
  });
  it('인간미는 ⑧ 한도 적용 뒤 더한다 : 계산 순서(27년 기준 = std_hc + 인간미)와 6번·범례 문장이 같다', () => {
    expect(table).toMatch(/function finalOf\(r: Row\): number \{\s+return r\.std_hc \+ \(humanityOf\(r\) \?\? 0\);/);
    expect(sec6).toContain('<strong>인간미는 한도 적용 후 더함</strong> : 한도는 ⑦ → ⑧ 산정 증감에만 적용');
    expect(table).toContain('인간미는 한도 적용 후 더해 26년 대비가 한도를 넘을 수 있음');
  });
  it('확정 시점 27년 기준은 한 모듈(confirmed2027.ts)에서 결과 표·정책 6번이 함께 읽는다', () => {
    expect(table).toContain("import { CONFIRMED_FINAL_2027, CONFIRMED_ON } from '@/components/handicap/confirmed2027';");
    expect(policy).toContain("import { CONFIRMED_FINAL_2027 } from '@/components/handicap/confirmed2027';");
    expect(table).not.toMatch(/const CONFIRMED_(ON|FINAL_2027)\b/);
    expect(policy).not.toMatch(/const CONFIRMED_(ON|FINAL_2027)\b/);
  });
  it('6번 한도 적용자 목록은 결과 표 DB capped 행을 쓰고, 정적 상수는 대체값으로만 남는다', () => {
    expect(table).toMatch(/refreshFailed\.value = false;\s+emit\('capped-members', cappedMembersOf\(rows\.value\)\);/);
    expect(policy).toContain('@capped-members="liveCapped = $event"');
    expect(policy).toContain('const cappedList = computed<readonly CappedMember[]>(() => liveCapped.value ?? CAPPED_MEMBERS);');
    expect(sec6).toContain('<li v-for="m in cappedList" :key="m.name">');
    expect(sec6).not.toContain('v-for="m in CAPPED_MEMBERS"');
  });
  it('6번 사례 : 접힌 제목은 한도 사례, 확정 결과는 본문 한 줄, "확정 방향" 반복 줄 없음', () => {
    expect(sec6).toContain('<summary>사례 : 산정상 {{ RAISE_SUMMARY.proposals }}타 인상 {{ RAISE_CASES.length }}명 설명 ({{ RAISE_SUMMARY.names }})</summary>');
    expect(sec6).not.toContain('확정 방향');
    expect(sec6).not.toContain('RAISE_SUMMARY.pairs');
    expect(sec6.match(/v-for="\(c, i\) in RAISE_CASES"/g)).toHaveLength(1);
  });
  it('박영진 시상 예시 건수·합계는 행에서 계산한다 (본문에 −1.125 를 박지 않는다)', () => {
    expect(policy).toContain('<summary>예시 : 박영진 (시상 {{ AWARD_EXAMPLE.length }}건, 원점수 {{ AWARD_EXAMPLE_TOTAL }})</summary>');
    expect(policy).toContain('{{ AWARD_EXAMPLE_TOTAL }}</td>');
    expect(policy).not.toContain('<td class="num pp-down">−1.125</td>');
  });
  it('쉬운 P3 : 인간미 칸 낭독 이름 U+2212, 열 폭 클래스 일원화(!important·인라인 없음), 인쇄 흰색 사유, ⑨ 안내 왼쪽 줄, 확인 버튼 이름', () => {
    expect(table).toContain('${fmtSignedInt(HUMANITY_MIN)} ~ ${fmtSignedInt(HUMANITY_MAX)} 정수');
    expect(policy).not.toMatch(/<col style=/);
    expect(policy).not.toContain('!important');
    expect(policy).toMatch(/\.pp-w33 \{ width: 33%; \}/);
    expect(policy).toMatch(/토큰 예외\)\. \*\/\s+\.policy-page \{\s+background: #fff;/);
    expect(step).toContain('<dd v-if="$slots.note" class="hds-note"><slot name="note" /></dd>');
    expect(table).toMatch(/<template v-if="!humBlocked && confirmEditOf\(selected\)" #note>확정 후 수정/);
    expect(table).toContain("{{ saving ? '저장 중…' : '확정값 변경 저장' }}");
  });
  it('cappedMembersOf : DB 행에서 만든 목록이 정적 스냅샷(CAPPED_MEMBERS) 모양·순서와 같다', () => {
    const list = cappedMembersOf([
      { member_name: '이성남', raw_delta: 6.12, final_delta: 1, capped: true, low_sample: true },
      { member_name: '정재욱', raw_delta: 3.89, final_delta: 3, capped: true, low_sample: false },
      { member_name: '박영진', raw_delta: -1.51, final_delta: -1.51, capped: false, low_sample: false },
      { member_name: '신승민', raw_delta: 2.2, final_delta: 1, capped: true, low_sample: true },
      { member_name: '서종환', raw_delta: -2.4, final_delta: -2, capped: true, low_sample: false },
    ]);
    expect(list).toEqual([
      { name: '서종환', before: '−2.40', after: '−2.00', rule: '연 인하 2타' },
      { name: '정재욱', before: '+3.89', after: '+3.00', rule: '연 인상 3타' },
      { name: '신승민', before: '+2.20', after: '+1.00', rule: '표본 부족 ±1타' },
      { name: '이성남', before: '+6.12', after: '+1.00', rule: '표본 부족 ±1타' },
    ]);
    for (const m of list) expect(policy).toContain(`{ name: '${m.name}', before: '${m.before}', after: '${m.after}', rule: '${m.rule}' }`);
  });
});

describe('15차 P2 : 경고 글자 토큰·관리 실패 안내', () => {
  it('산정 표 낮음 표시 글자는 --warning-text, 테두리는 --warning', () => {
    expect(table).toMatch(/\.pp-flag-low[^}]*color: var\(--warning-text\)/);
  });
  it('회원 관리 실패 5종 모두 다음 행동 안내(UNKNOWN_REASON)로 끝난다', () => {
    expect(admin.match(/실패 · \$\{UNKNOWN_REASON\}/g)?.length).toBe(5);
  });
});

describe('16차 P2 : 산정 단계 이름·반복 안내 정리', () => {
  it('⑦ 단계 이름은 상세 창과 같은 \'산정 증감\'', () => {
    expect(policy).toContain("name: '산정 증감',");
    expect(policy).not.toContain("name: '증감',");
  });
  it('사례 끝의 인간미 순서 반복 문단을 두지 않는다', () => {
    expect(policy).not.toContain('위 인상폭은 산정(27년 제안) 기준');
  });
});

describe('17차 핸디 이성남 안내', () => {
  it('복귀 시 시작 핸디를 확정 값과 산식으로 밝힌다', () => {
    expect(policy).toContain('<strong>복귀 시 시작 핸디</strong>');
    expect(policy).toContain("CONFIRMED_FINAL_2027['이성남']");
    expect(policy).toContain('const DORMANT_PROPOSAL_2027 = 27;');
    expect(policy).toContain('fmtSignedInt(DORMANT_HUMANITY_2027)');
    expect(policy).toContain('<PolicySection id="sec-formula" no="2" title="산정 산식">');
  });
});

describe('19차 핸디 정리 (2027-01-02)', () => {
  it('6번 사례 카드·이성남 안내 한도 수치는 본문에 숫자를 박지 않는다 (20차 : 출처는 확정 시점 스냅샷)', () => {
    expect(policy).toContain('<strong>한도 적용</strong> : {{ RAISE_SUMMARY.limits }}');
    expect(policy).toContain('<strong>{{ fmtSigned2(DORMANT_RAISE_2027.raise) }}</strong>');
    expect(policy).not.toContain('잔여분 0.89');
    expect(policy).not.toContain('<strong>+6.12</strong>');
  });
  it('본문 참조 버튼 눌리는 범위는 위아래 줄을 덮지 않는다', () => {
    const css = readFileSync('src/components/handicap/policy.css', 'utf8');
    expect(css).toContain('inset: -0.25rem -0.25rem;');
    expect(css).not.toContain('inset: -0.75rem -0.25rem;');
  });
});

describe('20차 핸디 정리 (2027-01-02)', () => {
  const sec6 = policy.slice(policy.indexOf('id="sec-limits"'), policy.indexOf('id="sec-course"'));
  const raise = sec6.slice(sec6.indexOf('<summary>사례'));
  const raiseTpl = raise.replace(/<!--[\s\S]*?-->/g, '');
  it('P2-1 : 6번 사례 수치는 확정 시점 스냅샷 CASE_RAISE_2027 한 곳 (DB 현재값 cappedList 를 섞지 않는다)', () => {
    expect(policy).toMatch(/const CASE_RAISE_2027 = \{[\s\S]*?\} as const;/);
    expect(policy).toContain("{ name: '남정곤', over: 23.7, raise: 3, applied: 3, host: 1.5, award: 0.5 },");
    expect(policy).toContain("{ name: '정재욱', over: 27.6, raise: 3.89, applied: 3, host: 1.75, award: 0.49 },");
    expect(policy).toContain('const RAISE_CASES = CASE_RAISE_2027.members.map(');
    for (const gone of ['cappedOf', 'cappedJaewook', 'jaewookCarry', 'cappedSungnam', 'signedNum']) {
      expect(policy, gone).not.toContain(gone);
    }
    expect(raiseTpl).not.toContain('cappedList');
    // 사례 문단·비교 표에 수치를 박지 않는다
    for (const lit of ['+3.00', '+3.89', '1.50', '1.75', '+0.50', '+0.49', '23.7', '27.6', '8.7', '9.6', '2.5타', '3.4타', '목표 6.2', '고영춘(2.00)']) {
      expect(raiseTpl, lit).not.toContain(lit);
    }
    expect(raise).toContain('<tr v-for="c in RAISE_CASES" :key="c.name">');
    expect(raise).toContain('목표 {{ CASE_RAISE_2027.targetNet }} 대비');
    // 위 한도 적용자 목록은 그대로 DB capped 행
    expect(sec6).toContain('<li v-for="m in cappedList" :key="m.name">');
  });
  it('P2-1 : 스냅샷 값은 p15 한도 스냅샷(CAPPED_MEMBERS)과 맞는다', () => {
    expect(policy).toContain("{ name: '정재욱', before: '+3.89', after: '+3.00', rule: '연 인상 3타' },");
    expect(policy).toContain("{ name: '이성남', before: '+6.12', after: '+1.00', rule: '표본 부족 ±1타' },");
    expect(policy).toContain('const DORMANT_RAISE_2027 = { raise: 6.12, applied: 1 } as const;');
  });
  it('P2-1 : 이성남 안내 산정 줄도 확정 시점 스냅샷에서 읽는다', () => {
    const note = policy.slice(policy.indexOf('id="sec-dormant-note"'));
    expect(note).toContain('{{ fmtSigned2(DORMANT_RAISE_2027.raise) }}');
    expect(note).toContain('{{ fmtSigned2(DORMANT_RAISE_2027.applied) }}');
  });
  it('P2-2 : 사례 본문은 확정 시점 표기를 단 결론 한 줄이 먼저, 세부(확정 줄·근거 표·목록)는 그 아래', () => {
    const body = raise.slice(raise.indexOf('</summary>'));
    const verdict = body.indexOf('<strong>결론(2026-12-05 확정 시점 값)</strong> : {{ RAISE_SUMMARY.verdict }}');
    expect(verdict).toBeGreaterThan(-1);
    expect(verdict).toBeLessThan(body.indexOf('<strong>27년 기준(2026-12-05 확정 시점)</strong>'));
    expect(verdict).toBeLessThan(body.indexOf('<table'));
    expect(body.indexOf('<table')).toBeLessThan(body.indexOf('<strong>한도 적용</strong>'));
    expect(body).toContain('<strong>Host(최하위) 가중 횟수</strong>');
    expect(body).toContain('<strong>시상보정</strong> : 각각 {{ RAISE_SUMMARY.awards }} · 인상 방향으로 작용');
    expect(policy).toContain('중 연 3타 한도로 ${fmtSigned2(c.applied)}만 적용');
    expect(policy).toContain('(잔여분 ${c.carry.toFixed(2)} 는 2028년 산정에 이월)');
  });
});

describe('21차 핸디 정리 (2027-01-02)', () => {
  it('P2-1 : 1월 월간 핸디 안내는 표 범례 한 곳(회원 화면)과 저장 확인 창 주의 상자만, 머리말·상세 ⑨는 짧은 표시', () => {
    const flat = (s: string) => s.replace(/\s+/g, ' ');
    expect(flat(table).match(/1월 월간 핸디 자동 변경 안 됨/g)?.length).toBe(1);
    expect(table).toContain('<span class="policy-flag pp-flag-edited">확정 후 수정</span>2026-12-05 확정 뒤 인간미 변경 · 1월 월간 핸디 자동 변경 안 됨');
    expect(table).toContain('<strong>확정값 변경</strong> : 2026-12-05 연말모임 확정 27년 기준 수정 · 이미 적용된 1월 월간 핸디는 자동 변경 안 됨');
    expect(policy).not.toMatch(/1월 월간 핸디 자동 변경/);
    const head = policy.slice(policy.indexOf('<p v-if="confirmEdits.count > 0"'), policy.indexOf('</header>'));
    expect(head).toMatch(/<strong>확정 후 수정<\/strong> : \{\{ confirmEdits\.count \}\}명<template v-if="confirmEdits\.latest"> \(최근 \{\{ confirmEdits\.latest \}\}\)<\/template>\s*<\/p>/);
    const note = table.slice(table.indexOf('#note>확정 후 수정'));
    expect(note.slice(0, note.indexOf('</HandicapDetailStep>'))).not.toContain('1월 월간 핸디');
  });
  it('P2-2 : 정적 회원 이름·수치 목록과 WHS 표 머리에 2026-12-05 확정 시점 기준 표기', () => {
    const weights = policy.slice(policy.indexOf('id="sec-weights"'), policy.indexOf('id="sec-awards"'));
    expect(weights.indexOf('<li><strong>기준 시점</strong> : 2026-12-05 확정 시점 기록</li>')).toBeLessThan(weights.indexOf('손동현·이성남·신승민'));
    const attendSec = policy.slice(policy.indexOf('id="sec-attend"'));
    expect(attendSec.indexOf('<li><strong>기준 시점</strong> : 2026-12-05 확정 시점 기록</li>')).toBeLessThan(attendSec.indexOf('예외 : 이성남 분모 3'));
    const whs = policy.slice(policy.indexOf('id="sec-whs"'));
    expect(whs).toContain('<p class="policy-lead">외부 표준(WHS) 산출 결과와 기준핸디 비교 자료 · 2026-12-05 확정 시점 기록</p>');
    expect(whs.indexOf('2026-12-05 확정 시점 기록')).toBeLessThan(whs.indexOf('<table'));
  });
  it('P2-3 : 표 앞 리드는 한 줄로 축약, 내 줄 요약은 리드·표보다 먼저', () => {
    expect(table).toContain('<strong>27년 기준</strong> = 27년 제안 + <span class="pp-hum-legend">인간미</span> · 성명 눌러 근거');
    expect(table).not.toContain('성명 누르면 산식 ①~⑨ 단계별 근거');
    const self = table.indexOf('<div v-if="selfSummary" class="pp-self-sum">');
    expect(self).toBeGreaterThan(-1);
    expect(self).toBeLessThan(table.indexOf('<p class="pp-legend-lead">'));
    expect(self).toBeLessThan(table.indexOf('<table ref="tableEl"'));
  });
});
