import { execSync, spawn } from "node:child_process";
import fs from "node:fs";

import { consola } from "consola";

import { type CliVersion, getCliVersion } from "./api";
import { CLI_VERSION, CONFIG_DIR, CONFIG_FILE } from "./constants";

export interface ProjectConfig {
  activeBranch?: string;
}

export interface VersionCache {
  lastChecked: number;
  payload: CliVersion;
}

/** `~/.inqlab/code.json` */
export interface CliConfig {
  apiKey?: string;
  /** Active branch per project slug, set by `branch switch` / `branch create`. */
  projects?: Record<string, ProjectConfig>;
  versionCache?: VersionCache;
}

/**
 * Loads user configuration from the global config file.
 */
export function loadConfig(): CliConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, "utf-8");
      const parsed: unknown = JSON.parse(data);
      if (typeof parsed === "object" && parsed !== null) {
        return parsed as CliConfig;
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Warning: failed to read ${CONFIG_FILE}: ${message}`);
  }
  return {};
}

/**
 * Persists partial updates into the global config file.
 */
export function saveConfig(updates: Partial<CliConfig>): void {
  try {
    const current = loadConfig();
    const updated: CliConfig = {
      ...current,
      ...updates,
      projects: {
        ...(current.projects ?? {}),
        ...(updates.projects ?? {}),
      },
    };
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), {
      encoding: "utf-8",
      mode: 0o600, // holds the API key
    });
    fs.chmodSync(CONFIG_FILE, 0o600);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Failed to save configuration: ${message}`);
  }
}

/**
 * Stores the active branch for a specific project slug in global configuration.
 */
export function setActiveBranch(projectSlug: string, branchName: string): void {
  const current = loadConfig();
  const projects = current.projects ?? {};
  projects[projectSlug] = {
    ...projects[projectSlug],
    activeBranch: branchName,
  };
  saveConfig({ projects });
}

/**
 * Retrieves the persisted active branch for a project from global configuration.
 */
export function getActiveBranch(projectSlug: string): string | undefined {
  const config = loadConfig();
  return config.projects?.[projectSlug]?.activeBranch;
}

/**
 * Detects current Git branch if the command is executed within a Git repository.
 */
export function getGitBranch(): string | null {
  try {
    const branch = execSync("git branch --show-current", {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "ignore"],
    }).trim();
    return branch || null;
  } catch {
    return null;
  }
}

/**
 * Branch the agent writes to, first match wins:
 * 1. `--branch` / `CARTOCODE_BRANCH`
 * 2. the project's active branch from `branch switch`
 * 3. the current git branch
 * 4. `main`
 *
 * The server forks a missing branch from `main` on first use, so following
 * the git branch gives every feature branch its own journal automatically.
 */
export function resolveBranch(
  projectSlug: string,
  explicitBranch?: string,
): string {
  if (explicitBranch && explicitBranch.trim().length > 0) {
    return explicitBranch.trim();
  }
  const configured = getActiveBranch(projectSlug);
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }
  const gitBranch = getGitBranch();
  if (gitBranch && gitBranch.trim().length > 0) {
    return gitBranch.trim();
  }
  return "main";
}

/**
 * Opens a URL in the user's default browser across Darwin, Windows, and Linux.
 */
export function openBrowser(url: string): void {
  const command =
    process.platform === "darwin"
      ? "open"
      : process.platform === "win32"
        ? "cmd"
        : "xdg-open";
  const args =
    process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const fallback = () =>
    console.log(`\nOpen this URL in your browser:\n  ${url}\n`);
  // Detached and unpiped: a launcher that runs the browser itself would
  // otherwise keep the CLI alive until that browser closes.
  const child = spawn(command, args, {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.on("error", fallback);
  child.on("exit", (code) => {
    if (code) fallback();
  });
  child.unref();
}

function parseSemver(v: string): [number, number, number] {
  const clean = v.replace(/^v/, "").trim();
  const parts = clean.split(".").map((n) => Number.parseInt(n, 10));
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

/**
 * Deterministic semantic version comparator (a vs b).
 * Returns negative if a < b, 0 if a === b, positive if a > b.
 */
export function compareSemver(v1: string, v2: string): number {
  const [a1, a2, a3] = parseSemver(v1);
  const [b1, b2, b3] = parseSemver(v2);
  if (a1 !== b1) return a1 - b1;
  if (a2 !== b2) return a2 - b2;
  return a3 - b3;
}

/**
 * Applies the server's version policy (`GET /cli/version`, cached for a day):
 * below `minSupported` exits, below `deprecated` warns, below `latest` hints.
 * In MCP mode only the hard stop is reported (on stderr), keeping stdout clean.
 */
export async function checkCliVersion(
  options: {
    force?: boolean;
    isMcp?: boolean;
  } = {},
): Promise<void> {
  const config = loadConfig();
  const now = Date.now();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  let payload: CliVersion | undefined = config.versionCache?.payload;
  const shouldFetch =
    options.force ||
    !config.versionCache ||
    now - config.versionCache.lastChecked > ONE_DAY_MS;

  if (shouldFetch) {
    try {
      payload = await getCliVersion();
      saveConfig({
        versionCache: {
          lastChecked: now,
          payload,
        },
      });
    } catch {
      payload = config.versionCache?.payload;
    }
  }

  if (!payload) {
    return;
  }

  const update = "npx -y @inqlab/code@latest";
  const notice = payload.message ? `\n${payload.message}` : "";

  // Level 3: Hard Block / Shut the CLI
  if (compareSemver(CLI_VERSION, payload.minSupported) < 0) {
    if (options.isMcp) {
      console.error(
        `[CARTOCODE_OUTDATED_ERROR] @inqlab/code v${CLI_VERSION} is below minimum supported v${payload.minSupported}. Update: ${update}${notice}`,
      );
    } else {
      consola.box(
        `✖ OUTDATED CLI VERSION BLOCKED\n\nYour current version (v${CLI_VERSION}) is no longer supported by CartoCode.\nMinimum required version: v${payload.minSupported}\nLatest version: v${payload.latest}${notice}\nPlease update immediately to continue:\n  ${update}`,
      );
    }
    process.exit(1);
  }

  // During MCP stdio mode, maintain clean stdout for JSON-RPC; suppress Level 1 / Level 2 notices
  if (options.isMcp) {
    return;
  }

  // Level 2: Deprecation Warning ("Please update")
  if (compareSemver(CLI_VERSION, payload.deprecated) < 0) {
    consola.box(
      `⚠ UPDATE RECOMMENDED\n\nYour CLI version (v${CLI_VERSION}) is deprecated and will soon be unsupported.\nLatest version: v${payload.latest}${notice}\nPlease update now:\n  ${update}`,
    );
    return;
  }

  // Level 1: Notice ("There is an update")
  if (compareSemver(CLI_VERSION, payload.latest) < 0) {
    consola.info(
      `Update available: v${CLI_VERSION} → v${payload.latest} (run: ${update})`,
    );
  }

  if (payload.message && payload.message.trim().length > 0) {
    consola.info(`CartoCode Notice: ${payload.message.trim()}`);
  }
}
