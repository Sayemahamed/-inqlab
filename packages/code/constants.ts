import os from "node:os";
import path from "node:path";

/**
 * Production CartoCode server.
 */
export const DEFAULT_BASE_URL = "https://cartocode.inqlab.dev";

/**
 * CartoCode server. `CARTOCODE_URL` points the CLI at another instance (e.g. local dev).
 */
export const BASE_URL = (process.env.CARTOCODE_URL || DEFAULT_BASE_URL).replace(
  /\/+$/,
  "",
);

/**
 * Local port the browser login redirects back to.
 */
export const CALLBACK_PORT = 9876;

/**
 * Global configuration directory and file locations.
 */
export const CONFIG_DIR = path.join(os.homedir(), ".inqlab");
export const CONFIG_FILE = path.join(CONFIG_DIR, "code.json");

/**
 * Package release version for @inqlab/code.
 */
export const CLI_VERSION = "1.0.6";

/**
 * Model Context Protocol server metadata.
 */
export const MCP_SERVER_NAME = "cartocode";

/**
 * How agents and humans invoke this CLI. `@latest` skips npx's stale cache so
 * every call, including the one inside a generated mcp.json, runs the newest release.
 */
export const NPX_PACKAGE = "@inqlab/code@latest";
export const NPX_COMMAND = `npx -y ${NPX_PACKAGE}`;

/**
 * Name of the MCP config file written into the working directory.
 */
export const MCP_FILE_NAME = "mcp.json";
