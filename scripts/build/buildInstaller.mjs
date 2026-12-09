import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const dist = join(root, "dist");
const stage = join(tmpdir(), "jewckle-installer-stage");
const sed = join(tmpdir(), "jewckle-installer.sed");
const output = join(root, "release");

if (process.platform !== "win32") throw new Error("The installer only builds on Windows.");
const version = JSON.parse(readFileSync(join(dist, "vackle-local.json"), "utf8")).version;
const files = ["Vackle.exe", "renderer.js", "injector.cjs", "vackle-local.json"];
for (const name of files) {
  if (!existsSync(join(dist, name))) throw new Error(`Missing dist/${name}. Run pnpm build first.`);
}

rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
mkdirSync(output, { recursive: true });
for (const name of files) copyFileSync(join(dist, name), join(stage, name));
for (const name of ["install.cmd", "shortcut.ps1"]) {
  const text = readFileSync(join(root, "scripts", "installer", name), "utf8").replace(/\r?\n/g, "\r\n");
  writeFileSync(join(stage, name), text, "utf8");
}

const target = resolve(output, `Jewckle-Setup-${version}.exe`);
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
  "FriendlyName=Jewckle",
  "AppLaunched=install.cmd",
  "PostInstallCmd=<None>",
  "AdminQuietInstCmd=",
  "UserQuietInstCmd=",
  "SourceFiles=SourceFiles",
  "[SourceFiles]",
  `SourceFiles0=${stage}\\`,
  "[SourceFiles0]",
  "%FILE0%=",
  "%FILE1%=",
  "%FILE2%=",
  "%FILE3%=",
  "%FILE4%=",
  "%FILE5%=",
  "[Strings]",
  'FILE0="install.cmd"',
  'FILE1="shortcut.ps1"',
  'FILE2="Vackle.exe"',
  'FILE3="renderer.js"',
  'FILE4="injector.cjs"',
  'FILE5="vackle-local.json"',
  ""
].join("\r\n");
writeFileSync(sed, content, "utf8");

rmSync(target, { force: true });
const result = spawnSync(join(process.env.WINDIR ?? "C:\\Windows", "System32", "iexpress.exe"), ["/N", sed, "/Q"], {
  encoding: "utf8",
  windowsHide: true,
  timeout: 180000
});
if (!existsSync(target)) throw new Error(`iexpress did not make ${target}: ${result.stdout ?? ""}${result.stderr ?? ""}`);
rmSync(stage, { recursive: true, force: true });
rmSync(sed, { force: true });
console.info(`Built ${target} (${Math.round(statSync(target).size / 1024)} KB, Jewckle ${version})`);
