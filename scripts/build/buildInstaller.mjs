import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const dist = join(root, "dist");
const stage = join(tmpdir(), "redvern-installer-stage");
const sed = join(tmpdir(), "redvern-installer.sed");
const output = join(root, "release");

if (process.platform !== "win32") throw new Error("The installer only builds on Windows.");
const version = JSON.parse(readFileSync(join(dist, "redvern.json"), "utf8")).version;
const files = ["redvern.mjs", "launch.vbs", "watch.vbs", "focus.ps1", "accounts.mjs", "secrets.mjs", "dpapi.ps1", "seticon.exe", "redvern.ico", "renderer.js", "redvern.json"];
for (const name of files) {
  if (!existsSync(join(dist, name))) throw new Error(`Missing dist/${name}. Run pnpm build first.`);
}

rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
mkdirSync(output, { recursive: true });
for (const name of files) copyFileSync(join(dist, name), join(stage, name));
copyFileSync(process.execPath, join(stage, "node.exe"));
const csc = ["Framework64", "Framework"].map(folder => join(process.env.SystemRoot ?? "C:\\Windows", "Microsoft.NET", folder, "v4.0.30319", "csc.exe")).find(existsSync);
if (!csc) throw new Error("csc.exe was not found, so the setup window cannot be built.");
const compile = spawnSync(csc, ["/nologo", "/target:winexe", "/optimize+", `/out:${join(stage, "setup.exe")}`, join(root, "scripts", "installer", "setup.cs")], { encoding: "utf8", windowsHide: true, timeout: 120000 });
if (compile.status !== 0) throw new Error(`csc could not build setup.exe: ${compile.stdout ?? ""}${compile.stderr ?? ""}`);
const setupText = readFileSync(join(root, "scripts", "installer", "setup.ps1"), "utf8").replace(/\r?\n/g, "\r\n");
writeFileSync(join(stage, "setup.ps1"), setupText, "utf8");

const target = resolve(output, `Redvern-Setup-${version}.exe`);
const names = ["setup.exe", "setup.ps1", "node.exe", ...files];
const content = [
  "[Version]",
  "Class=IEXPRESS",
  "SEDVersion=3",
  "[Options]",
  "PackagePurpose=InstallApp",
  "ShowInstallProgramWindow=1",
  "HideExtractAnimation=1",
  "UseLongFileName=1",
  "InsideCompressed=0",
  "CAB_FixedSize=0",
  "CAB_ResvCodeSigning=0",
  "RebootMode=N",
  "InstallPrompt=",
  "DisplayLicense=",
  "FinishMessage=",
  `TargetName=${target}`,
  "FriendlyName=Redvern",
  "AppLaunched=setup.exe",
  "PostInstallCmd=<None>",
  "AdminQuietInstCmd=",
  "UserQuietInstCmd=",
  "SourceFiles=SourceFiles",
  "[SourceFiles]",
  `SourceFiles0=${stage}\\`,
  "[SourceFiles0]",
  ...names.map((_, index) => `%FILE${index}%=`),
  "[Strings]",
  ...names.map((name, index) => `FILE${index}="${name}"`),
  ""
].join("\r\n");
writeFileSync(sed, content, "utf8");

rmSync(target, { force: true });
const result = spawnSync(join(process.env.WINDIR ?? "C:\\Windows", "System32", "iexpress.exe"), ["/N", sed, "/Q"], {
  encoding: "utf8",
  windowsHide: true,
  timeout: 300000
});
if (!existsSync(target)) throw new Error(`iexpress did not make ${target}: ${result.stdout ?? ""}${result.stderr ?? ""}`);
rmSync(stage, { recursive: true, force: true });
rmSync(sed, { force: true });
console.info(`Built ${target} (${Math.round(statSync(target).size / 1024)} KB, Redvern ${version})`);
