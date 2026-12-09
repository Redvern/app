import type { Bridge } from "../api/types";
import type { CustomCss } from "../core/customCss";
import { isRecord } from "../settings/schema";
import type { SettingsStore } from "../settings/settingsStore";
const limit = 524288;
const interval = 1000;
function parse(value: unknown): {
  text?: string;
  stamp: string;
} | undefined {
  return isRecord(value) && typeof value.stamp === "string" ? {
    stamp: value.stamp,
    ...(typeof value.text === "string" ? {
      text: value.text
    } : {})
  } : undefined;
}
export function createExternalQuickCss(bridge: Required<Pick<Bridge, "quickCss">>, store: SettingsStore, customCss: CustomCss): {
  open(): Promise<void>;
  dispose(): void;
} {
  let timer = 0,
    stamp = "",
    known = "";
  let unobserve: (() => void) | undefined;
  const poll = async (): Promise<void> => {
    const file = parse(await bridge.quickCss({
      op: "read",
      stamp
    }).catch(() => undefined));
    if (!file || file.stamp === stamp) return;
    stamp = file.stamp;
    if (file.text === undefined || file.text === store.value.css.text || file.text.length > limit) return;
    known = file.text;
    await customCss.setText(file.text).catch(() => undefined);
  };
  const push = async (): Promise<void> => {
    const text = store.value.css.text;
    if (text === known) return;
    known = text;
    stamp = parse(await bridge.quickCss({
      op: "write",
      text
    }).catch(() => undefined))?.stamp ?? stamp;
  };
  const stop = (): void => {
    window.clearInterval(timer);
    timer = 0;
    unobserve?.();
    unobserve = undefined;
  };
  return {
    async open() {
      known = store.value.css.text;
      stamp = parse(await bridge.quickCss({
        op: "open",
        text: known
      }))?.stamp ?? "";
      stop();
      timer = window.setInterval(() => void poll(), interval);
      unobserve = store.observeChanges(() => void push());
    },
    dispose: stop
  };
}
