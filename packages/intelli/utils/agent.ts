/**
 * Shared pieces of the non-interactive commands: they never prompt, print a
 * short readable result (the full API response with `--json`), and on failure
 * write to stderr and exit 1.
 */
import { NPX_COMMAND } from "../constants";
import { ApiError } from "./api";
import { loadConfig } from "./config";

export const jsonArg = {
  json: { type: "boolean", description: "Print the full response as JSON" },
} as const;

export function requireApiKey(): string {
  const { apiKey } = loadConfig();
  if (!apiKey) {
    throw new Error(`Not signed in. Run: ${NPX_COMMAND} login <apiKey>`);
  }
  return apiKey;
}

export async function runAgent<T>(
  json: boolean | undefined,
  task: () => Promise<T>,
  format: (result: T) => string,
): Promise<void> {
  try {
    const result = await task();
    process.stdout.write(
      `${json ? JSON.stringify(result, null, 2) : format(result)}\n`,
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const status = err instanceof ApiError ? err.status : undefined;
    process.stderr.write(
      `${json ? JSON.stringify({ success: false, statusCode: status, message }, null, 2) : `Error: ${message}`}\n`,
    );
    process.exit(1);
  }
}

/** Left-aligned columns, two spaces apart. */
export function table(header: string[], rows: string[][]): string {
  const widths = header.map((title, i) =>
    Math.max(title.length, ...rows.map((row) => row[i]?.length ?? 0)),
  );
  return [header, ...rows]
    .map((row) =>
      row
        .map((cell, i) => cell.padEnd(widths[i] ?? 0))
        .join("  ")
        .trimEnd(),
    )
    .join("\n");
}
