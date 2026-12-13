import type { Plugin } from "../../api/types";
import redvern from "../../themes/redvern.css";
import liquid from "../../themes/modTheme.css";
import midnight from "../../themes/midnight.css";
import forest from "../../themes/forest.css";
import rose from "../../themes/rose.css";
import sand from "../../themes/sand.css";

const themes: Record<string, string> = { redvern, "liquid-glass": liquid, midnight, forest, rose, sand };
const choices = ["redvern", "liquid-glass", "midnight", "forest", "rose", "sand"] as const;

export default {
  id: "theme-clock", name: "Theme clock", description: "Switches between a day theme and a night theme at the hours you set.",
  version: "1.0.0", author: "redvern", tags: ["Look", "Utility"],
  enabledByDefault: false,
  settings: {
    day: { label: "Day theme", default: "sand", options: choices },
    night: { label: "Night theme", default: "redvern", options: choices },
    "day-start": { label: "Day starts at (hour, 0-23)", default: 7, min: 0, max: 23 },
    "night-start": { label: "Night starts at (hour, 0-23)", default: 20, min: 0, max: 23 }
  },
  start({ settings, resources }) {
    const dayStart = Number(settings["day-start"]);
    const nightStart = Number(settings["night-start"]);
    const dayCss = themes[String(settings.day)] ?? redvern;
    const nightCss = themes[String(settings.night)] ?? redvern;
    const isDay = (): boolean => {
      const hour = new Date().getHours();
      if (dayStart === nightStart) return hour >= dayStart;
      return dayStart < nightStart ? hour >= dayStart && hour < nightStart : hour >= dayStart || hour < nightStart;
    };
    let applied = "";
    const sheet = new CSSStyleSheet();
    let element: HTMLStyleElement | null = null;
    try {
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    } catch {
      element = document.createElement("style");
      element.dataset.fmRoot = "";
      document.head.append(element);
    }
    const apply = (): void => {
      const name = isDay() ? "day" : "night";
      if (name === applied) return;
      applied = name;
      const css = name === "day" ? dayCss : nightCss;
      if (element) element.textContent = css;
      else sheet.replaceSync(css);
    };
    apply();
    const timer = window.setInterval(apply, 60_000);
    resources.add(() => {
      window.clearInterval(timer);
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(entry => entry !== sheet);
      element?.remove();
    });
  }
} satisfies Plugin;
