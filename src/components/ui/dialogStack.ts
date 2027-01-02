import { shallowReactive, type InjectionKey } from 'vue';

// 열려 있는 Dialog 를 연 순서대로 쌓는다. Esc 는 맨 위 창 하나만 닫는다.
// 반응형이다: 자동 로그아웃 예고를 그릴 곳(맨 위 창 안 / 창이 없으면 Toaster)을 이 값으로 정한다.
export const openDialogStack: symbol[] = shallowReactive<symbol[]>([]);

/**
 * Dialog 가 안쪽 DialogTitle 에 넘기는 제목 연결. 제목이 있으면 그 id 로
 * aria-labelledby 를 걸어 보이는 제목과 낭독 이름이 늘 같게 한다(WCAG 2.4.6).
 * 제목이 없는 창만 label prop(aria-label)을 이름으로 쓴다.
 */
export interface DialogTitleLink {
  id: string;
  register: () => void;
  unregister: () => void;
}
export const DIALOG_TITLE_KEY: InjectionKey<DialogTitleLink> = Symbol('dialog-title');
