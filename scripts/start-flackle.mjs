import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { appCookies, cookiePayload, deletePayload, listAccounts, readAccount, removeAccount, saveAccount } from "./accounts.mjs";
import { connect, pageTarget } from "./cdp.mjs";

const project = fileURLToPath(new URL("..", import.meta.url));
const data = join(process.env.LOCALAPPDATA ?? "", "Redvern");
const dist = join(project, "dist");
const launcher = join(project, "launcher", "redvern.mjs");
const installed = join(data, "installed", "redvern.mjs");
const log = join(data, "redvern-launch.log");
const lock = join(data, "redvern.pid");

mkdirSync(data, { recursive: true });
const note = message => {
  try {
    if (existsSync(log) && statSync(log).size > 1_000_000) renameSync(log, join(data, "redvern-launch.old.log"));
  } catch {}
  try {
    appendFileSync(log, `[${new Date().toISOString()}] ${message}\n`);
  } catch {}
};

const alive = pid => {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

if (existsSync(lock)) {
  const owner = Number(readFileSync(lock, "utf8").trim());
  if (alive(owner)) {
    note(`A starter is already running (pid ${owner}).`);
    process.exit(0);
  }
}
writeFileSync(lock, String(process.pid));
process.on("exit", () => {
  try {
    rmSync(lock, { force: true });
  } catch {}
});

if (!existsSync(launcher)) {
  note(`Missing ${launcher}. Run pnpm build in ${project}.`);
  process.exit(1);
}

const isRunning = name => (spawnSync("tasklist", ["/FI", `IMAGENAME eq ${name}`, "/NH"], { encoding: "utf8", windowsHide: true }).stdout ?? "").toLowerCase().includes(name.toLowerCase());

const running = (() => {
  try {
    return JSON.parse(readFileSync(join(data, "runtime.json"), "utf8"));
  } catch {
    return null;
  }
})();
if (running && alive(Number(running.launcherPid)) && isRunning("flackle-desktop.exe")) {
  note("Redvern is already open. Bringing it forward.");
  spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(project, "launcher", "focus.ps1")], { windowsHide: true });
  process.exit(0);
}

async function waitForExit(name, timeout) {
  const deadline = Date.now() + timeout;
  while (isRunning(name) && Date.now() < deadline) await sleep(250);
  return !isRunning(name);
}

if (isRunning("flackle-desktop.exe")) {
  note("Flackle is open. Closing it to start with the mod.");
  spawnSync("taskkill", ["/IM", "flackle-desktop.exe", "/T"], { windowsHide: true });
  if (!(await waitForExit("flackle-desktop.exe", 8000))) {
    note("Flackle did not close in time. Ending it.");
    spawnSync("taskkill", ["/IM", "flackle-desktop.exe", "/T", "/F"], { windowsHide: true });
    await waitForExit("flackle-desktop.exe", 8000);
  }
}

const previous = (() => {
  try {
    return JSON.parse(readFileSync(join(data, "runtime.json"), "utf8"));
  } catch {
    return null;
  }
})();
if (previous && alive(Number(previous.launcherPid))) {
  note("An old launcher is open. Closing it.");
  spawnSync("taskkill", ["/PID", String(previous.launcherPid), "/T", "/F"], { windowsHide: true });
  await sleep(1000);
}

const digest = path => (existsSync(path) ? createHash("sha256").update(readFileSync(path)).digest("hex") : "");
const changed = digest(join(dist, "renderer.js")) !== digest(join(data, "installed", "renderer.js"));
const result = spawnSync(process.execPath, [launcher, changed ? "repair" : "install", "--local", dist], { cwd: project, encoding: "utf8", timeout: 180000, windowsHide: true });
note(`Install exit ${result.status}: ${`${result.stdout ?? ""}${result.stderr ?? ""}`.trim()}`);
if (result.status !== 0) note("Install did not finish. Starting the installed copy as it is.");

const shortcuts = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(project, "scripts", "set-shortcuts.ps1")], { encoding: "utf8", windowsHide: true });
note(`Shortcut exit ${shortcuts.status}: ${`${shortcuts.stdout ?? ""}${shortcuts.stderr ?? ""}`.trim()}`);

if (!existsSync(installed)) {
  note(`No installed launcher at ${installed}. Run "${launcher}" once to install.`);
  process.exit(1);
}

const child = spawn(process.execPath, [installed, "launch-hidden"], { cwd: data, detached: true, stdio: "ignore", windowsHide: true });
child.unref();
note(`Started the launcher (pid ${child.pid}).`);
const launcherPid = child.pid;

const receipt = () => {
  try {
    return JSON.parse(readFileSync(join(data, "runtime.json"), "utf8"));
  } catch {
    return null;
  }
};

const user = raw => {
  const value = raw?.user ?? raw ?? null;
  const id = value?.id ?? value?.user_id;
  if (!value || id === undefined || id === null) return null;
  return {
    id: String(id),
    username: typeof value.username === "string" ? value.username : "",
    displayName: typeof value.display_name === "string" ? value.display_name : typeof value.displayName === "string" ? value.displayName : "",
    avatar: typeof value.avatar_url === "string" ? value.avatar_url : typeof value.avatarUrl === "string" ? value.avatarUrl : ""
  };
};

