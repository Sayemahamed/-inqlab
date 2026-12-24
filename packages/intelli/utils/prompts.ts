/** Shared pieces of the interactive (human) commands. */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { consola } from "consola";

import { runBrowserLogin } from "../commands/login";
import { NPX_COMMAND } from "../constants";
import { ApiError, getMe } from "./api";
import { loadConfig } from "./config";

const CANCELLED = "ConsolaPromptCancelledError";

/**
 * Runs an interactive command. Prompts wait forever without a terminal, which
 * is how an agent would hang, so fail fast and point it to the other commands.
 */
export async function runInteractive(
  command: string,
  flow: () => Promise<void>,
): Promise<void> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    consola.error(`'${command}' is interactive and needs a terminal.`);
    consola.info(`Agents and scripts: run '${NPX_COMMAND} guide'.`);
    process.exit(1);
  }

  try {
    await flow();
  } catch (err: unknown) {
    if (err instanceof Error && err.name === CANCELLED) {
      consola.info("Cancelled.");
      process.exit(130);
    }
    consola.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

/** A working account API key, signing in through the browser if needed. */
export async function ensureSignedIn(): Promise<string> {
  const { apiKey } = loadConfig();
  if (apiKey) {
    try {
      const { user } = await getMe(apiKey);
      consola.info(`Signed in as ${user.email}`);
      return apiKey;
    } catch (err: unknown) {
      if (!(err instanceof ApiError && err.status === 401)) throw err;
      consola.warn("Your saved API key is no longer valid.");
    }
  }

  consola.info("Opening your browser to sign in...");
  return runBrowserLogin();
}

/** Asks for one line of text. Returns "" when skipped. */
export async function ask(
  message: string,
  fallback?: string,
): Promise<string> {
  const answer = await consola.prompt(message, {
    type: "text",
    default: fallback,
    // the placeholder is printed verbatim on submit, so never leave it undefined
    placeholder: fallback ?? "",
    cancel: "reject",
  });
  return String(answer ?? "").trim();
}

/** Asks until `parse` accepts the answer; a thrown error is shown and re-asked. */
export async function askUntil<T>(
  message: string,
  parse: (answer: string) => T,
  fallback?: string,
): Promise<T> {
  for (;;) {
    try {
      return parse(await ask(message, fallback));
    } catch (err: unknown) {
      if (err instanceof Error && err.name === CANCELLED) throw err;
      consola.warn(err instanceof Error ? err.message : String(err));
    }
  }
}

/** Like `ask`, but does not echo what is typed. */
export function askSecret(message: string): Promise<string> {
  process.stdout.write(`${message}: `);
  const muted = new Writable({ write: (_chunk, _encoding, done) => done() });
  const rl = createInterface({
    input: process.stdin,
    output: muted,
    terminal: true,
  });

  return new Promise((resolve, reject) => {
    rl.question("", (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer.trim());
    });
    rl.on("SIGINT", () => {
      rl.close();
      process.stdout.write("\n");
      reject(Object.assign(new Error("Cancelled"), { name: CANCELLED }));
    });
  });
}

export async function confirm(
  message: string,
  initial = true,
): Promise<boolean> {
  return Boolean(
    await consola.prompt(message, {
      type: "confirm",
      initial,
      cancel: "reject",
    }),
  );
}

/** Arrow-key list of `items`. */
export async function choose<T>(
  message: string,
  items: T[],
  describe: (item: T) => { label: string; hint?: string },
): Promise<T> {
  // Option values are list indexes.
  const choice = await consola.prompt(message, {
    type: "select",
    initial: "0",
    cancel: "reject",
    options: items.map((item, i) => ({ value: String(i), ...describe(item) })),
  });
  return items[Number(choice)] as T;
}
