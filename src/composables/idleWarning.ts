import { shallowRef } from 'vue';

/**
 * 자동 로그아웃 예고의 공유 상태.
 *
 * 예고는 일반 토스트가 아니다. 열린 확인 창(aria-modal)이 있으면 창 밖 토스트는
 * 낭독되지 않고 Tab 으로도 닿지 않는다(창이 초점을 가둔다). 그래서 예고는 이 상태
 * 하나를 두고, 창이 없으면 Toaster 가, 창이 열려 있으면 맨 위 Dialog 가 자기 안에
 * 그린다(IdleWarningNotice). 같은 순간 한 곳에만 보인다.
 *
 * useIdleLogout 이 값을 넣고 지운다. 의존성이 가벼워야 Dialog·Toaster 가 불러도
 * supabase 까지 끌려오지 않는다.
 */
export interface IdleWarningState {
  /** 로그아웃 예정 시각(ms). 남은 시간 표시용. */
  deadline: number;
  /** 낭독·표시 문구. 로그아웃 시각(HH:MM)과 연장 방법. */
  message: string;
}

export const idleWarning = shallowRef<IdleWarningState | null>(null);

/** 예고 영역 표지. 이 안을 누르는 동안은 예고를 걷지 않는다(누른 click 이 아래로 새지 않게). */
export const IDLE_WARNING_ATTR = 'data-idle-warning';

export function insideIdleWarning(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`[${IDLE_WARNING_ATTR}]`) !== null;
}

let continueHandler: (() => void) | null = null;

/** [계속 사용] 버튼이 부를 연장 동작. useIdleLogout 이 설치한다. */
export function setIdleContinueHandler(fn: (() => void) | null): void {
  continueHandler = fn;
}

/**
 * [계속 사용]. 화면 낭독기의 두 번 탭처럼 pointerdown·keydown 없이 click 만 오는
 * 경우에도 세션이 연장되도록 연장 동작을 직접 부른다.
 */
export function continueIdleSession(): void {
  continueHandler?.();
  idleWarning.value = null;
}
