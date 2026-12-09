import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { createServer } from "node:net";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const launcherDir = fileURLToPath(new URL(".", import.meta.url));
const self = fileURLToPath(import.meta.url);
const data = join(process.env.LOCALAPPDATA ?? "", "Jewckle");
const installed = join(data, "installed");
const settingsFile = join(data, "settings.json");
const runtimeFile = join(data, "runtime.json");
const logFile = join(data, "launcher.log");
const quickCssFile = join(data, "quickcss.css");
const focusScript = join(launcherDir, "focus.ps1");
const flackleExe = join(process.env.LOCALAPPDATA ?? "", "Flackle", "flackle-desktop.exe");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function log(message) {
  try {
    if (existsSync(logFile) && statSync(logFile).size > 1_000_000) rmSync(logFile, { force: true });
    writeFileSync(logFile, `[${new Date().toISOString()}] ${message}\n`, { flag: "a" });
  } catch {}
}

function notify(message) {
  console.error(`[Jewckle] ${message}`);
  try {
    spawnSync("powershell.exe", ["-NoProfile", "-Command", `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show('${message.replace(/'/g, "''")}', 'Jewckle')`], { windowsHide: true, timeout: 20000 });
  } catch {}
}

function fail(message) {
  log(message);
  console.error(`[Jewckle] ${message}`);
  notify(message);
  process.exit(1);
}

function manifest() {
  try {
    return JSON.parse(readFileSync(join(installed, "manifest.json"), "utf8"));
  } catch {
    return null;
  }
}

const version = () => manifest()?.version ?? "0.0.0";

function hostVersion() {
  const result = spawnSync("powershell.exe", ["-NoProfile", "-Command", `(Get-Item -LiteralPath '${flackleExe}').VersionInfo.ProductVersion`], { encoding: "utf8", windowsHide: true });
  return String(result.stdout ?? "").trim() || "0.0.0";
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}

const alive = pid => {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const appRunning = () => String(spawnSync("tasklist", ["/FI", "IMAGENAME eq flackle-desktop.exe", "/NH"], { encoding: "utf8" }).stdout ?? "").includes("flackle-desktop.exe");

function receipt() {
  try {
    return JSON.parse(readFileSync(runtimeFile, "utf8"));
  } catch {
    return null;
  }
}

function focusApp() {
  if (!existsSync(focusScript)) return;
  spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", focusScript], { windowsHide: true, timeout: 20000 });
}

function killApp() {
  spawnSync("taskkill", ["/IM", "flackle-desktop.exe", "/T", "/F"], { windowsHide: true });
}

function install(payload) {
  const source = payload ?? join(launcherDir, "..", "dist");
  const renderer = join(source, "renderer.js");
  if (!existsSync(flackleExe)) fail("Flackle is not installed. Install the Flackle desktop app first.");
  if (!existsSync(renderer)) fail(`Missing ${renderer}.`);
  const manifestFile = join(source, "jewckle.json");
  const info = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : { version: "1.0.0" };
  mkdirSync(installed, { recursive: true });
  copyFileSync(renderer, join(installed, "renderer.js"));
  for (const name of ["jewckle.mjs", "launch.vbs", "focus.ps1", "node.exe"]) {
    const from = join(launcherDir, name);
    if (existsSync(from)) copyFileSync(from, join(installed, name));
  }
  if (!existsSync(join(launcherDir, "node.exe"))) copyFileSync(process.execPath, join(installed, "node.exe"));
  writeFileSync(join(installed, "manifest.json"), JSON.stringify({ ...info, installedAt: new Date().toISOString(), hostVersion: hostVersion() }, null, 2));
  if (!existsSync(settingsFile)) writeFileSync(settingsFile, JSON.stringify({ version: info.version }));
  log(`Installed Jewckle ${info.version} for Flackle ${hostVersion()}.`);
  console.log(`[Jewckle] Installed ${info.version} for Flackle ${hostVersion()}.`);
}

function uninstall() {
  killApp();
  rmSync(installed, { recursive: true, force: true });
  rmSync(runtimeFile, { force: true });
  console.log("[Jewckle] Removed the installed files. Your settings are still in " + settingsFile + ".");
}

async function waitForTarget(port, deadline) {
  while (Date.now() < deadline) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(item => item.type === "page" && String(item.url).includes("flackle.com"));
      if (page?.webSocketDebuggerUrl) return page;
    } catch {}
    await sleep(250);
  }
  return null;
}

function cdp(url, handlers = {}) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let next = 0;
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener("open", () => resolve(), { once: true });
    socket.addEventListener("error", () => reject(new Error("CDP socket failed")), { once: true });
  });
  socket.addEventListener("message", event => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    if (message.id && pending.has(message.id)) {
      const entry = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message ?? "CDP error"));
      else entry.resolve(message.result);
      return;
    }
    if (message.method === "Runtime.bindingCalled") handlers.binding?.(message.params);
    if (message.method === "Page.loadEventFired") handlers.load?.();
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++next;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  return { ready, send, close: () => socket.close() };
}

