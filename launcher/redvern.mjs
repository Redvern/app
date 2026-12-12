import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const launcherDir = fileURLToPath(new URL(".", import.meta.url));
const self = fileURLToPath(import.meta.url);
const data = join(process.env.LOCALAPPDATA ?? "", "Redvern");
const installed = join(data, "installed");
const settingsFile = join(data, "settings.json");
const runtimeFile = join(data, "runtime.json");
const logFile = join(data, "launcher.log");
const watchPidFile = join(data, "watch.pid");
const iconPidFile = join(data, "icon.pid");
const quickCssFile = join(data, "quickcss.css");
const updatesFile = join(data, "updates.json");
const updatesDir = join(data, "updates");
const focusScript = join(launcherDir, "focus.ps1");
const flackleExe = join(process.env.LOCALAPPDATA ?? "", "Flackle", "flackle-desktop.exe");
const startupDir = join(process.env.APPDATA ?? "", "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
const startupLink = join(startupDir, "Redvern.lnk");
const taskName = "Redvern";
// The old name, kept only so an install can move the old data over and remove
// the old startup entries.
const legacyData = join(process.env.LOCALAPPDATA ?? "", "Jewckle");
const legacyStartupLink = join(startupDir, "Jewckle.lnk");
const legacyTaskName = "Jewckle";
const taskFile = join(data, "task.xml");
const port = 9333;
const hostLockPort = 9334;
const debugArgs = `--remote-debugging-address=127.0.0.1 --remote-debugging-port=${port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function log(message) {
  try {
    if (existsSync(logFile) && statSync(logFile).size > 1_000_000) rmSync(logFile, { force: true });
    writeFileSync(logFile, `[${new Date().toISOString()}] ${message}\n`, { flag: "a" });
  } catch {}
}

function notify(message) {
  console.error(`[Redvern] ${message}`);
  try {
    const file = join(data, "notice.vbs");
    writeFileSync(file, `MsgBox "${String(message).replace(/"/g, '""')}", 16, "Redvern"\r\n`);
    spawn("cscript.exe", ["//nologo", file], { windowsHide: true, detached: true, stdio: "ignore" }).unref();
  } catch {}
}

function fail(message) {
  log(message);
  console.error(`[Redvern] ${message}`);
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

// Read the version straight from the exe. This keeps the launcher off PowerShell,
// which can stall for a long time on some PCs.
function hostVersion() {
  try {
    const buffer = readFileSync(flackleExe);
    const pe = buffer.readUInt32LE(0x3c);
    if (buffer.toString("latin1", pe, pe + 4) !== "PE\0\0") return "0.0.0";
    const coff = pe + 4;
    const sections = buffer.readUInt16LE(coff + 2);
    const optional = coff + 20;
    const optionalSize = buffer.readUInt16LE(coff + 16);
    const dirOffset = optional + (buffer.readUInt16LE(optional) === 0x20b ? 112 : 96);
    const resourceRva = buffer.readUInt32LE(dirOffset + 16);
    if (!resourceRva) return "0.0.0";
    let section = null;
    for (let index = 0; index < sections; index++) {
      const at = optional + optionalSize + index * 40;
      const virtualAddress = buffer.readUInt32LE(at + 12);
      const rawSize = buffer.readUInt32LE(at + 16);
      const virtualSize = buffer.readUInt32LE(at + 8);
      if (resourceRva >= virtualAddress && resourceRva < virtualAddress + Math.max(rawSize, virtualSize)) section = { virtualAddress, rawPointer: buffer.readUInt32LE(at + 20) };
    }
    if (!section) return "0.0.0";
    const base = section.rawPointer + (resourceRva - section.virtualAddress);
    const walk = (offset, id) => {
      const count = buffer.readUInt16LE(base + offset + 12) + buffer.readUInt16LE(base + offset + 14);
      for (let index = 0; index < count; index++) {
        const entry = base + offset + 16 + index * 8;
        if (buffer.readUInt32LE(entry) !== id) continue;
        const target = buffer.readUInt32LE(entry + 4);
        return target & 0x7fffffff;
      }
      return null;
    };
    const type = walk(0, 16);
    const name = type === null ? null : walk(type, 1);
    const lang = name === null ? null : walk(name, 0x409) ?? walk(name, 0);
    if (lang === null) return "0.0.0";
    const dataRva = buffer.readUInt32LE(base + lang);
    const dataSize = buffer.readUInt32LE(base + lang + 4);
    const start = section.rawPointer + (dataRva - section.virtualAddress);
    const block = buffer.subarray(start, start + dataSize);
    // The key is UTF-16, so read to its null terminator instead of searching
    // for an ASCII marker. The fixed info starts on the next 4 byte boundary.
    let keyEnd = 6;
    while (keyEnd + 1 < block.length && (block[keyEnd] !== 0 || block[keyEnd + 1] !== 0)) keyEnd += 2;
    const info = (keyEnd + 2 + 3) & ~3;
    if (block.readUInt32LE(info) !== 0xfeef04bd) return "0.0.0";
    const major = block.readUInt32LE(info + 8);
    const minor = block.readUInt32LE(info + 12);
    return `${major >>> 16}.${major & 0xffff}.${minor >>> 16}.${minor & 0xffff}`;
  } catch {
    return "0.0.0";
  }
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

function retireLegacyInstall() {
  spawnSync("schtasks", ["/Delete", "/TN", legacyTaskName, "/F"], { encoding: "utf8", windowsHide: true, timeout: 20000 });
  rmSync(legacyStartupLink, { force: true });
  if (!existsSync(legacyData)) return;
  try {
    const pid = Number(readFileSync(join(legacyData, "watch.pid"), "utf8").trim()) || 0;
    if (alive(pid)) {
      spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: 15000 });
      log(`Stopped the old Jewckle host (pid ${pid}).`);
    }
  } catch {}
}

