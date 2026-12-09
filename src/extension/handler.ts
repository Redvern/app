import type { Settings } from "../api/types";
import { fetchBranding } from "../shared/dearrow";
import { translateText } from "../shared/translate";
import { defaults, validateSettings } from "../settings/schema";
export type Handler = (method: unknown, payload: unknown) => Promise<unknown>;
export function createHandler(load: () => Promise<unknown>, store: (settings: Settings) => Promise<void>, sync: (settings: Settings) => Promise<void> = async () => {}): Handler {
  return async (method, payload) => {
    if (method === "settings") {
      const stored = await load();
      const settings = stored === undefined ? defaults() : validateSettings(stored);
      await sync(settings);
      return settings;
    }
    if (method === "save") {
      const settings = validateSettings(payload);
      await store(settings);
      await sync(settings);
      return null;
    }
    if (method === "translate") return translateText(payload);
    if (method === "branding" && typeof payload === "string") return fetchBranding(payload);
    throw new Error("Unknown bridge operation");
  };
}
