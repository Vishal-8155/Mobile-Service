import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const NON_RUNTIME_PREFIXES = ["docs/", "audit/", "aws/", "tests/", ".github/"];
const NON_RUNTIME_FILES = new Set([".gitignore"]);

export function shouldSkipVercelBuild(changedFiles) {
  const normalized = changedFiles
    .map((file) => file.trim().replace(/\\/g, "/"))
    .filter(Boolean);

  if (normalized.length === 0) return false;

  return normalized.every((file) => {
    if (NON_RUNTIME_FILES.has(file)) return true;
    if (file.toLowerCase().endsWith(".md")) return true;
    return NON_RUNTIME_PREFIXES.some((prefix) => file.startsWith(prefix));
  });
}

function main() {
  const prevSha = process.env.VERCEL_GIT_PREVIOUS_SHA?.trim();
  const currSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim() || "HEAD";

  // Without a baseline SHA (initial deploy / manual rebuild), always proceed with build.
  if (!prevSha || /^0+$/.test(prevSha)) {
    process.exit(1);
  }

  try {
    const output = execSync(`git diff --name-only ${prevSha} ${currSha}`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const changed = output.split(/\r?\n/).filter(Boolean);
    if (shouldSkipVercelBuild(changed)) {
      console.log("vercel-ignore: skipping build (only docs/audit/aws/test files changed)");
      process.exit(0);
    }
  } catch {
    // Fail open to running the build if shallow history or diff fails.
    process.exit(1);
  }

  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