async function applyCookies(cdp, target) {
  const current = appCookies((await cdp.send("Network.getAllCookies")).cookies ?? []);
  const keep = new Set((target?.cookies ?? []).map(cookie => cookie.name));
  for (const cookie of current) {
    if (keep.has(cookie.name)) continue;
    await cdp.send("Network.deleteCookies", deletePayload(cookie));
  }
  for (const cookie of target?.cookies ?? []) {
    const outcome = await cdp.send("Network.setCookie", cookiePayload(cookie));
    if (outcome?.success === false) note(`Could not restore the ${cookie.name} cookie.`);
  }
}

let cdp = null;
let savedId = "";
let savedAt = 0;
let quietUntil = 0;
let published = "";
let beatAt = 0;

async function waitReady(timeout) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      if (await cdp.value(`Boolean(window.__REDVERN__?.ready)`)) return true;
    } catch {}
    await sleep(200);
  }
  return false;
}

while (alive(launcherPid)) {
  try {
    const info = receipt();
    if (!info || !alive(Number(info.launcherPid))) {
      await sleep(1000);
      continue;
    }
    if (!cdp) {
      const target = await pageTarget(info.port);
      if (!target) {
        await sleep(1000);
        continue;
      }
      cdp = await connect(target.webSocketDebuggerUrl);
    }

    let request = null;
    const requestText = await cdp.value(`localStorage.getItem("fm-account-request")`);
    try {
      request = requestText ? JSON.parse(requestText) : null;
    } catch {
      request = null;
    }

    const meText = await cdp.value(`(async () => {
      try {
        const response = await fetch("/api/auth/me", { credentials: "include" });
        if (!response.ok) return "";
        return JSON.stringify(await response.json());
      } catch { return ""; }
    })()`);
    let me = null;
    try {
      me = meText ? user(JSON.parse(meText)) : null;
    } catch {
      me = null;
    }

    const ready = await cdp.value(`Boolean(window.__REDVERN__?.ready)`);

    if (request && Date.now() >= quietUntil) {
      if (me) {
        const cookies = appCookies((await cdp.send("Network.getAllCookies")).cookies ?? []);
        if (cookies.some(cookie => cookie.name === "access_token")) {
          saveAccount(data, { ...me, updatedAt: new Date().toISOString(), cookies });
          savedId = me.id;
          savedAt = Date.now();
        }
      }
      try {
        if (request.id && me && String(request.id) === me.id) {
          note("That account is already open.");
        } else if (request.action === "add") {
          await applyCookies(cdp, null);
          note("Cleared the session so a new account can sign in.");
        } else if (request.action === "remove" && request.id) {
          removeAccount(data, String(request.id));
          note(`Removed the saved session for ${request.id}.`);
          await cdp.value(`localStorage.setItem("fm-account-result", ${JSON.stringify("removed")})`);
        } else if (request.id) {
          const target = readAccount(data, String(request.id));
          if (target) {
            await applyCookies(cdp, target);
            note(`Restored the session for ${target.username || target.id}.`);
          } else {
            await cdp.value(`localStorage.setItem("fm-account-result", ${JSON.stringify("missing")})`);
          }
        }
      } catch (error) {
        note(`Switch failed: ${error instanceof Error ? error.message : String(error)}`);
        await cdp.value(`localStorage.setItem("fm-account-result", ${JSON.stringify("failed")})`);
      }
      await cdp.value(`localStorage.removeItem("fm-account-request")`);
      savedId = "";
      savedAt = 0;
      if (request.action === "remove") {
        const list = listAccounts(data).map(account => ({
          id: account.id,
          username: account.username,
          displayName: account.displayName,
          avatar: account.avatar,
          current: account.id === me?.id
        }));
        const encoded = JSON.stringify(list);
        await cdp.value(`localStorage.setItem("fm-accounts", ${JSON.stringify(encoded)})`);
        published = encoded;
        quietUntil = Date.now() + 800;
        continue;
      }
      await cdp.send("Page.reload");
      await waitReady(15000);
      quietUntil = Date.now() + 1200;
      continue;
    }

    if (me && ready && Date.now() >= quietUntil && (savedId !== me.id || Date.now() - savedAt > 60000)) {
      const cookies = appCookies((await cdp.send("Network.getAllCookies")).cookies ?? []);
      if (cookies.some(cookie => cookie.name === "access_token")) {
        saveAccount(data, { ...me, updatedAt: new Date().toISOString(), cookies });
        savedId = me.id;
        savedAt = Date.now();
        note(`Saved the session for ${me.username || me.id}.`);
      }
    }

    const list = listAccounts(data).map(account => ({
      id: account.id,
      username: account.username,
      displayName: account.displayName,
      avatar: account.avatar,
      updatedAt: account.updatedAt ?? "",
      current: account.id === me?.id
    }));
    const encoded = JSON.stringify(list);
    if (encoded !== published) {
      await cdp.value(`localStorage.setItem("fm-accounts", ${JSON.stringify(encoded)})`);
      published = encoded;
    }
    if (Date.now() - beatAt > 5000) {
      await cdp.value(`localStorage.setItem("fm-starter", ${JSON.stringify(JSON.stringify({ at: Date.now() }))})`);
      beatAt = Date.now();
    }
  } catch (error) {
    note(`Watcher: ${error instanceof Error ? error.message : String(error)}`);
    try {
      cdp?.close();
    } catch {}
    cdp = null;
    await sleep(2000);
  }
  await sleep(1500);
}

try {
  cdp?.close();
} catch {}
note("Flackle closed. Starter stopped.");
