import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
function string(line, key) {
  const needle = `${key}: "`;
  let at = line.indexOf(needle);
  while (at !== -1 && at !== 0 && /[A-Za-z0-9]/.test(line[at - 1])) at = line.indexOf(needle, at + 1);
  if (at === -1) return null;
  let out = "";
  for (let i = at + needle.length; i < line.length; i++) {
    if (line[i] === '"') return out;
    if (line[i] === "\\") {
      if (++i >= line.length) return null;
    }
    out += line[i];
  }
  return null;
}
export function parsePlugin(source) {
  const lines = source.split(/\r?\n/);
  const at = lines.findIndex(line => /^\s*export default\s*\{/.test(line));
  if (at === -1) return null;
  const end = lines.findIndex((line, index) => index > at && /^\s*(?:async\s+)?start\s*\(/.test(line));
  const metadata = lines.slice(at, end === -1 ? at + 100 : end).join("\n");
  const fields = Object.fromEntries(["id", "name", "description", "version", "author"].map(key => {
    const line = metadata.split(/\r?\n/).find(entry => new RegExp(`(?:^|[,\\s{])${key}:\\s*\"`).test(entry));
    return [key, line ? string(line, key) : null];
  }));
  if (!["id", "name", "description"].every(key => fields[key] !== null)) return null;
  const list = metadata.match(/tags:\s*\[([^\]]*)\]/)?.[1];
  return {
    id: fields.id,
    name: fields.name,
    description: fields.description,
    version: fields.version,
    author: fields.author,
    tags: list === undefined ? [] : list.split(",").map(tag => tag.trim().replace(/^"+|"+$/g, "")).filter(Boolean)
  };
}
export async function buildManifest(directory, commit) {
  const plugins = [];
  for (const entry of await readdir(directory, {
    withFileTypes: true
  })) {
    if (!entry.isDirectory()) continue;
    let source;
    try {
      source = await readFile(resolve(directory, entry.name, "index.ts"), "utf8");
    } catch {
      continue;
    }
    const plugin = parsePlugin(source);
    if (plugin) plugins.push(plugin);else console.warn(`plugin ${entry.name} has no readable id/name/description line`);
  }
  if (!plugins.length) throw new Error("No plugins could be read, refusing to write an empty plugins.json");
  plugins.sort((a, b) => a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0);
  return {
    schema: 1,
    commit,
    plugins
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const git = (...args) => {
    try {
      return execFileSync("git", args, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"]
      }).trim();
    } catch {
      return "";
    }
  };
  const manifest = await buildManifest(resolve("src/plugins"), process.env.FM_COMMIT || git("rev-parse", "--short", "HEAD") || null);
  await mkdir("dist", {
    recursive: true
  });
  await writeFile("dist/plugins.json", JSON.stringify(manifest));
  console.info(`Wrote dist/plugins.json with ${manifest.plugins.length} plugins`);
}
