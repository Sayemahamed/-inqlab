import fs from "node:fs";
import path from "node:path";

import { consola } from "consola";
import { colors } from "consola/utils";

import {
  BASE_URL,
  DEFAULT_BASE_URL,
  MCP_FILE_NAME,
  MCP_SERVER_NAME,
  NPX_COMMAND,
  NPX_PACKAGE,
} from "../constants";

interface McpServerEntry {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export type McpFileResult =
  | {
      /** `updated`: the file existed; only the cartocode entry was added or replaced. */
      status: "created" | "updated";
      path: string;
      content: string;
    }
  | {
      status: "skipped";
      path: string;
      reason: string;
      /** What the file should contain, for the user to place by hand. */
      content: string;
    };

/**
 * The server entry agents launch. It carries no secrets: the API key stays in
 * ~/.inqlab/code.json, so the file is safe to commit.
 */
function serverEntry(projectSlug: string): McpServerEntry {
  const entry: McpServerEntry = {
    command: "npx",
    args: ["-y", NPX_PACKAGE, "--mcp", "-p", projectSlug],
  };
  // A project on a non-default instance is unreachable without the same URL.
  if (BASE_URL !== DEFAULT_BASE_URL) entry.env = { CARTOCODE_URL: BASE_URL };
  return entry;
}

const render = (config: unknown) => `${JSON.stringify(config, null, 2)}\n`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Writes `mcp.json` into `dir`. An existing file is merged, never replaced:
 * other servers and top-level keys survive, and only `mcpServers.cartocode`
 * is set. A file that can't be merged safely is left untouched.
 */
export function writeMcpFile(
  projectSlug: string,
  dir: string = process.cwd(),
): McpFileResult {
  const file = path.join(dir, MCP_FILE_NAME);
  const fresh = { mcpServers: { [MCP_SERVER_NAME]: serverEntry(projectSlug) } };

  try {
    if (!fs.existsSync(file)) {
      const content = render(fresh);
      fs.writeFileSync(file, content, "utf-8");
      return { status: "created", path: file, content };
    }

    let existing: unknown;
    try {
      existing = JSON.parse(fs.readFileSync(file, "utf-8"));
    } catch {
      return skipped(file, fresh, "it is not valid JSON");
    }
    if (!isRecord(existing)) {
      return skipped(file, fresh, "its top level is not a JSON object");
    }
    if (existing.mcpServers !== undefined && !isRecord(existing.mcpServers)) {
      return skipped(file, fresh, "its 'mcpServers' is not an object");
    }

    const merged = {
      ...existing,
      mcpServers: { ...existing.mcpServers, ...fresh.mcpServers },
    };
    const content = render(merged);
    fs.writeFileSync(file, content, "utf-8");
    return { status: "updated", path: file, content };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    return skipped(file, fresh, reason);
  }
}

function skipped(
  file: string,
  fresh: unknown,
  reason: string,
): McpFileResult {
  return { status: "skipped", path: file, reason, content: render(fresh) };
}

/**
 * Tells the user (or the agent reading stdout) what happened to mcp.json and
 * hands over its content, so nothing needs to be re-derived.
 */
export function reportMcpFile(result: McpFileResult, projectSlug: string): void {
  if (result.status === "skipped") {
    consola.warn(
      `Left ${result.path} untouched: ${result.reason}. Put this in your MCP config yourself:`,
    );
    console.log(result.content);
  } else {
    consola.success(
      `${result.status === "created" ? "Created" : "Updated"} ${result.path}`,
    );
    console.log(result.content);
  }

  consola.info(
    `Copy it to where your agent reads MCP config (Claude Code: ${colors.cyan(".mcp.json")}, Cursor: ${colors.cyan(".cursor/mcp.json")}).`,
  );
  consola.info(`Other clients and details: ${colors.cyan(`${NPX_COMMAND} guide`)}`);
  consola.info(`Verify: ${colors.cyan(`${NPX_COMMAND} status -p ${projectSlug}`)}`);
}
