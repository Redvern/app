import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

if (process.platform !== "win32") throw new Error("The launcher only runs on Windows.");
if (!existsSync("dist/renderer.js")) throw new Error("dist/renderer.js is missing. Run pnpm build first.");
const result = spawnSync(process.execPath, ["launcher/jewckle.mjs", ...process.argv.slice(2), "--local", "dist"], {
  encoding: "utf8",
  stdio: "inherit"
});
process.exit(result.status ?? 1);
