/**
 * Shared pieces of the interactive (human) commands. Agents use the flag-driven
 * commands instead; `guide` lists them.
 */
import { consola } from "consola";

import { runLoginFlow } from "../commands/login";
import { NPX_COMMAND } from "../constants";
import { findApiKey } from "./auth";

/** Thrown by consola prompts (with `cancel: "reject"`) on Ctrl+C / Esc. */
const isCancel = (err: unknown) =>
  err instanceof Error && err.name === "ConsolaPromptCancelledError";

/**
 * Runs an interactive command. Prompts wait on keyboard input forever when
 * there is no terminal, which is exactly how an agent would hang, so fail fast
 * and point it at the non-interactive way.
 */
export async function runInteractive(
  command: string,
  flow: () => Promise<void>,
): Promise<void> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    consola.error(`'${command}' is interactive and needs a terminal.`);
    consola.info(
      `Agents and scripts: run '${NPX_COMMAND} guide' for the non-interactive commands.`,
    );
    process.exit(1);
  }

  try {
    await flow();
  } catch (err: unknown) {
    if (isCancel(err)) {
      consola.info("Cancelled.");
      process.exit(130);
    }
    consola.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

/** The saved API key, or a browser sign-in if there is none. */
export async function ensureApiKey(override?: string): Promise<string> {
  const existing = findApiKey(override);
  if (existing) return existing;

  consola.warn("You are not signed in to CartoCode.");
  const signIn = await consola.prompt("Open your browser to sign in now?", {
    type: "confirm",
    initial: true,
    cancel: "reject",
  });
  if (!signIn) {
    consola.info(`Sign in whenever you are ready: ${NPX_COMMAND} login`);
    process.exit(1);
  }

  await runLoginFlow();
  const key = findApiKey();
  if (!key) {
    consola.error("Sign-in finished but no API key was saved.");
    process.exit(1);
  }
  return key;
}

interface Choice {
  label: string;
  hint?: string;
}

/**
 * Arrow-key list. With `createLabel`, a last entry is added for "none of
 * these" and `undefined` is returned when it is picked.
 */
export async function choose<T>(
  message: string,
  items: T[],
  describe: (item: T) => Choice,
  createLabel?: string,
): Promise<T | undefined> {
  // Option values are list indexes, so no slug can collide with the extra entry.
  const options = items.map((item, i) => ({
    value: String(i),
    ...describe(item),
  }));
  if (createLabel) {
    options.push({ value: String(items.length), label: createLabel });
  }

  const choice = await consola.prompt(message, {
    type: "select",
    initial: "0",
    cancel: "reject",
    options,
  });
  return items[Number(choice)];
}

/**
 * Asks until the answer is non-empty. consola's text prompt has no validation,
 * and `cancel: "reject"` keeps Ctrl+C from silently accepting a default.
 */
export async function askName(
  message: string,
  fallback?: string,
): Promise<string> {
  for (;;) {
    const answer = await consola.prompt(message, {
      type: "text",
      default: fallback,
      // clack prints the placeholder verbatim on submit, so never leave it undefined
      placeholder: fallback ?? "",
      cancel: "reject",
    });
    const value = String(answer ?? "").trim();
    if (value) return value;
    consola.warn("A name is required.");
  }
}
