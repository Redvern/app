import { log } from "../utils/logger";
let cached: Map<string, string> | undefined;
export function nativeClass(name: string): string {
  if (!cached) {
    cached = new Map();
    const collect = (rules: CSSRuleList): void => {
      for (const rule of rules) {
        if ("selectorText" in rule && typeof rule.selectorText === "string") for (const match of rule.selectorText.matchAll(/\b(V2(?:Button|Switch|TextInput)_[a-zA-Z]+__[a-zA-Z0-9_]+)\b/g)) {
          const value = match[1]!;
          cached!.set(value.split("__")[0]!, value);
        }
        if ("cssRules" in rule) collect((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        collect(sheet.cssRules);
      } catch (error) {
        log("ui", "Could not inspect a native stylesheet", error);
      }
    }
  }
  return cached.get(name) ?? "";
}
