import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 로그인 화면 두 곳(전용 페이지·계정 창)이 같은 약속을 지키는지 소스로 확인하는 정적 테스트.
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const page = read('./Login.vue');
const modal = read('../components/LoginModal.vue');
const form = read('../components/LoginForm.vue');
const input = read('../components/ui/Input.vue');
const pinForm = read('../components/PinChangeForm.vue');

describe('로그인 화면 정적 점검', () => {
  it('회원 목록이 비면 불러오는 중·실패 사유·다시 시도를 보여 주고 로그인을 막는다', () => {
    for (const src of [form]) {
      expect(src).toContain('membersLoading');
      expect(src).toContain('dataError');
      expect(src).toContain('다시 시도');
      expect(src).toMatch(/:disabled="\w+ \|\| membersUnavailable"/);
    }
  });

  it('로그인 화면·계정 창은 같은 LoginForm 을 쓴다', () => {
    expect(page).toContain('<LoginForm');
    expect(modal).toContain('<LoginForm');
  });

  it('임시 PIN 안내가 로그인 폼·PIN 변경 폼에 있다', () => {
    expect(form).toContain('처음이면 관리자에게 받은 임시 PIN 입력');
    expect(pinForm).toContain('1111, 1234 같은 쉬운 숫자는 불가');
  });

  it('remember 기본값은 true, 초기화 때도 true, 유휴 한도 안내', () => {
    expect(form).toMatch(/const remember = ref\(true\)/);
    expect(form).toContain('remember.value = true;');
    expect(form).toContain('사용이 없으면 자동 로그아웃');
  });

  it('로그인 화면은 세션 종료 사유를 한 번 보여 준다', () => {
    expect(page).toContain('consumeSessionEndReason');
  });

  it('제목은 모임명 고정 표기', () => {
    expect(page).toContain('따만라자 골프모임</h1>');
  });

  it('Input 은 모바일 44px·16px(iOS 확대 방지), sm 이상은 40px·14px', () => {
    expect(input).toContain('h-11');
    expect(input).toContain('sm:h-10');
    expect(input).toMatch(/\btext-base\b/);
    expect(input).toContain('sm:text-sm');
  });
});
