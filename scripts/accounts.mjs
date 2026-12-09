import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { open, seal } from "./secrets.mjs";

export function accountsDirectory(data) {
  const directory = join(data, "accounts");
  mkdirSync(directory, { recursive: true });
  return directory;
}

const file = (data, id) => join(accountsDirectory(data), `${id.replace(/[^a-zA-Z0-9_-]/g, "")}.json`);

function parse(data, path) {
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    if (raw?.v === 1) return { account: open(raw, data), plain: false };
    return { account: raw, plain: true };
  } catch {
    return { account: null, plain: false };
  }
}

export function readAccount(data, id) {
  const path = file(data, id);
  if (!existsSync(path)) return null;
  const { account } = parse(data, path);
  return account?.id ? account : null;
}

export function saveAccount(data, account) {
  const path = file(data, account.id);
  const sealed = seal(account, data);
  if (sealed) {
    writeFileSync(path, JSON.stringify(sealed), { mode: 0o600 });
    return;
  }
  if (existsSync(path)) return;
  writeFileSync(path, JSON.stringify(account), { mode: 0o600 });
}

export function removeAccount(data, id) {
  try {
    unlinkSync(file(data, id));
  } catch {}
}

export function listAccounts(data) {
  const directory = accountsDirectory(data);
  const accounts = [];
  for (const name of readdirSync(directory)) {
    if (!name.endsWith(".json")) continue;
    const path = join(directory, name);
    const { account, plain } = parse(data, path);
    if (!account?.id) continue;
    accounts.push(account);
    if (plain) saveAccount(data, account);
  }
  return accounts.sort((a, b) => (a.username ?? "").localeCompare(b.username ?? ""));
}

export const appCookies = cookies => cookies.filter(cookie => String(cookie.domain ?? "").replace(/^\./, "").endsWith("flackle.com"));

export function cookiePayload(cookie) {
  const payload = {
    name: cookie.name,
    value: cookie.value,
    url: `https://flackle.com${cookie.path || "/"}`,
    secure: true,
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    expires: cookie.expires
  };
  if (cookie.partitionKey) payload.partitionKey = cookie.partitionKey;
  return payload;
}

export function deletePayload(cookie) {
  return { name: cookie.name, url: `https://flackle.com${cookie.path || "/"}` };
}
