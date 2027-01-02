import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 모달·컨트롤 공통 기준을 소스 문자열로 지킨다. 실제 렌더는 실기기에서 확인한다.
const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

const button = read('components/ui/Button.vue');
const select = read('components/ui/Select.vue');
const input = read('components/ui/Input.vue');
const dialog = read('components/ui/Dialog.vue');
const footer = read('components/ui/DialogFooter.vue');
const title = read('components/ui/DialogTitle.vue');
const tabsTrigger = read('components/ui/TabsTrigger.vue');
const loginModal = read('components/LoginModal.vue');
const attendance = read('components/AttendancePanel.vue');
const monthlyTable = read('components/MonthlyTable.vue');
const members = read('pages/AdminMembers.vue');
const toaster = read('components/ui/Toaster.vue');
const dropdown = read('components/ui/DropdownMenu.vue');

describe('컨트롤 글자 크기', () => {
  it('Button xs 는 모든 폭에서 13px, Input·Select 는 모바일 16px(iOS 확대 방지)·sm 이상 14px/13px', () => {
    expect(button).toMatch(/xs: '[^']*text-\[13px\][^']*'/);
    expect(button).not.toMatch(/xs: '[^']*sm:text-xs/);
    expect(select).toMatch(/default: '[^']*text-base sm:text-sm/);
    expect(select).toMatch(/xs: '[^']*text-base [^']*sm:text-\[13px\]/);
    expect(select).not.toContain('sm:text-xs');
    expect(input).toContain('text-base sm:text-sm');
  });

  it('MonthlyTable 툴바는 Select 글자 크기를 따로 덮어쓰지 않는다', () => {
    expect(monthlyTable).not.toContain('select-class="text-sm sm:text-xs"');
  });
});

describe('모달 구조', () => {
  it('제목은 18px 굵게, 닫기 버튼(44px) 자리를 비운다', () => {
    expect(title).toContain('text-lg');
    expect(title).toContain('font-bold');
    expect(title).toContain('pr-12');
  });

  it('하단 버튼 줄은 버튼 높이 44px, 모바일 두 칸', () => {
    expect(footer).toContain('[&>button]:h-11');
    expect(footer).toContain('grid-cols-2');
  });

  it('닫기 버튼은 44px 고정, 모달은 화면 높이 안에서 스크롤', () => {
    expect(dialog).toContain('h-11 w-11');
    expect(dialog).toContain('max-h-[calc(100dvh-2rem)]');
  });

  it('활성 탭은 그림자 대신 테두리', () => {
    expect(tabsTrigger).not.toContain('shadow-sm');
  });

  it('계정 창은 로그아웃을 이름 옆에 묶고 닫기 자리를 비운다', () => {
    expect(loginModal).toMatch(/flex items-center gap-3 pr-12/);
  });

  it('계정 창 로그아웃은 모바일 44px(size sm), 두 번째 탭 이름은 내용과 같은 "PIN 변경"', () => {
    expect(loginModal).toMatch(/<Button variant="outline" size="sm"[^>]*@click="handleLogout"/);
    expect(loginModal).toContain('<TabsTrigger value="pin">PIN 변경</TabsTrigger>');
    expect(loginModal).not.toContain('>계정</TabsTrigger>');
  });

  it('참석 패널은 이모지 대신 아이콘, 12px 라벨 없음', () => {
    expect(attendance).not.toMatch(/✅|🤔|❌/);
    expect(attendance).not.toContain('text-xs');
    expect(attendance).toContain('<DialogFooter>');
  });
});

describe('회원 관리 저장 창', () => {
  it('저장 창은 모두 저장 중 닫힘을 막는다 (busy)', () => {
    for (const flag of ['addSaving', 'roleSaving', 'dormantSaving', 'resetSaving', 'deleteSaving']) {
      expect(members).toContain(`:busy="${flag}"`);
    }
  });

  it('확인·입력 창은 모두 바깥 누르기로 닫히지 않는다 (삭제 창 포함)', () => {
    const dialogs = [...members.matchAll(/<Dialog\b[\s\S]*?>/g)].map((m) => m[0]);
    const confirmDialogs = dialogs.filter((d) => /:busy="(addSaving|roleSaving|dormantSaving|resetSaving|deleteSaving)"/.test(d));
    expect(confirmDialogs).toHaveLength(5);
    for (const d of confirmDialogs) expect(d).toContain(':close-on-outside="false"');
  });

  it('입력 창 두 개는 form 이라 Enter 로 제출된다', () => {
    expect(members).toContain('@submit.prevent="submitAdd()"');
    expect(members).toContain('@submit.prevent="submitDormant()"');
  });
});

describe('떠 있는 요소', () => {
  it('토스트·드롭다운은 그림자 대신 테두리, 토스트 안에 라이브 영역을 겹치지 않는다', () => {
    expect(toaster).not.toMatch(/shadow-(md|lg)/);
    expect(dropdown).not.toMatch(/shadow-(md|lg)/);
    // 오류 토스트는 polite 영역과 형제인 alert 영역에 담는다(re12). 토스트 하나하나·영역 안에는 role 을 두지 않는다.
    expect(toaster).not.toMatch(/t\.variant === 'destructive' \? 'alert'/);
    expect(toaster.match(/:role="region\.role"/g)?.length).toBe(1);
    expect(toaster.match(/role=/g)?.length).toBe(1);
    expect(toaster).toContain('min-h-11');
  });

  it('막힌 메뉴 항목의 이유 문구는 흐리게 하지 않는다', () => {
    expect(dropdown).not.toContain('disabled:opacity-50');
  });
});

const app = read('App.vue');
const textarea = read('components/ui/Textarea.vue');

describe('모달 이름 (re8 P2)', () => {
  it('DialogTitle 이 있으면 보이는 제목이 곧 낭독 이름(aria-labelledby)이다', () => {
    expect(dialog).toContain(':aria-labelledby="titleCount > 0 ? titleId : undefined"');
    expect(dialog).toContain(':aria-label="titleCount > 0 ? undefined : label"');
    expect(title).toContain(':id="link?.id"');
    expect(title).toContain('link?.register()');
  });

  it('강제 PIN 창의 label 대체값도 보이는 제목과 같다', () => {
    expect(app).toContain('label="처음 쓰는 PIN 정하기"');
    expect(app).toContain('<DialogTitle class="mb-0">처음 쓰는 PIN 정하기</DialogTitle>');
  });

  it('닫기 X 아이콘은 장식이다', () => {
    expect(dialog).toContain('<X class="h-4 w-4" aria-hidden="true" />');
  });
});

describe('오류 입력 표기 (DESIGN.md Inputs · Error)', () => {
  it('Input·Select·Textarea 모두 빨간 테두리 + bg-destructive/10 + 빨간 초점 링', () => {
    expect(input).toContain("ariaInvalid && 'border-destructive bg-destructive/10 focus-visible:ring-destructive'");
    expect(select).toContain('border-destructive bg-destructive/10 focus-visible:ring-destructive');
    expect(textarea).toContain('aria-invalid:bg-destructive/10 aria-invalid:focus-visible:ring-destructive');
  });
});