function readSettings() {
  try {
    return JSON.parse(readFileSync(settingsFile, "utf8")) ?? {};
  } catch {
    return {};
  }
}

function writeSettings(value) {
  writeFileSync(settingsFile, JSON.stringify(value, null, 2));
}

const stampOf = text => createHash("sha256").update(text).digest("hex").slice(0, 16);

async function fetchBranding(videoId) {
  if (typeof videoId !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) throw new Error("That is not a valid YouTube video ID.");
  const response = await fetch(`https://sponsor.ajay.app/api/branding?videoID=${encodeURIComponent(videoId)}`, { signal: AbortSignal.timeout(6000) });
  if (response.status === 404) return { title: null, thumbnail: null };
  if (!response.ok) throw new Error(`DeArrow returned ${response.status}. Try again in a moment.`);
  const body = await response.json();
  const pick = list => {
    const entry = Array.isArray(body?.[list]) ? body[list].find(item => item && item.original !== true && (item.locked === true || typeof item.votes === "number")) : undefined;
    return entry ?? undefined;
  };
  const title = typeof pick("titles")?.title === "string" && pick("titles").title.trim() ? pick("titles").title.trim().slice(0, 300) : null;
  let thumbnail = pick("thumbnails")?.timestamp;
  if (typeof thumbnail !== "number" || !Number.isFinite(thumbnail)) {
    thumbnail = typeof body?.randomTime === "number" && typeof body?.videoDuration === "number" ? body.randomTime * body.videoDuration : null;
  }
  return { title, thumbnail: typeof thumbnail === "number" && Number.isFinite(thumbnail) && thumbnail >= 0 ? thumbnail : null };
}

function quickCss(request) {
  const op = request?.op;
  const text = existsSync(quickCssFile) ? readFileSync(quickCssFile, "utf8") : "";
  if (op === "open") {
    if (typeof request.text === "string" && request.text !== text) writeFileSync(quickCssFile, request.text);
    if (!existsSync(quickCssFile)) writeFileSync(quickCssFile, "");
    spawn("notepad.exe", [quickCssFile], { detached: true, stdio: "ignore", windowsHide: false }).unref();
    return { text: existsSync(quickCssFile) ? readFileSync(quickCssFile, "utf8") : "", stamp: stampOf(text) };
  }
  if (op === "write") {
    const value = typeof request.text === "string" ? request.text : "";
    if (value.length > 524288) throw new Error("Quick CSS is too long. Keep it under 512 KB.");
    writeFileSync(quickCssFile, value);
    return { stamp: stampOf(value) };
  }
  if (op === "read") return { text, stamp: stampOf(text) };
  throw new Error("Quick CSS asked for something Jewckle does not know.");
}

