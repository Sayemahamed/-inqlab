import {
  chmodSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { DEFAULT_ENDPOINT } from "../constants";
import type { CliConfig } from "../types";

const CONFIG_DIR = join(homedir(), ".inqlab");
export const CONFIG_FILE = join(CONFIG_DIR, "intelli.json");

/** The config as stored on disk, without defaults or environment overrides. */
function readStored(): Partial<CliConfig> & { token?: string } {
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, "utf-8"));
  } catch {
    return {};
  }
}

export function loadConfig(): CliConfig {
  const { token, ...stored } = readStored();
  return {
    ...stored,
    // 1.x stored the key as `token`.
    apiKey: stored.apiKey || token,
    endpoint:
      process.env.INTELLI_ENDPOINT || stored.endpoint || DEFAULT_ENDPOINT,
  };
}

export function saveConfig(updates: Partial<CliConfig>): void {
  mkdirSync(CONFIG_DIR, { recursive: true });
  const merged = { ...readStored(), ...updates };
  if (updates.apiKey) delete merged.token;
  writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2), { mode: 0o600 });
  // `mode` only applies to new files; tighten ones written by older versions.
  chmodSync(CONFIG_FILE, 0o600);
}
