import os from "node:os";
import path from "node:path";

/**
 * CartoCode server. `CARTOCODE_URL` points the CLI at another instance (e.g. local dev).
 */
export const BASE_URL = (
  process.env.CARTOCODE_URL || "https://cartocode.inqlab.dev"
).replace(/\/+$/, "");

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
export const CLI_VERSION = "1.0.5";

/**
 * Model Context Protocol server metadata.
 */
export const MCP_SERVER_NAME = "cartocode";
