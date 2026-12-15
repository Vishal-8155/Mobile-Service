import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findRepoRoot(startDir) {
  let current = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(current, ".git"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) return path.resolve(startDir, "..");
    current = parent;
  }
}

function resolveEccMemoryEntry(repoRoot) {
  const relEntry = path.join("ecc-universal", "scripts", "memory-mcp.mjs");
  const candidates = [
    path.join(repoRoot, "node_modules", relEntry),
    process.env.APPDATA ? path.join(process.env.APPDATA, "npm", "node_modules", relEntry) : null,
    process.env.npm_config_prefix
      ? path.join(process.env.npm_config_prefix, "node_modules", relEntry)
      : null,
    process.env.npm_config_prefix
      ? path.join(process.env.npm_config_prefix, "lib", "node_modules", relEntry)
      : null,
    path.resolve(path.dirname(process.execPath), "node_modules", relEntry),
    path.resolve(path.dirname(process.execPath), "..", "lib", "node_modules", relEntry),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  try {
    const globalRoot = execFileSync("npm", ["root", "-g"], {
      encoding: "utf8",
      shell: process.platform === "win32",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (globalRoot) {
      const fromNpm = path.join(globalRoot, relEntry);
      if (fs.existsSync(fromNpm)) return fromNpm;
    }
  } catch {
    // Fall through to helpful error below
  }

  throw new Error(
    "Unable to locate ecc-universal/scripts/memory-mcp.mjs. Install via: npm install -g ecc-universal"
  );
}

const repoRoot = findRepoRoot(__dirname);
process.chdir(repoRoot);

const entryPath = resolveEccMemoryEntry(repoRoot);
const mod = await import(pathToFileURL(entryPath).href);
if (typeof mod.runStdioServer === "function") {
  mod.runStdioServer();
}
