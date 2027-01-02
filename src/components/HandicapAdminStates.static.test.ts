import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 핸디 산정결과 표·관리자 회원 화면의 상태 표시와 확인 단계를 정적으로 점검한다.
const table = readFileSync('src/components/HandicapResultsTable.vue', 'utf-8');
const admin = readFileSync('src/pages/AdminMembers.vue', 'utf-8');
const policy = readFileSync('src/pages/HandicapPolicy.vue', 'utf-8');
const attend = readFileSync('src/components/AttendancePanel.vue', 'utf-8');
const policyCss = readFileSync('src/components/handicap/policy.css', 'utf-8');
const section = readFileSync('src/components/PolicySection.vue', 'utf-8');

describe('인간미 저장 확인', () => {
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
    expect(admin).toMatch(/<Button[^>]*@click="tempPinOpen = false">확인<\/Button>/);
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
  it('결과 표는 제안·인간미·색·배지 뜻을 표 위 범례로 설명한다', () => {
    expect(table).toContain('class="pp-legend"');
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
    expect(policy).toContain('CAPPED_MEMBERS.length');
    expect(policy).toMatch(/<ol[^>]*role="list"/);
  });
});

describe('핸디 정책 2027-01-01 감사 보강', () => {
  it('증감과 총합은 인간미를 더한 27년 기준으로 계산한다', () => {
    expect(table).toMatch(/function finalChange\(r: Row\)[\s\S]*finalOf\(r\)/);
    expect(table).toMatch(/27년 제안 \{\{ totalProposal \}\} →\s*<strong>27년 기준 \{\{ totalFinal \}\}/);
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
    expect(table).toMatch(/:id="ERROR_ID"[\s\S]*aria-live="polite"/);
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
    expect(table.match(/size="bar"/g)?.length).toBe(4);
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