async function launch(hidden, force) {
  if (!existsSync(join(installed, "renderer.js"))) fail("Jewckle is not installed. Run the installer again.");
  if (!existsSync(flackleExe)) fail("Flackle is not installed. Install the Flackle desktop app first.");
  const current = receipt();
  if (!force && current && alive(Number(current.launcherPid)) && appRunning()) {
    focusApp();
    log("Jewckle is already open. Brought the window forward.");
    console.log("[Jewckle] Already open. Brought the window forward.");
    process.exit(0);
  }
  if (appRunning()) {
    log("Closing the running Flackle first.");
    killApp();
    await sleep(1500);
  }
  const port = await freePort();
  const args = `--remote-debugging-address=127.0.0.1 --remote-debugging-port=${port}`;
  const app = spawn(flackleExe, [], {
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: args },
    detached: false,
    stdio: "ignore",
    windowsHide: true
  });
  const session = randomUUID();
  writeFileSync(runtimeFile, JSON.stringify({ session, port, appPid: app.pid, launcherPid: process.pid, version: version(), hostVersion: hostVersion(), startedAt: new Date().toISOString() }, null, 2));
  log(`Started Flackle (pid ${app.pid}) on port ${port}.`);

  const target = await waitForTarget(port, Date.now() + 45000);
  if (!target) fail("Flackle did not start. Close any open Flackle window and try again.");
  const client = cdp(target.webSocketDebuggerUrl, { binding: value => void onBinding(value), load: () => void onLoad() });
  await client.ready;
  await client.send("Runtime.enable");
  await client.send("Page.enable");

  const binding = `jewckle_${randomUUID().replace(/-/g, "")}`;
  const state = { binding, client, config: null };
  try {
    await client.send("Runtime.addBinding", { name: binding });
  } catch {}

  const source = readFileSync(join(installed, "renderer.js"), "utf8");
  state.config = {
    version: version(),
    hostVersion: hostVersion(),
    session,
    binding,
    settings: readSettings()
  };

  async function onLoad() {
    try {
      if (!state.config) return;
      await client.send("Runtime.evaluate", { expression: `window.__JEWCKLE_CONFIG__ = ${JSON.stringify(state.config)};` });
      await client.send("Runtime.evaluate", { expression: source, awaitPromise: false });
      log("Injected the renderer.");
    } catch (error) {
      log(`Injection failed: ${error?.message ?? error}`);
    }
  }

  async function onBinding(params) {
    if (params.name !== binding) return;
    let request;
    try {
      request = JSON.parse(params.payload);
    } catch {
      return;
    }
    let result;
    let error = null;
    try {
      result = await handle(request.method, request.payload);
    } catch (failure) {
      error = failure instanceof Error ? failure.message : String(failure);
      log(`Call ${request.method} failed: ${error}`);
    }
    const reply = `window.__JEWCKLE__?.resolve(${request.id}, ${JSON.stringify(error)}, ${JSON.stringify(result ?? null)});`;
    try {
      await client.send("Runtime.evaluate", { expression: reply });
    } catch {}
  }

  async function handle(method, payload) {
    if (method === "save") {
      writeSettings(payload);
      state.config.settings = payload;
      return null;
    }
    if (method === "style") {
      const { id, text } = payload ?? {};
      const expression = `(() => {
        window.__JEWCKLE_STYLE__ = window.__JEWCKLE_STYLE__ || {};
        window.__JEWCKLE_STYLE__[${JSON.stringify(id)}] = ${JSON.stringify(text ?? "")};
        const all = Object.values(window.__JEWCKLE_STYLE__).join("\\n");
        let sheet = window.__JEWCKLE_SHEET__;
        if (!sheet) { sheet = new CSSStyleSheet(); window.__JEWCKLE_SHEET__ = sheet; document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
        sheet.replaceSync(all);
        return true;
      })()`;
      await client.send("Runtime.evaluate", { expression });
      return true;
    }
    if (method === "restart") {
      log("Restart requested.");
      const child = spawn(process.execPath, [self, "launch-hidden", "--restart"], { cwd: launcherDir, detached: true, stdio: "ignore", windowsHide: true });
      child.unref();
      setTimeout(() => process.exit(0), 500);
      return null;
    }
    if (method === "motion") {
      await client.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: payload ? "reduce" : "no-preference" }]
      });
      return null;
    }
    if (method === "branding") return fetchBranding(payload);
    if (method === "quickcss") return quickCss(payload ?? {});
    if (method === "uri") {
      if (typeof payload === "string" && /^https?:/i.test(payload)) spawn("cmd.exe", ["/c", "start", "", payload], { windowsHide: true, detached: true, stdio: "ignore" }).unref();
      return null;
    }
    if (method === "sync") {
      if (payload?.op === "load") return "";
      if (payload?.op === "clear" || payload?.op === "store") return null;
      throw new Error("Cloud Sync is not available in this launcher yet.");
    }
    if (method === "translate") throw new Error("Translation is not available in this launcher yet.");
    if (method === "sound") throw new Error("Sound downloads are not available in this launcher yet.");
    if (method === "image") throw new Error("Image downloads are not available in this launcher yet.");
    throw new Error(`Jewckle does not know the "${method}" call yet.`);
  }

  await onLoad();
  log("Jewckle is ready.");
  console.log(`[Jewckle] Started Flackle with Jewckle ${version()}.`);
  if (!hidden) console.log("[Jewckle] Close this window to leave it running in the background.");

  const stop = () => {
    try { client.close(); } catch {}
    rmSync(runtimeFile, { force: true });
    log("Launcher stopped.");
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  app.on("exit", () => {
    try { client.close(); } catch {}
    rmSync(runtimeFile, { force: true });
    log("Flackle closed. Launcher stopped.");
    process.exit(0);
  });
  setInterval(() => {
    if (!alive(app.pid)) stop();
  }, 3000);
}

const argv = process.argv.slice(2);
const command = argv.find(value => !value.startsWith("--")) ?? "launch";
const payloadIndex = argv.indexOf("--local");
const payload = payloadIndex >= 0 ? argv[payloadIndex + 1] : undefined;
const hidden = command === "launch-hidden";
const force = argv.includes("--restart") || argv.includes("--force");

if (command === "install" || command === "repair") install(payload);
else if (command === "uninstall") uninstall();
else if (command === "launch" || command === "launch-hidden") await launch(hidden, force);
else if (command === "help" || command === "--help" || command === "-h") {
  console.log("Jewckle launcher\n\n  jewckle            start Flackle with Jewckle (or focus it)\n  jewckle restart    close Flackle and start it again\n  jewckle install    copy the files into %LOCALAPPDATA%\\Jewckle\n  jewckle uninstall  remove the installed files\n");
} else if (command === "restart") {
  if (appRunning()) {
    killApp();
    await sleep(1500);
  }
  await launch(hidden, true);
} else {
  console.log(`Unknown command: ${command}`);
  process.exit(1);
}
