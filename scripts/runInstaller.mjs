import "./checkNodeVersion.js";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
if (process.platform !== "win32") throw new Error("The launcher only runs on Windows");
if (!existsSync("dist/Vackle.exe")) throw new Error("dist/Vackle.exe is missing. Run pnpm build first.");
const result = spawnSync("dist/Vackle.exe", process.argv.slice(2), {
  stdio: "inherit"
});
process.exitCode = result.status ?? 1;
