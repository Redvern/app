import { flackleExport } from "./flackleStores";
import type { PopupMenuItem } from "./popupMenu";
let cached: ((url: string) => Promise<void>) | undefined;
export function openExternal(url: string, notify: (message: string, level?: "info" | "error") => void): void {
  cached ??= flackleExport<(url: string) => Promise<void>>("openExternal:()=>", value => typeof value === "function");
  Promise.resolve().then(() => cached ? cached(url) : void window.open(url, "_blank", "noopener,noreferrer")).catch(error => notify(`Couldn't open the link: ${error instanceof Error ? error.message : String(error)}`, "error"));
}
export function searchItems(engines: readonly (readonly [string, string])[], query: string, notify: (message: string, level?: "info" | "error") => void, all = false): PopupMenuItem[] {
  const items: PopupMenuItem[] = engines.map(([name, prefix]) => ({
    label: name,
    icon: "search",
    image: `https://icons.duckduckgo.com/ip3/${new URL(prefix).host}.ico`,
    run: () => openExternal(prefix + encodeURIComponent(query), notify)
  }));
  if (all) items.push({
    label: "All",
    icon: "external",
    run: () => {
      for (const item of items.slice(0, -1)) item.run();
    }
  });
  return items;
}
