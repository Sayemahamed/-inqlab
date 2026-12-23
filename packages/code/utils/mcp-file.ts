/**
 * Adds the CartoCode server to a client's config file. An existing file is
 * edited, never replaced: other servers, settings and comments survive, and a
 * file that can't be edited safely is left untouched.
 */
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import { consola } from "consola";
// The ESM build by path: Bun otherwise bundles the package's UMD build, whose
// internal require() calls crash under Node.
import {
  applyEdits,
  modify,
  parse,
  type ParseError,
} from "jsonc-parser/lib/esm/main.js";
import { parse as parseToml, stringify as stringifyToml } from "smol-toml";

import { MCP_SERVER_NAME } from "../constants";
import { displayPath, isRecord, mcpLaunch, type McpClient } from "./clients";

export type McpFileResult = {
  path: string;
  /**
   * The CartoCode entry alone. The whole file is never echoed, because other
   * servers' entries can hold secrets.
   */
  snippet: string;
} & ({ status: "created" | "updated" } | { status: "skipped"; reason: string });

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const nest = (keys: string[], value: unknown): unknown =>
  keys.reduceRight((inner, key) => ({ [key]: inner }), value);

const isToml = (file: string) => file.endsWith(".toml");

/** The text `client` needs for this project, as it would look in a new file. */
export function renderEntry(
  client: McpClient,
  projectSlug: string,
  file: string = client.file(process.cwd()),
): string {
  const entry = client.entry(mcpLaunch(projectSlug));
  const tree = nest([...client.serversPath({}), MCP_SERVER_NAME], entry);
  return isToml(file)
    ? `${stringifyToml(tree as Record<string, unknown>).trimEnd()}\n`
    : toJson(tree);
}

/** Keeps the indentation and line endings the file already uses. */
function formattingOf(text: string) {
  const indent = /^([ \t]+)["{[]/m.exec(text)?.[1] ?? "  ";
  const tabs = indent.startsWith("\t");
  return {
    insertSpaces: !tabs,
    tabSize: tabs ? 1 : indent.length,
    eol: text.includes("\r\n") ? "\r\n" : "\n",
  };
}

/** JSON and JSONC: surgical edit, so comments and layout are preserved. */
function mergeJson(
  text: string,
  client: McpClient,
  projectSlug: string,
): string {
  const errors: ParseError[] = [];
  const config: unknown = parse(text, errors, { allowTrailingComma: true });
  if (errors.length > 0) throw new Error("it is not valid JSON");
  if (!isRecord(config)) throw new Error("its top level is not a JSON object");

  const keys = client.serversPath(config);
  let node: unknown = config;
  for (const [depth, key] of keys.entries()) {
    node = (node as Record<string, unknown>)[key];
    if (node === undefined) break;
    if (!isRecord(node)) {
      throw new Error(
        `its '${keys.slice(0, depth + 1).join(".")}' is not an object`,
      );
    }
  }

  const edits = modify(
    text,
    [...keys, MCP_SERVER_NAME],
    client.entry(mcpLaunch(projectSlug)),
    { formattingOptions: formattingOf(text) },
  );
  return applyEdits(text, edits);
}

const OWN_TABLE =
  /^\s*\[\[?\s*mcp_servers\s*\.\s*(?:cartocode|"cartocode"|'cartocode')\s*[.\]]/;

/** Drops `[mcp_servers.cartocode]` and its sub-tables, keeping what follows. */
function removeOwnTables(text: string): string {
  const kept: string[] = [];
  /** Comments and blanks seen while skipping: they may belong to the next table. */
  let trailing: string[] = [];
  let skipping = false;

  for (const line of text.split("\n")) {
    if (/^\s*\[/.test(line)) {
      skipping = OWN_TABLE.test(line);
      if (!skipping) kept.push(...trailing);
      trailing = [];
    }
    if (!skipping) kept.push(line);
    else if (/^\s*(#|$)/.test(line)) trailing.push(line);
    else trailing = [];
  }
  kept.push(...trailing);
  return kept.join("\n");
}

/** Everything in a Codex config except the CartoCode server. */
function withoutOwnServer(config: Record<string, unknown>) {
  const { mcp_servers, ...rest } = config;
  const { [MCP_SERVER_NAME]: _own, ...servers } = isRecord(mcp_servers)
    ? mcp_servers
    : {};
  return { ...rest, mcp_servers: servers };
}

function mergeToml(text: string, block: string): string {
  let before: Record<string, unknown>;
  try {
    before = parseToml(text);
  } catch {
    throw new Error("it is not valid TOML");
  }

  const next = `${removeOwnTables(text).trimEnd()}\n\n${block}`.trimStart();

  // The edit is textual, so accept it only if nothing but our entry changed.
  const unsafe =
    "its 'cartocode' entry is written in a form that can't be updated";
  let after: Record<string, unknown>;
  try {
    after = parseToml(next);
  } catch {
    throw new Error(unsafe);
  }
  if (!isDeepStrictEqual(withoutOwnServer(before), withoutOwnServer(after))) {
    throw new Error(unsafe);
  }
  return next;
}

export function writeMcpConfig(
  client: McpClient,
  projectSlug: string,
  dir: string = process.cwd(),
): McpFileResult {
  const file = client.file(dir);
  const snippet = renderEntry(client, projectSlug, file);

  try {
    const exists = fs.existsSync(file);
    // A byte-order mark is legal on Windows but trips both parsers.
    const text = exists
      ? fs.readFileSync(file, "utf-8").replace(/^\uFEFF/, "")
      : "";
    const next = !text.trim()
      ? snippet
      : isToml(file)
        ? mergeToml(text, snippet)
        : mergeJson(text, client, projectSlug);

    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, next, "utf-8");
    return { status: exists ? "updated" : "created", path: file, snippet };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    return { status: "skipped", path: file, snippet, reason };
  }
}

/**
 * Tells the user (or the agent reading stdout) what happened to the config file
 * and shows the entry, so nothing needs to be re-derived.
 */
export function reportMcpConfig(
  client: McpClient,
  result: McpFileResult,
  projectSlug: string,
): void {
  const name = displayPath(client);
  if (result.status === "skipped") {
    consola.warn(
      `Left ${name} untouched: ${result.reason}. Add this to it yourself:`,
    );
  } else {
    consola.success(
      `${result.status === "created" ? "Created" : "Updated"} ${name}`,
    );
  }
  console.log(result.snippet);

  if (client.userWide && result.status !== "skipped") {
    consola.info(
      `This config is shared by every folder, so they all use '${projectSlug}' now. Run setup again to switch.`,
    );
  }
  consola.info(client.nextStep);
}
