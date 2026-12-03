// Thin wrapper over window.Telegram.WebApp. Outside Telegram (a normal browser while developing, or a
// portfolio visitor) it falls back to an in-page button so the app still works end to end.

interface BottomButton {
  setParams(p: { text?: string; is_visible?: boolean; is_active?: boolean; color?: string; text_color?: string }): void;
  onClick(cb: () => void): void;
  offClick(cb: () => void): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
}

interface WebApp {
  initData: string;
  initDataUnsafe: { user?: { first_name: string; language_code?: string } };
  colorScheme: "light" | "dark";
  ready(): void;
  expand(): void;
  close(): void;
  MainButton: BottomButton;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  HapticFeedback: { impactOccurred(s: "light" | "medium"): void; notificationOccurred(t: "success" | "error"): void };
  showAlert(message: string): void;
}

declare global {
  interface Window { Telegram?: { WebApp: WebApp } }
}

const wa = window.Telegram?.WebApp;
export const insideTelegram = Boolean(wa?.initData);

export function init() {
  if (!insideTelegram) {
    document.documentElement.dataset.browser = "";
    return;
  }
  wa!.ready();
  wa!.expand();
}

export const initData = () => (insideTelegram ? wa!.initData : "demo");
export const firstName = () => wa?.initDataUnsafe.user?.first_name ?? "";
export const languageCode = () => wa?.initDataUnsafe.user?.language_code ?? "";

export const haptic = {
  tap: () => insideTelegram && wa!.HapticFeedback.impactOccurred("light"),
  ok: () => insideTelegram && wa!.HapticFeedback.notificationOccurred("success"),
  fail: () => insideTelegram && wa!.HapticFeedback.notificationOccurred("error"),
};

export const alert = (msg: string) => (insideTelegram ? wa!.showAlert(msg) : window.alert(msg));
export const close = () => (insideTelegram ? wa!.close() : location.reload());

/** Show Telegram's own bottom button with this text; returns a cleanup for React effects. */
export function mainButton(text: string | null, onClick: () => void, busy = false): () => void {
  if (!insideTelegram) return () => {};
  const mb = wa!.MainButton;
  if (!text) {
    mb.setParams({ is_visible: false });
    return () => {};
  }
  mb.setParams({ text, is_visible: true, is_active: !busy });
  if (busy) mb.showProgress(false); else mb.hideProgress();
  mb.onClick(onClick);
  return () => mb.offClick(onClick);
}

export function backButton(onClick: (() => void) | null): () => void {
  if (!insideTelegram) return () => {};
  const bb = wa!.BackButton;
  if (!onClick) {
    bb.hide();
    return () => {};
  }
  bb.show();
  bb.onClick(onClick);
  return () => bb.offClick(onClick);
}