// The old app kept settings and saved accounts under its old name. Move them
// once, so an upgrade keeps everything.
async function adoptLegacyData() {
  if (existsSync(data) || !existsSync(legacyData)) return;
  let last = null;
  // Windows can hold the old log for a moment after the old host stops, so
  // give the rename a few tries before falling back to a copy.
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      renameSync(legacyData, data);
      log("Moved the old Jewckle data into Redvern.");
      return;
    } catch (error) {
      last = error;
      await sleep(250);
    }
  }
  // Copy next to the target and rename when it is complete, so a half written
  // copy can never look like a finished install.
  const partial = `${data}.partial`;
  try {
    rmSync(partial, { recursive: true, force: true });
    cpSync(legacyData, partial, { recursive: true });
    renameSync(partial, data);
    log(`Copied the old Jewckle data into Redvern: ${last?.message ?? last}`);
    try {
      rmSync(legacyData, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {}
  } catch (copyError) {
    rmSync(partial, { recursive: true, force: true });
    log(`Could not move the old Jewckle data: ${copyError?.message ?? copyError}`);
  }
}

const appRunning = () => String(spawnSync("tasklist", ["/FI", "IMAGENAME eq flackle-desktop.exe", "/NH"], { encoding: "utf8", windowsHide: true }).stdout ?? "").includes("flackle-desktop.exe");

function focusApp() {
  if (!existsSync(focusScript)) return;
  try {
    spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", focusScript], { windowsHide: true, detached: true, stdio: "ignore" }).unref();
  } catch {}
}

function killApp() {
  spawnSync("taskkill", ["/IM", "flackle-desktop.exe", "/T", "/F"], { windowsHide: true });
}

async function waitForExit(timeout) {
  const deadline = Date.now() + timeout;
  while (appRunning() && Date.now() < deadline) await sleep(200);
  return !appRunning();
}

// Updates for both apps. Redvern comes from its GitHub releases, Flackle from
// the official download endpoint, which always points at the newest installer.
const releasesApi = "https://api.github.com/repos/Redvern/app/releases/latest";
const flackleDownload = "https://flackle.com/api/download";

const shortVersion = value => /^\d+\.\d+\.\d+\.0$/.test(value) ? value.slice(0, -2) : value;

function compareVersions(a, b) {
  const left = String(a ?? "").split(".").map(value => Number.parseInt(value, 10) || 0);
  const right = String(b ?? "").split(".").map(value => Number.parseInt(value, 10) || 0);
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference) return difference > 0 ? 1 : -1;
  }
  return 0;
}

const cleanVersion = value => String(value ?? "").trim().replace(/^v/i, "").split(/[^\d.]/)[0];

function readUpdates() {
  try {
    return JSON.parse(readFileSync(updatesFile, "utf8")) ?? {};
  } catch {
    return {};
  }
}

function writeUpdates(value) {
  writeFileSync(updatesFile, JSON.stringify(value, null, 2));
}

async function downloadFile(url, file) {
  mkdirSync(updatesDir, { recursive: true });
  const response = await fetch(url, { redirect: "follow", headers: { "User-Agent": "Redvern" }, signal: AbortSignal.timeout(300000) });
  if (!response.ok) throw new Error(`The download stopped with ${response.status}.`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 1_000_000 || buffer.toString("latin1", 0, 2) !== "MZ") throw new Error("That download is not a Windows installer.");
  const partial = `${file}.part`;
  writeFileSync(partial, buffer);
  renameSync(partial, file);
  log(`Downloaded ${file} (${Math.round(buffer.length / 1024)} KB).`);
  return file;
}

