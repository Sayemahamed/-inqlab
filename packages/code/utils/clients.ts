/**
 * Every IDE and agent CLI that `setup` can configure: which file it reads MCP
 * servers from and what an entry there looks like. `setup` writes from this
 * table and `guide` documents from it, so the two cannot drift apart.
 *
 * Each client owns its format and changes it from time to time; check the
 * client's docs before editing an entry.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  BASE_URL,
  DEFAULT_BASE_URL,
  MCP_FILE_NAME,
  NPX_COMMAND,
  NPX_PACKAGE,
} from "../constants";

/** How the CartoCode server is started, before a client dresses it up. */
export interface McpLaunch {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export interface McpClient {
  id: string;
  label: string;
  /** Absolute path of the config file for a project rooted at `dir`. */
  file: (dir: string) => string;
  /** The client has one config per user, shared by every folder. */
  userWide?: boolean;
  /** Keys leading to the object that maps server names to entries. */
  serversPath: (config: Record<string, unknown>) => string[];
  entry: (launch: McpLaunch) => Record<string, unknown>;
  /** What the user does once the file is written. */
  nextStep: string;
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The launch command agents run. It carries no secrets: the API key stays in
 * ~/.inqlab/code.json, so project config files are safe to commit.
 */
export function mcpLaunch(projectSlug: string): McpLaunch {
  const launch: McpLaunch = {
    command: "npx",
    args: ["-y", NPX_PACKAGE, "--mcp", "-p", projectSlug],
  };
  // A project on a non-default instance is unreachable without the same URL.
  if (BASE_URL !== DEFAULT_BASE_URL) launch.env = { CARTOCODE_URL: BASE_URL };
  return launch;
}

/** The first of `names` that exists in the project, else the first of them. */
const inProject =
  (preferred: string, ...others: string[]) =>
  (dir: string) =>
    [preferred, ...others]
      .map((name) => path.join(dir, name))
      .find((file) => fs.existsSync(file)) ?? path.join(dir, preferred);

function claudeDesktopFile(): string {
  const home = os.homedir();
  const base =
    process.platform === "darwin"
      ? path.join(home, "Library", "Application Support")
      : process.platform === "win32"
        ? process.env.APPDATA || path.join(home, "AppData", "Roaming")
        : process.env.XDG_CONFIG_HOME || path.join(home, ".config");
  return path.join(base, "Claude", "claude_desktop_config.json");
}

const under =
  (...keys: string[]) =>
  () =>
    keys;

const plain = (launch: McpLaunch) => ({ ...launch });

/** `.mcp.json` is shared by several clients, so they must write the same entry. */
const sharedDotMcp = {
  file: inProject(".mcp.json"),
  serversPath: under("mcpServers"),
  entry: (launch: McpLaunch) => ({ type: "stdio", ...launch }),
};

/** Fallback for clients not listed here, and what `project create` writes. */
export const GENERIC_CLIENT: McpClient = {
  id: "other",
  label: `Other (generic ${MCP_FILE_NAME})`,
  file: inProject(MCP_FILE_NAME),
  serversPath: under("mcpServers"),
  entry: plain,
  nextStep: `Copy the 'cartocode' entry to where your client reads MCP config (locations: ${NPX_COMMAND} guide).`,
};

export const CLIENTS: McpClient[] = [
  {
    ...sharedDotMcp,
    id: "claude-code",
    label: "Claude Code",
    nextStep: "Restart Claude Code here and approve the 'cartocode' server.",
  },
  {
    id: "cursor",
    label: "Cursor",
    file: inProject(".cursor/mcp.json"),
    serversPath: under("mcpServers"),
    entry: plain,
    nextStep: "Reload Cursor and check that 'cartocode' is enabled.",
  },
  {
    ...sharedDotMcp,
    id: "vscode",
    label: "VS Code (GitHub Copilot)",
    nextStep:
      "Reload VS Code and select the Copilot harness in chat to use 'cartocode'.",
  },
  {
    ...sharedDotMcp,
    id: "copilot-cli",
    label: "GitHub Copilot CLI",
    nextStep: "Restart 'copilot' here and trust the folder if asked.",
  },
  {
    id: "codex",
    label: "Codex CLI",
    file: inProject(".codex/config.toml"),
    serversPath: under("mcp_servers"),
    entry: plain,
    nextStep:
      "Codex reads project config only in trusted folders: trust this one when asked.",
  },
  {
    id: "gemini-cli",
    label: "Gemini CLI",
    file: inProject(".gemini/settings.json"),
    serversPath: under("mcpServers"),
    entry: plain,
    nextStep: "Restart 'gemini' here.",
  },
  {
    id: "antigravity",
    label: "Antigravity (IDE and CLI)",
    file: inProject(".agents/mcp_config.json"),
    serversPath: under("mcpServers"),
    entry: plain,
    nextStep: "Restart Antigravity here.",
  },
  {
    id: "opencode",
    label: "OpenCode",
    file: inProject(
      "opencode.json",
      "opencode.jsonc",
      ".opencode/opencode.json",
      ".opencode/opencode.jsonc",
    ),
    // OpenCode 2 nests servers under `mcp.servers` and still reads the v1
    // layout; follow whichever the file already uses.
    serversPath: (config) =>
      isRecord(config.mcp) && isRecord(config.mcp.servers)
        ? ["mcp", "servers"]
        : ["mcp"],
    entry: ({ command, args, env }) => ({
      type: "local",
      command: [command, ...args],
      ...(env && { environment: env }),
    }),
    nextStep: "Restart 'opencode' here.",
  },
  {
    id: "zed",
    label: "Zed",
    file: inProject(".zed/settings.json"),
    serversPath: under("context_servers"),
    entry: plain,
    nextStep: "Trust this project in Zed so it can start the server.",
  },
  {
    id: "devin",
    label: "Devin Desktop (Windsurf)",
    file: inProject(".devin/mcp_config.json"),
    serversPath: under("mcpServers"),
    entry: plain,
    nextStep:
      "Reload Devin Desktop. Older Windsurf builds only read ~/.codeium/windsurf/mcp_config.json.",
  },
  {
    id: "claude-desktop",
    label: "Claude Desktop",
    file: claudeDesktopFile,
    userWide: true,
    serversPath: under("mcpServers"),
    entry: plain,
    nextStep: "Quit Claude Desktop completely and open it again.",
  },
  GENERIC_CLIENT,
];

/** Short form of a config path for prompts and messages. */
export function displayPath(
  client: McpClient,
  dir: string = process.cwd(),
): string {
  const file = client.file(dir);
  if (!client.userWide) return path.relative(dir, file);
  const home = os.homedir();
  return file.startsWith(home + path.sep)
    ? `~${file.slice(home.length)}`
    : file;
}
