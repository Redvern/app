export interface MessageInfo {
  id: string;
  author: string;
  authorId: string;
  text: string;
  time: string;
}

export function readRow(row: HTMLElement): MessageInfo {
  const author = row.querySelector<HTMLElement>("[data-user-card-trigger]");
  const text = [...row.querySelectorAll<HTMLElement>("p")].map(part => part.textContent ?? "").join(" ").replace(/\s+/g, " ").trim();
  const time = (row.textContent ?? "").match(/\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}\s*(?:AM|PM)/i)?.[0] ?? "";
  return {
    id: row.dataset.messageId ?? "",
    author: author?.textContent?.trim() ?? "",
    authorId: author?.getAttribute("data-user-card-trigger") ?? "",
    text,
    time
  };
}

export function parseTime(value: string): Date | null {
  const match = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return null;
  let hour = Number(match[4]);
  const evening = /pm/i.test(match[6] ?? "");
  if (evening && hour < 12) hour += 12;
  if (!evening && hour === 12) hour = 0;
  const date = new Date(Number(match[3]), Number(match[1]) - 1, Number(match[2]), hour, Number(match[5]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function ago(date: Date): string {
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  const months = Math.round(days / 30);
  return months < 12 ? `${months} mo ago` : `${Math.round(months / 12)} y ago`;
}

export const messageRows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>("[data-message-id]")];

export function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStore(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or disabled. The plugin keeps working in memory.
  }
}
