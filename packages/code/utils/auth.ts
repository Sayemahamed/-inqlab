import { consola } from "consola";

import { loadConfig } from "../config";

/**
 * API key from `--api-key`, `CARTOCODE_API_KEY`, or the config file. Never exits.
 */
export function findApiKey(overrideKey?: string): string | undefined {
  return overrideKey || process.env.CARTOCODE_API_KEY || loadConfig().apiKey;
}

export function resolveApiKey(overrideKey?: string): string {
  const apiKey = findApiKey(overrideKey);

  if (!apiKey) {
    consola.error("Missing API key.");
    consola.info(
      "Please run 'npx @inqlab/code login' to authenticate, or provide --api-key <key>.\n",
    );
    process.exit(1);
  }
  return apiKey;
}
