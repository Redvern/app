import { spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("dpapi.ps1", import.meta.url));
const length = 32;
let cached = null;
let failedAt = 0;

function run(mode, path) {
  return spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", helper, "-Mode", mode, "-Path", path], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 20000
  });
}

export function key(data) {
  if (cached) return cached;
  // Do not keep starting a slow helper on every tick.
  if (failedAt && Date.now() - failedAt < 60000) return null;
  const path = join(data, "accounts.key");
  try {
    if (existsSync(path)) {
      const out = run("unprotect", path);
      const text = String(out.stdout ?? "").trim();
      if (out.status !== 0 || !text) {
        failedAt = Date.now();
        return null;
      }
      const value = Buffer.from(text, "base64");
      if (value.length !== length) return null;
      cached = value;
      return cached;
    }
    const value = randomBytes(length);
    writeFileSync(path, value, { mode: 0o600 });
    const out = run("protect", path);
    if (out.status !== 0) {
      failedAt = Date.now();
      return null;
    }
    cached = value;
    return cached;
  } catch {
    return null;
  }
}

export function seal(value, data) {
  const secret = key(data);
  if (!secret) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return { v: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: body.toString("base64") };
}

export function open(blob, data) {
  if (!blob || blob.v !== 1 || typeof blob.data !== "string") return null;
  const secret = key(data);
  if (!secret) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, Buffer.from(blob.iv, "base64"));
    decipher.setAuthTag(Buffer.from(blob.tag, "base64"));
    const text = Buffer.concat([decipher.update(Buffer.from(blob.data, "base64")), decipher.final()]).toString("utf8");
    return JSON.parse(text);
  } catch {
    return null;
  }
}
