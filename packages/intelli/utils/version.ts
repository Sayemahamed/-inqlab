/**
 * Applies the server's version policy, checked at most once a day. Notices go to
 * stderr so they never corrupt the JSON on stdout.
 */
import { CLI_VERSION } from "../constants";
import { getCliVersion } from "./api";
import { loadConfig, saveConfig } from "./config";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v.replace(/^v/, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function checkCliVersion(): Promise<void> {
  const cache = loadConfig().versionCache;
  let payload = cache?.payload;

  if (!cache || Date.now() - cache.lastChecked > ONE_DAY_MS) {
    try {
      payload = await getCliVersion();
      saveConfig({ versionCache: { lastChecked: Date.now(), payload } });
    } catch {
      // Offline or unwritable config: fall back to what is cached.
    }
  }
  if (!payload) return;

  const notice = payload.message ? ` ${payload.message}` : "";
  const update = `Update with: bunx @inqlab/intelli@latest${notice}`;

  if (compareSemver(CLI_VERSION, payload.minSupported) < 0) {
    process.stderr.write(
      `v${CLI_VERSION} is no longer supported (minimum v${payload.minSupported}). ${update}\n`,
    );
    process.exit(1);
  }
  if (compareSemver(CLI_VERSION, payload.deprecated) < 0) {
    process.stderr.write(`v${CLI_VERSION} is deprecated. ${update}\n`);
  } else if (compareSemver(CLI_VERSION, payload.latest) < 0) {
    process.stderr.write(`v${payload.latest} is available. ${update}\n`);
  }
}
