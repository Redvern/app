import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export function accountsDirectory(data) {
  const directory = join(data, "accounts");
  mkdirSync(directory, { recursive: true });
  return directory;
}

const file = (data, id) => join(accountsDirectory(data), `${id.replace(/[^a-zA-Z0-9_-]/g, "")}.json`);

export function readAccount(data, id) {
  const path = file(data, id);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

export function saveAccount(data, account) {
  writeFileSync(file(data, account.id), JSON.stringify(account), { mode: 0o600 });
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
    try {
      const account = JSON.parse(readFileSync(join(directory, name), "utf8"));
      if (account?.id) accounts.push(account);
    } catch {}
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
