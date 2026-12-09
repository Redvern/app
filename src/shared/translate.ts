import type { Translation } from "../api/types";
import { isRecord } from "../settings/schema";
const language = (value: unknown, auto: boolean): value is string => typeof value === "string" && (auto && value === "auto" || /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(value));
export async function translateText(payload: unknown): Promise<Translation> {
  if (!isRecord(payload) || typeof payload.text !== "string" || !payload.text.trim() || payload.text.length > 5000 || !language(payload.from, true) || !language(payload.to, false)) throw new Error("Invalid translation request");
  const response = await fetch("https://translate-pa.googleapis.com/v1/translate?" + new URLSearchParams({
    "params.client": "gtx",
    dataTypes: "TRANSLATION",
    key: "AIzaSyDLEeFI5OtFBwYBIoK_jj5m32rZK5CkCXA",
    "query.sourceLanguage": payload.from,
    "query.targetLanguage": payload.to,
    "query.text": payload.text
  }), {
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`Google Translate returned ${response.status}`);
  const data: unknown = await response.json();
  if (!isRecord(data) || typeof data.translation !== "string") throw new Error("Google Translate returned no translation");
  return {
    sourceLanguage: typeof data.sourceLanguage === "string" && language(data.sourceLanguage, false) ? data.sourceLanguage : payload.from,
    text: data.translation.slice(0, 20000)
  };
}
