import { isRecord } from "../settings/schema";
const channel = "fm-extension";
const post = (message: Record<string, unknown>): void => window.postMessage({
  channel,
  ...message
}, location.origin);
export function serve(ask: (method: string, payload: unknown) => Promise<unknown>, version: string): void {
  let config: Promise<Record<string, unknown>> | undefined;
  const sendConfig = (): void => {
    config ??= ask("settings", null).then(settings => ({
      version,
      hostVersion: "Web",
      session: crypto.randomUUID(),
      binding: "",
      settings
    }), (error: unknown) => {
      config = undefined;
      throw error;
    });
    config.then(value => post({
      type: "config",
      config: value
    }), error => console.error("[Jewckle:extension] Could not load settings:", error));
  };
  window.addEventListener("message", event => {
    const data: unknown = event.data;
    if (event.source !== window || !isRecord(data) || data.channel !== channel) return;
    if (data.type === "ready") sendConfig();
    if (data.type !== "request" || typeof data.method !== "string") return;
    const id = data.id;
    ask(data.method, data.payload).then(result => post({
      type: "reply",
      id,
      error: null,
      result
    }), (error: unknown) => post({
      type: "reply",
      id,
      error: error instanceof Error ? error.message : String(error),
      result: null
    }));
  });
  sendConfig();
}