async function latestRedvern() {
  try {
    const response = await fetch(releasesApi, { headers: { "User-Agent": "Redvern", Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}.`);
    const release = await response.json();
    const latest = cleanVersion(release.tag_name);
    if (!latest) throw new Error("GitHub did not name a release.");
    const asset = (release.assets ?? []).find(item => /^Redvern-Setup-.*\.exe$/i.test(item.name));
    return { latest, url: asset?.browser_download_url ?? "", size: asset?.size, page: release.html_url ?? "" };
  } catch (error) {
    // Some networks block api.github.com but still serve the release page.
    log(`GitHub API check failed, trying the release page: ${error?.message ?? error}`);
    const response = await fetch("https://github.com/Redvern/app/releases/latest", { redirect: "manual", headers: { "User-Agent": "Redvern" }, signal: AbortSignal.timeout(15000) });
    const location = response.headers.get("location") ?? "";
    const match = location.match(/\/releases\/tag\/v?([\d.]+)/i);
    if (!match) throw new Error("GitHub did not say which release is latest.");
    const latest = match[1];
    return {
      latest,
      url: `https://github.com/Redvern/app/releases/download/v${latest}/Redvern-Setup-${latest}.exe`,
      page: location || `https://github.com/Redvern/app/releases/tag/v${latest}`
    };
  }
}

async function checkRedvern(download) {
  const current = version();
  const release = await latestRedvern();
  const latest = release.latest;
  const entry = { current, latest, available: compareVersions(latest, current) > 0, ready: false, url: release.url, page: release.page };
  if (entry.available && download && release.url) {
    const file = join(updatesDir, `Redvern-Setup-${latest}.exe`);
    if (!existsSync(file) || (release.size && statSync(file).size !== release.size)) await downloadFile(release.url, file);
    entry.file = file;
    entry.ready = true;
  }
  return entry;
}

async function checkFlackle(download) {
  const current = shortVersion(hostVersion());
  const response = await fetch(flackleDownload, { redirect: "manual", headers: { "User-Agent": "Redvern" }, signal: AbortSignal.timeout(15000) });
  const location = response.headers.get("location") ?? "";
  const match = location.match(/Flackle_(\d+(?:\.\d+)+)_x64-setup\.exe/i);
  if (!match) throw new Error("Flackle did not say where its installer is.");
  const latest = match[1];
  const entry = { current, latest, available: compareVersions(latest, current) > 0, ready: false, url: location };
  if (entry.available && download) {
    const file = join(updatesDir, `Flackle_${latest}_x64-setup.exe`);
    if (!existsSync(file) || statSync(file).size < 1_000_000) await downloadFile(location, file);
    entry.file = file;
    entry.ready = true;
  }
  return entry;
}

function pruneUpdates(state) {
  try {
    const keep = new Set([state.redvern?.file, state.flackle?.file].filter(Boolean));
    for (const name of readdirSync(updatesDir)) {
      if (!/\.exe$/i.test(name)) continue;
      const file = join(updatesDir, name);
      if (!keep.has(file)) rmSync(file, { force: true });
    }
  } catch {}
}

async function checkUpdates(download = true) {
  const previous = readUpdates();
  const [redvern, flackle] = await Promise.allSettled([checkRedvern(download), checkFlackle(download)]);
  const state = { checkedAt: new Date().toISOString() };
  for (const [key, result] of [["redvern", redvern], ["flackle", flackle]]) {
    state[key] = result.status === "fulfilled" ? result.value : { ...(previous[key] ?? {}), error: result.reason?.message ?? String(result.reason) };
  }
  writeUpdates(state);
  pruneUpdates(state);
  log(`Update check: Redvern ${state.redvern?.latest ?? "?"}, Flackle ${state.flackle?.latest ?? "?"}.`);
  return state;
}

function installRedvern(file, relaunch = true) {
  if (!file || !existsSync(file)) throw new Error("The Redvern update is not downloaded.");
  log(`Starting the Redvern update from ${file}.`);
  const env = { ...process.env, REDVERN_SILENT: "1" };
  if (relaunch) env.REDVERN_RELAUNCH = "1";
  const child = spawn(file, [], { env, detached: true, stdio: "ignore", windowsHide: true });
  child.unref();
  return child;
}

async function installFlackle(file) {
  if (!file || !existsSync(file)) throw new Error("The Flackle update is not downloaded.");
  log(`Installing Flackle from ${file}.`);
  killApp();
  await waitForExit(10000);
  const result = spawnSync(file, ["/S"], { windowsHide: true, timeout: 300000 });
  if (result.status !== 0) throw new Error(`The Flackle installer stopped with code ${result.status}.`);
  log(`Flackle is now ${hostVersion()}.`);
  return hostVersion();
}

// A downloaded update is applied on the next start, while Flackle is closed.
// The Redvern setup starts the host and Flackle again by itself.
async function applyPending(options = {}) {
  const state = readUpdates();
  const redvern = state.redvern;
  if (redvern?.ready && redvern.file && existsSync(redvern.file) && compareVersions(redvern.latest, version()) > 0) {
    return { target: "redvern", child: installRedvern(redvern.file, options.relaunch !== false) };
  }
  const flackle = state.flackle;
  if (flackle?.ready && flackle.file && existsSync(flackle.file) && compareVersions(flackle.latest, hostVersion()) > 0) {
    await installFlackle(flackle.file);
    rmSync(flackle.file, { force: true });
    return { target: "flackle" };
  }
  return null;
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

function watcherPid() {
  try {
    return Number(readFileSync(watchPidFile, "utf8").trim()) || 0;
  } catch {
    return 0;
  }
}

function readEnv(name) {
  const result = spawnSync("reg", ["query", "HKCU\\Environment", "/v", name], { encoding: "utf8", windowsHide: true, timeout: 15000 });
  if (result.status !== 0) return "";
  for (const line of String(result.stdout ?? "").split(/\r?\n/)) {
    const match = line.match(/REG_(?:SZ|EXPAND_SZ)\s+(.*)$/);
    if (match) return match[1].trim();
  }
  return "";
}

function writeEnv(name, value) {
  const result = spawnSync("setx", [name, value], { encoding: "utf8", windowsHide: true, timeout: 15000 });
  if (result.status !== 0) log(`Could not save ${name}: ${`${result.stdout ?? ""}${result.stderr ?? ""}`.trim()}`);
}

// WebView2 adds these arguments to every app that starts after the variable is set.
// That is what lets Redvern attach to a Flackle that the user started on their own.
function hostArguments(persist) {
  const current = readEnv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS");
  const kept = current.split(/\s+/).filter(Boolean).filter(token => !token.startsWith("--remote-debugging-"));
  const value = [...kept, ...debugArgs.split(" ")].join(" ");
  if (persist && value !== current) {
    if (value.length > 900) log("The WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS value is long, so the debug flags were not saved.");
    else writeEnv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", value);
  }
  return value;
}

const xmlText = text =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The task runs the host every minute, which also covers sign in. A logon trigger
// needs administrator rights, so it is not used. The host exits at once when it is
// already open, so this keeps one host alive without a stray window.
function taskXml(vbs) {
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Author>Redvern</Author>
    <Description>Starts the Redvern host so it can attach to Flackle.</Description>
  </RegistrationInfo>
  <Triggers>
    <TimeTrigger>
      <StartBoundary>2020-01-01T00:00:00</StartBoundary>
      <Enabled>true</Enabled>
      <Repetition>
        <Interval>PT1M</Interval>
        <StopAtDurationEnd>false</StopAtDurationEnd>
      </Repetition>
    </TimeTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT10M</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>wscript.exe</Command>
      <Arguments>&quot;${xmlText(vbs)}&quot;</Arguments>
      <WorkingDirectory>${xmlText(installed)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`;
}

// A shortcut in the startup folder runs the host the moment the user signs in,
// so Redvern is there before Flackle opens. No admin rights needed.
function makeStartupLink(vbs) {
  if (!startupDir) return;
  mkdirSync(startupDir, { recursive: true });
  const file = join(data, "startup-link.vbs");
  const icon = join(installed, "redvern.ico");
  const lines = [
    'Set shell = CreateObject("WScript.Shell")',
    `Set link = shell.CreateShortcut("${startupLink}")`,
    'link.TargetPath = shell.ExpandEnvironmentStrings("%WINDIR%") & "\\System32\\wscript.exe"',
    `link.Arguments = Chr(34) & "${vbs}" & Chr(34)`,
    `link.WorkingDirectory = "${installed}"`,
    'link.Description = "Redvern background host"',
    `link.IconLocation = "${icon},0"`,
    "link.Save",
    ""
  ];
  try {
    // cscript reads a .vbs as ANSI unless it has a BOM, and profile paths can be non ASCII.
    writeFileSync(file, "\ufeff" + lines.join("\r\n"), "utf16le");
    const result = spawnSync("cscript.exe", ["//nologo", file], { encoding: "utf8", windowsHide: true, timeout: 20000 });
    if (result.status !== 0) log(`Could not make the startup shortcut: ${`${result.stdout ?? ""}${result.stderr ?? ""}`.trim()}`);
  } catch (error) {
    log(`Could not make the startup shortcut: ${error?.message ?? error}`);
  } finally {
    rmSync(file, { force: true });
  }
}

function clearHostArguments() {
  const current = readEnv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS");
  if (!current) return;
  const kept = current.split(/\s+/).filter(Boolean).filter(token => !token.startsWith("--remote-debugging-"));
  if (kept.length) writeEnv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", kept.join(" "));
  else spawnSync("reg", ["delete", "HKCU\\Environment", "/v", "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "/f"], { encoding: "utf8", windowsHide: true, timeout: 15000 });
}

function setStartup(on) {
  if (!on) {
    rmSync(startupLink, { force: true });
    spawnSync("schtasks", ["/Delete", "/TN", taskName, "/F"], { encoding: "utf8", windowsHide: true, timeout: 20000 });
    return;
  }
  const vbs = join(installed, "watch.vbs");
  if (!existsSync(vbs)) return;
  makeStartupLink(vbs);
  try {
    writeFileSync(taskFile, "\ufeff" + taskXml(vbs), "utf16le");
    const result = spawnSync("schtasks", ["/Create", "/TN", taskName, "/XML", taskFile, "/F"], { encoding: "utf8", windowsHide: true, timeout: 30000 });
    if (result.status !== 0) {
      log(`Could not set up the background host: ${`${result.stdout ?? ""}${result.stderr ?? ""}`.trim()}`);
    }
  } catch (error) {
    log(`Could not set up the background host: ${error?.message ?? error}`);
  } finally {
    rmSync(taskFile, { force: true });
  }
}


function find(name) {
  for (const folder of [launcherDir, join(launcherDir, "..", "dist"), join(launcherDir, "..", "scripts")]) {
    const file = join(folder, name);
    if (existsSync(file)) return file;
  }
  return null;
}

// Flackle owns the taskbar button, so Redvern swaps the icon on its window.
// seticon.exe stays alive to keep the icon handles valid while the window is open.
function iconHostPid() {
  try {
    return Number(readFileSync(iconPidFile, "utf8")) || 0;
  } catch {
    return 0;
  }
}

// A saved pid can belong to another process after Windows reuses it, and this
// one gets killed on install, so check the name before trusting it.
function iconAlive(pid) {
  if (!pid || !alive(pid)) return false;
  try {
    return String(spawnSync("tasklist", ["/FI", `PID eq ${pid}`, "/NH"], { encoding: "utf8", windowsHide: true }).stdout ?? "").toLowerCase().includes("seticon.exe");
  } catch {
    return true;
  }
}

function stopIcon() {
  const pid = iconHostPid();
  if (iconAlive(pid)) spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: 15000 });
  rmSync(iconPidFile, { force: true });
}

// Flackle's own shortcuts keep Flackle's icon when the app is closed. Point them
// at the Redvern icon, so the desktop, the Start menu and a pinned taskbar button
// match the open window. The target is left alone.
function shortcutRoots() {
  const user = process.env.USERPROFILE ?? "";
  const appData = process.env.APPDATA ?? "";
  return [
    join(user, "Desktop"),
    join(user, "OneDrive", "Desktop"),
    join(process.env.PUBLIC ?? "", "Desktop"),
    join(appData, "Microsoft", "Windows", "Start Menu", "Programs"),
    join(process.env.PROGRAMDATA ?? "", "Microsoft", "Windows", "Start Menu", "Programs"),
    join(appData, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar")
  ].filter(folder => folder && existsSync(folder));
}

function setShortcutIcons(restore = false) {
  const roots = shortcutRoots();
  if (!roots.length) return;
  const oldIcon = join(installed, "redvern.ico");
  const newIcon = restore ? flackleExe : oldIcon;
  if (!restore && !existsSync(newIcon)) return;
  const file = join(data, "shortcut-icons.vbs");
  const lines = [
    'Set fso = CreateObject("Scripting.FileSystemObject")',
    'Set shell = CreateObject("WScript.Shell")',
    `icon = "${newIcon}"`,
    `old = "${oldIcon}"`,
    `mode = "${restore ? "clear" : "set"}"`,
    "seen = 0",
    "changed = 0",
    "Sub Test(path)",
    "  On Error Resume Next",
    "  Set link = shell.CreateShortcut(path)",
    "  If Err.Number <> 0 Then Err.Clear : Exit Sub",
    "  name = LCase(fso.GetFileName(link.TargetPath))",
    "  args = LCase(link.Arguments)",
    "  current = LCase(link.IconLocation)",
    "  If Err.Number <> 0 Then Err.Clear : Exit Sub",
    "  match = False",
    "  If mode = \"clear\" Then",
    "    match = (current = LCase(old & \",0\"))",
    "  Else",
    `    legacy = LCase(link.TargetPath & " " & link.Arguments)`,
    `    stale = (InStr(legacy, "\\jewckle\\") > 0) And (InStr(legacy, "launch.vbs") > 0)`,
    "    If stale Then",
    `      link.TargetPath = "${flackleExe}"`,
    `      link.Arguments = ""`,
    `      link.WorkingDirectory = "${dirname(flackleExe)}"`,
    `      link.Description = "Flackle with Redvern"`,
    `      link.IconLocation = icon & ",0"`,
    "      Err.Clear",
    "      link.Save",
    "      If Err.Number = 0 Then changed = changed + 1",
    "    Else",
    "      own = InStr(args, \"start-flackle.vbs\") > 0",
    "      If Not own Then",
    "        own = (name = \"flackle-desktop.exe\") And (LCase(fso.GetFileName(path)) = \"flackle.lnk\" Or InStr(LCase(link.Description), \"flackle\") > 0)",
    "      End If",
    "      If own Then match = (current <> LCase(icon & \",0\"))",
    "    End If",
    "  End If",
    "  seen = seen + 1",
    "  If match Then",
    "    link.IconLocation = icon & \",0\"",
    "    link.Save",
    "    If Err.Number = 0 Then changed = changed + 1",
    "  End If",
    "End Sub",
    "Sub Walk(path)",
    "  If Not fso.FolderExists(path) Then Exit Sub",
    "  For Each file In fso.GetFolder(path).Files",
    "    If LCase(fso.GetExtensionName(file.Name)) = \"lnk\" Then Test file.Path",
    "  Next",
    "  For Each child In fso.GetFolder(path).SubFolders",
    "    Walk child.Path",
    "  Next",
    "End Sub",
    ...roots.map(folder => `Walk "${folder}"`),
    'WScript.Echo "seen " & seen & ", changed " & changed',
    ""
  ];
  try {
    // cscript reads a .vbs as ANSI unless it has a BOM, and profile paths can be non ASCII.
    writeFileSync(file, "\ufeff" + lines.join("\r\n"), "utf16le");
    const result = spawnSync("cscript.exe", ["//nologo", file], { encoding: "utf8", windowsHide: true, timeout: 40000 });
    const text = String(result.stdout ?? "").trim();
    if (result.status !== 0) log(`Could not update the Flackle shortcut icons: ${`${text}${result.stderr ?? ""}`.trim()}`);
    else if (text) log(`Flackle shortcut icons: ${text}.`);
    if (!restore && text.includes("changed 0")) return;
    // Explorer caches shortcut icons, so ask it to read them again.
    spawnSync(join(process.env.WINDIR ?? "C:\\Windows", "System32", "ie4uinit.exe"), ["-show"], { windowsHide: true, timeout: 15000 });
  } catch (error) {
    log(`Could not update the Flackle shortcut icons: ${error?.message ?? error}`);
  } finally {
    rmSync(file, { force: true });
  }
}

function applyWindowIcon() {
  const exe = find("seticon.exe");
  const ico = find("redvern.ico");
  if (!exe || !ico) return;
  if (iconAlive(iconHostPid())) return;
  try {
    const child = spawn(exe, [ico, iconPidFile], { cwd: launcherDir, detached: true, stdio: "ignore", windowsHide: true });
    child.unref();
    writeFileSync(iconPidFile, String(child.pid));
    log("Put the Redvern icon on the Flackle window.");
  } catch (error) {
    log(`Could not set the taskbar icon: ${error?.message ?? error}`);
  }
}

function stopHost() {
  const pid = watcherPid();
  if (pid && alive(pid)) {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: 15000 });
    log(`Stopped the old background host (pid ${pid}).`);
  }
  rmSync(watchPidFile, { force: true });
}

async function waitForHostLock(deadline) {
  while (Date.now() < deadline) {
    const server = await claimHost();
    if (server) {
      await new Promise(resolve => server.close(resolve));
      return true;
    }
    await sleep(150);
  }
  return false;
}

async function install(payload) {
  const source = payload ?? join(launcherDir, "..", "dist");
  const renderer = join(source, "renderer.js");
  if (!existsSync(flackleExe)) fail("Flackle is not installed. Install the Flackle desktop app first.");
  if (!existsSync(renderer)) fail(`Missing ${renderer}.`);
  const manifestFile = join(source, "redvern.json");
  const info = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : { version: "1.0.0" };
  // Remove the old name's startup entries and move its data before this install
  // writes anything, so nothing starts the old host again.
  retireLegacyInstall();
  await adoptLegacyData();
  // An upgrade has to stop the old host first. If it keeps running, the new
  // files sit on disk while the old code stays in memory.
  stopHost();
  // The icon helper keeps seticon.exe open, so an upgrade has to stop it first.
  stopIcon();
  if (!(await waitForHostLock(Date.now() + 10000))) log("The old background host did not stop in time, so the new one starts when the port is free.");
  mkdirSync(installed, { recursive: true });
  copyFileSync(renderer, join(installed, "renderer.js"));
  for (const name of ["redvern.mjs", "launch.vbs", "watch.vbs", "focus.ps1", "accounts.mjs", "secrets.mjs", "dpapi.ps1", "seticon.exe", "redvern.ico"]) {
    const from = find(name);
    if (from) copyFileSync(from, join(installed, name));
  }
  // The old name's files sit next to the new ones after an upgrade.
  for (const name of ["jewckle.mjs", "jewckle.ico", "jewckle.json"]) rmSync(join(installed, name), { force: true });
  const nodeTarget = join(installed, "node.exe");
  if (!existsSync(nodeTarget) || statSync(nodeTarget).size !== statSync(process.execPath).size) {
    try {
      copyFileSync(process.execPath, nodeTarget);
    } catch (error) {
      if (!existsSync(nodeTarget)) throw error;
      log(`Could not replace node.exe, so the old copy is kept: ${error?.message ?? error}`);
    }
  }
  writeFileSync(join(installed, "manifest.json"), JSON.stringify({ ...info, installedAt: new Date().toISOString(), hostVersion: hostVersion() }, null, 2));
  if (!existsSync(settingsFile)) writeFileSync(settingsFile, JSON.stringify({ version: info.version }));
  hostArguments(true);
  setStartup(true);
  startHost();
  log(`Installed Redvern ${info.version} for Flackle ${hostVersion()}.`);
  console.log(`[Redvern] Installed ${info.version} for Flackle ${hostVersion()}.`);
}

function uninstall() {
  killApp();
  stopIcon();
  setShortcutIcons(true);
  const pid = watcherPid();
  if (pid && alive(pid)) spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true });
  setStartup(false);
  spawnSync("schtasks", ["/Delete", "/TN", legacyTaskName, "/F"], { encoding: "utf8", windowsHide: true, timeout: 20000 });
  rmSync(legacyStartupLink, { force: true });
  clearHostArguments();
  rmSync(installed, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  rmSync(runtimeFile, { force: true });
  rmSync(watchPidFile, { force: true });
  console.log("[Redvern] Removed the installed files and the debug flag. Your settings are still in " + settingsFile + ".");
}

// Starting the installed copy right away means the first Flackle start after an
// install already has Redvern, without a wait for the task.
function startHost() {
  const node = existsSync(join(installed, "node.exe")) ? join(installed, "node.exe") : process.execPath;
  const script = existsSync(join(installed, "redvern.mjs")) ? join(installed, "redvern.mjs") : self;
  const child = spawn(node, [script, "watch-hidden"], { cwd: installed, detached: true, stdio: "ignore", windowsHide: true });
  child.unref();
  return child.pid;
}

// A live pid can belong to another process after Windows reuses it. The host
// is real only when it holds the lock port.
async function hostAlive() {
  const pid = watcherPid();
  if (!pid || !alive(pid)) return false;
  const server = await claimHost();
  if (!server) return true;
  await new Promise(resolve => server.close(resolve));
  return false;
}

async function ensureWatcher() {
  if (await hostAlive()) return watcherPid();
  const child = spawn(process.execPath, [self, "watch-hidden"], { cwd: data, detached: true, stdio: "ignore", windowsHide: true });
  child.unref();
  log(`Started the background host (pid ${child.pid}).`);
  return child.pid;
}

async function waitForTarget(deadline, interval) {
  while (Date.now() < deadline) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) })).json();
      const page = list.find(item => item.type === "page" && String(item.url).includes("flackle.com"));
      if (page?.webSocketDebuggerUrl) return page;
    } catch {}
    await sleep(interval);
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
  socket.addEventListener("close", () => {
    for (const entry of pending.values()) entry.reject(new Error("CDP socket closed"));
    pending.clear();
    handlers.close?.();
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
  throw new Error("Quick CSS asked for something Redvern does not know.");
}

let accountApi;
async function accountsApi() {
  if (accountApi !== undefined) return accountApi;
  for (const file of [join(launcherDir, "accounts.mjs"), join(launcherDir, "..", "scripts", "accounts.mjs")]) {
    if (!existsSync(file)) continue;
    try {
      accountApi = await import(pathToFileURL(file).href);
      return accountApi;
    } catch (error) {
      log(`The account files did not load: ${error?.message ?? error}`);
    }
  }
  accountApi = null;
  return null;
}

const accountUser = raw => {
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

// One long lived connection to the page. The background host keeps it open while Flackle runs.
async function serve(target) {
  const source = readFileSync(join(installed, "renderer.js"), "utf8");
  const binding = `redvern_${randomUUID().replace(/-/g, "")}`;
  const session = randomUUID();
  let ended = false;

  const client = cdp(target.webSocketDebuggerUrl, {
    binding: params => void onBinding(params),
    load: () => void onLoad(),
    close: () => {
      ended = true;
    }
  });
  await client.ready;
  await client.send("Runtime.enable");
  await client.send("Page.enable");
  try {
    await client.send("Runtime.addBinding", { name: binding });
  } catch {}

  const state = {
    version: version(),
    hostVersion: shortVersion(hostVersion()),
    session,
    binding,
    settings: readSettings()
  };

  const value = async (expression, awaitPromise = true) => {
    const result = await client.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? "Evaluation failed");
    return result.result?.value;
  };

  async function onLoad() {
    try {
      state.settings = readSettings();
      // A new host can attach to a page that still runs an older Redvern. That
      // instance answers to the old binding, so reload the page and let the load
      // handler inject a fresh one. Shutting it down in place stalls on the dead
      // bridge, because every save waits for a timeout.
      const previous = await value("window.__REDVERN__?.session ?? null");
      if (previous && previous !== session) {
        log("The open page runs an older Redvern. Reloading it once.");
        await client.send("Page.reload");
        return;
      }
      await client.send("Runtime.evaluate", { expression: `window.__REDVERN_CONFIG__ = ${JSON.stringify(state)};` });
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
    const reply = `window.__REDVERN__?.resolve(${request.id}, ${JSON.stringify(error)}, ${JSON.stringify(result ?? null)});`;
    try {
      await client.send("Runtime.evaluate", { expression: reply });
    } catch {}
  }

  async function handle(method, payload) {
    if (method === "save") {
      writeSettings(payload);
      state.settings = payload;
      return null;
    }
    if (method === "style") {
      const { id, text } = payload ?? {};
      const expression = `(() => {
        window.__REDVERN_STYLE__ = window.__REDVERN_STYLE__ || {};
        window.__REDVERN_STYLE__[${JSON.stringify(id)}] = ${JSON.stringify(text ?? "")};
        const all = Object.values(window.__REDVERN_STYLE__).join("\\n");
        let sheet = window.__REDVERN_SHEET__;
        if (!sheet) { sheet = new CSSStyleSheet(); window.__REDVERN_SHEET__ = sheet; document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
        sheet.replaceSync(all);
        return true;
      })()`;
      await client.send("Runtime.evaluate", { expression });
      return true;
    }
    if (method === "restart") {
      log("Restart requested.");
      const child = spawn(process.execPath, [self, "restart"], { cwd: launcherDir, detached: true, stdio: "ignore", windowsHide: true });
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
    if (method === "update") {
      const op = payload?.op;
      if (op === "status") return readUpdates();
      if (op === "check") return checkUpdates(true);
      if (op === "install") {
        if (payload.target === "flackle") {
          const entry = readUpdates().flackle;
          const running = appRunning();
          await installFlackle(entry?.file);
          if (entry?.file) rmSync(entry.file, { force: true });
          if (running) startFlackle();
          return { ok: true };
        }
        if (payload.target === "redvern") {
          installRedvern(readUpdates().redvern?.file);
          return { ok: true };
        }
        throw new Error("Redvern does not know that update target.");
      }
      throw new Error("Redvern does not know that update request.");
    }
    if (method === "translate") throw new Error("Translation is not available in this launcher yet.");
    if (method === "sound") throw new Error("Sound downloads are not available in this launcher yet.");
    if (method === "image") throw new Error("Image downloads are not available in this launcher yet.");
    throw new Error(`Redvern does not know the "${method}" call yet.`);
  }

  // The account list and the session switching live here, so they work even
  // when the user starts Flackle from its own shortcut.
  let savedId = "";
  let savedAt = 0;
  let quietUntil = 0;
  let published = "";
  let beatAt = 0;
  let meAt = 0;
  let meJson = "";

  async function applyCookies(api, wanted) {
    const current = api.appCookies((await client.send("Network.getAllCookies")).cookies ?? []);
    const keep = new Set((wanted?.cookies ?? []).map(cookie => cookie.name));
    for (const cookie of current) {
      if (keep.has(cookie.name)) continue;
      await client.send("Network.deleteCookies", api.deletePayload(cookie));
    }
    for (const cookie of wanted?.cookies ?? []) {
      const outcome = await client.send("Network.setCookie", api.cookiePayload(cookie));
      if (outcome?.success === false) log(`Could not restore the ${cookie.name} cookie.`);
    }
  }

  async function accountTick() {
    const api = await accountsApi();
    if (!api) return;

    const requestText = await value(`localStorage.getItem("fm-account-request")`);
    let request = null;
    try {
      request = requestText ? JSON.parse(requestText) : null;
    } catch {
      request = null;
    }

    // The who-am-i call is cheap but it is still a request to the site, so it runs
    // every few seconds, and at once when the user asks to switch account.
    if (request || Date.now() - meAt > 5000) {
      meJson = await value(`(async () => {
        try {
          const response = await fetch("/api/auth/me", { credentials: "include" });
          if (!response.ok) return "";
          return JSON.stringify(await response.json());
        } catch { return ""; }
      })()`);
      meAt = Date.now();
    }
    let me = null;
    try {
      me = meJson ? accountUser(JSON.parse(meJson)) : null;
    } catch {
      me = null;
    }

    const ready = await value(`Boolean(window.__REDVERN__?.ready)`);

    if (request && Date.now() >= quietUntil) {
      if (me) {
        const cookies = api.appCookies((await client.send("Network.getAllCookies")).cookies ?? []);
        if (cookies.some(cookie => cookie.name === "access_token")) {
          api.saveAccount(data, { ...me, updatedAt: new Date().toISOString(), cookies });
          savedId = me.id;
          savedAt = Date.now();
        }
      }
      try {
        if (request.id && me && String(request.id) === me.id) {
          log("That account is already open.");
        } else if (request.action === "add") {
          await applyCookies(api, null);
          log("Cleared the session so a new account can sign in.");
        } else if (request.action === "remove" && request.id) {
          api.removeAccount(data, String(request.id));
          log(`Removed the saved session for ${request.id}.`);
          await value(`localStorage.setItem("fm-account-result", ${JSON.stringify("removed")})`);
        } else if (request.id) {
          const target = api.readAccount(data, String(request.id));
          if (target) {
            await applyCookies(api, target);
            log(`Restored the session for ${target.username || target.id}.`);
          } else {
            await value(`localStorage.setItem("fm-account-result", ${JSON.stringify("missing")})`);
          }
        }
      } catch (error) {
        log(`Switch failed: ${error instanceof Error ? error.message : String(error)}`);
        await value(`localStorage.setItem("fm-account-result", ${JSON.stringify("failed")})`);
      }
      await value(`localStorage.removeItem("fm-account-request")`);
      meAt = 0;
      savedId = "";
      savedAt = 0;
      if (request.action === "remove") {
        const list = api.listAccounts(data).map(account => ({
          id: account.id,
          username: account.username,
          displayName: account.displayName,
          avatar: account.avatar,
          current: account.id === me?.id
        }));
        const encoded = JSON.stringify(list);
        await value(`localStorage.setItem("fm-accounts", ${JSON.stringify(encoded)})`);
        published = encoded;
        quietUntil = Date.now() + 800;
        return;
      }
      await client.send("Page.reload");
      quietUntil = Date.now() + 1500;
      return;
    }

    if (me && ready && Date.now() >= quietUntil && (savedId !== me.id || Date.now() - savedAt > 60000)) {
      const cookies = api.appCookies((await client.send("Network.getAllCookies")).cookies ?? []);
      if (cookies.some(cookie => cookie.name === "access_token")) {
        api.saveAccount(data, { ...me, updatedAt: new Date().toISOString(), cookies });
        savedId = me.id;
        savedAt = Date.now();
        log(`Saved the session for ${me.username || me.id}.`);
      }
    }

    const list = api.listAccounts(data).map(account => ({
      id: account.id,
      username: account.username,
      displayName: account.displayName,
      avatar: account.avatar,
      updatedAt: account.updatedAt ?? "",
      current: account.id === me?.id
    }));
    const encoded = JSON.stringify(list);
    if (encoded !== published) {
      await value(`localStorage.setItem("fm-accounts", ${JSON.stringify(encoded)})`);
      published = encoded;
    }
    if (Date.now() - beatAt > 5000) {
      await value(`localStorage.setItem("fm-starter", ${JSON.stringify(JSON.stringify({ at: Date.now() }))})`);
      beatAt = Date.now();
    }
  }

  applyWindowIcon();
  await onLoad();
  writeFileSync(runtimeFile, JSON.stringify({ role: "watch", port, launcherPid: process.pid, version: version(), hostVersion: hostVersion(), startedAt: new Date().toISOString() }, null, 2));
  log(`Attached to ${target.url}.`);

  let busy = false;
  while (!ended) {
    if (!busy) {
      busy = true;
      accountTick()
        .catch(error => log(`Accounts: ${error?.message ?? error}`))
        .finally(() => {
          busy = false;
        });
    }
    await sleep(1500);
  }
  try {
    client.close();
  } catch {}
  rmSync(runtimeFile, { force: true });
  log("Flackle closed. Waiting for it to start again.");
}

// The startup shortcut and the scheduled task can both fire near the same moment.
// A local port is the lock: only one process can listen on it, and Windows frees
// it by itself if a host crashes. A pid file alone races between two starters.
function claimHost() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", error => {
      if (error?.code === "EADDRINUSE" || error?.code === "EACCES") resolve(null);
      else reject(error);
    });
    server.listen({ host: "127.0.0.1", port: hostLockPort, exclusive: true }, () => resolve(server));
  });
}

async function watch() {
  const lock = await claimHost();
  if (!lock) {
    const running = watcherPid();
    if (!running || !alive(running)) log(`Port ${hostLockPort} is busy, so the background host did not start.`);
    return;
  }
  writeFileSync(watchPidFile, String(process.pid));
  const stop = () => {
    try {
      lock.close();
    } catch {}
    if (watcherPid() === process.pid) rmSync(watchPidFile, { force: true });
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  const applyIfIdle = async () => {
    if (appRunning()) return null;
    const applied = await applyPending({ relaunch: false }).catch(error => {
      log(`Could not apply an update: ${error?.message ?? error}`);
      return null;
    });
    if (applied?.target === "redvern") {
      log("Redvern updated. Starting the background host again.");
      await new Promise(resolve => applied.child.once("exit", resolve));
      try {
        lock.close();
      } catch {}
      if (watcherPid() === process.pid) rmSync(watchPidFile, { force: true });
      startWatch();
      process.exit(0);
    }
    if (applied?.target === "flackle") log(`Flackle updated to ${hostVersion()}.`);
    return applied;
  };
  await applyIfIdle();
  hostArguments(true);
  setShortcutIcons();
  log(`Waiting for Flackle on port ${port}.`);
  const check = async () => {
    try {
      await checkUpdates(true);
      await applyIfIdle();
    } catch (error) {
      log(`Update check failed: ${error?.message ?? error}`);
    }
  };
  setTimeout(check, 20000);
  setInterval(check, 6 * 60 * 60 * 1000);

  let warnedAt = 0;
  let warned = false;
  for (;;) {
    if (!existsSync(join(installed, "renderer.js"))) {
      await sleep(3000);
      continue;
    }
    const target = await waitForTarget(Date.now() + 15000, 1200);
    if (!target) {
      // Flackle with no debug port would wait here for ever and look like nothing happened.
      if (appRunning() && Date.now() - warnedAt > 300000) {
        log("Flackle is open but has no debug port. Close Flackle and open it again.");
        if (!warned) notify("Flackle is open without the Redvern debug port. Close Flackle, then open it again.");
        warned = true;
        warnedAt = Date.now();
      }
      continue;
    }
    try {
      await serve(target);
    } catch (error) {
      log(`Host stopped: ${error?.message ?? error}`);
    }
    await sleep(1500);
    await applyIfIdle();
  }
}

function startFlackle() {
  spawn(flackleExe, [], {
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: hostArguments(false) },
    stdio: "ignore",
    windowsHide: true
  });
}

function startWatch() {
  const child = spawn(process.execPath, [self, "watch"], { detached: true, stdio: "ignore", windowsHide: true });
  child.unref();
}

async function launch(hidden, force) {
  if (!existsSync(join(installed, "renderer.js"))) fail("Redvern is not installed. Run the installer again.");
  if (!existsSync(flackleExe)) fail("Flackle is not installed. Install the Flackle desktop app first.");
  if (!appRunning()) {
    const applied = await applyPending().catch(error => {
      log(`Could not apply an update: ${error?.message ?? error}`);
      return null;
    });
    if (applied?.target === "redvern") {
      console.log("[Redvern] Updating Redvern. Flackle starts again when the update is done.");
      return;
    }
  }
  hostArguments(true);
  await ensureWatcher();
  if (appRunning()) {
    if (!force) {
      const open = await waitForTarget(Date.now() + 2500, 250);
      if (open) {
        focusApp();
        log("Redvern is already open. Brought the window forward.");
        console.log("[Redvern] Already open. Brought the window forward.");
        return;
      }
    }
    log("Closing the running Flackle first.");
    killApp();
    await waitForExit(8000);
  }
  startFlackle();
  const target = await waitForTarget(Date.now() + 45000, 250);
  if (!target) fail("Flackle did not start. Close any open Flackle window and try again.");
  log(`Started Flackle with Redvern ${version()}.`);
  console.log(`[Redvern] Started Flackle with Redvern ${version()}.`);
  if (!hidden) console.log("[Redvern] You can close this window. Redvern keeps working in the background.");
}

const argv = process.argv.slice(2);
const command = argv.find(value => !value.startsWith("--")) ?? "launch";
const payloadIndex = argv.indexOf("--local");
const payload = payloadIndex >= 0 ? argv[payloadIndex + 1] : undefined;
const hidden = command === "launch-hidden";
const force = argv.includes("--restart") || argv.includes("--force");

if (command === "install" || command === "repair") await install(payload);
else if (command === "uninstall") uninstall();
else if (command === "watch" || command === "watch-hidden") await watch();
else if (command === "launch" || command === "launch-hidden") await launch(hidden, force);
else if (command === "help" || command === "--help" || command === "-h") {
  console.log("Redvern launcher\n\n  redvern                start Flackle with Redvern (or focus it)\n  redvern watch          attach Redvern to a Flackle that is already open\n  redvern restart        close Flackle and start it again\n  redvern check-updates  check Redvern and Flackle for updates\n  redvern update         install a downloaded update\n  redvern install        copy the files into %LOCALAPPDATA%\\Redvern\n  redvern uninstall      remove the installed files\n");
} else if (command === "check-updates") {
  const state = await checkUpdates(true);
  console.log(JSON.stringify(state, null, 2));
} else if (command === "update") {
  const applied = await applyPending();
  console.log(applied ? `Started the ${applied.target} update.` : "Everything is up to date.");
} else if (command === "restart") {
  if (appRunning()) {
    killApp();
    await waitForExit(8000);
  }
  await launch(hidden, true);
} else {
  console.log(`Unknown command: ${command}`);
  process.exit(1);
}
