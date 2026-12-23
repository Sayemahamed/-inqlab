import { defineCommand } from "citty";

import {
  BASE_URL,
  CLI_VERSION,
  MCP_FILE_NAME,
  NPX_COMMAND,
} from "../constants";
import { CLIENTS, displayPath } from "../utils/clients";
import { renderEntry } from "../utils/mcp-file";

/**
 * One snippet per distinct file format, headed by the clients that use it.
 * Built from the same table `setup` writes from.
 */
function renderClientConfigs(): string {
  const groups = new Map<string, string[]>();
  for (const client of CLIENTS) {
    const snippet = renderEntry(client, "<project-slug>");
    const name = `${client.label}: \`${displayPath(client)}\``;
    groups.set(snippet, [...(groups.get(snippet) ?? []), name]);
  }

  return [...groups]
    .map(([snippet, names]) => {
      const lang = snippet.startsWith("{") ? "json" : "toml";
      return `${names.map((n) => `- ${n}`).join("\n")}\n\n\`\`\`${lang}\n${snippet}\`\`\``;
    })
    .join("\n\n");
}

/**
 * Written for AI agents: plain Markdown on stdout, no colors, boxes or prompts.
 * Static on purpose, so it works offline and costs no network round trip.
 */
export function renderGuide(): string {
  const cli = NPX_COMMAND;

  return `# CartoCode: setup guide for AI agents (@inqlab/code v${CLI_VERSION})

Everything needed to set CartoCode up is on this page. Do not read the npm package source, node_modules or its README to work it out.

## What CartoCode is

An architecture graph engine for AI coding agents. Through MCP tools you record the code you read and write (files, functions, components, endpoints) and how they connect. CartoCode keeps that as an append-only journal per branch and folds it into a live graph. You then query the graph instead of re-reading source: a compact outline of the codebase, focused subgraphs, upstream impact before an edit, and argument checks against parameter contracts. Developers browse the same graph in the web app (${BASE_URL}).

This CLI is the bridge: \`--mcp\` runs a local stdio MCP server that forwards your tool calls to CartoCode. The tool list comes from the server, so it is always current.

## Rules

- Run only the commands on this page. \`setup\` and \`view\` are interactive menus for humans: do not run them.
- Never run \`--mcp\` in your shell. It is a stdio server for an MCP client; it waits for input and never exits.
- Keep \`@latest\` in every npx call. Outdated versions can be blocked by the server.
- Never put an API key in a config file or in the repository. The key lives in ~/.inqlab/code.json.

## Steps

### 1. Check the user is signed in

    ${cli} whoami

- Prints "Signed in as ...": go to step 2.
- Fails with "Missing API key": sign-in is a browser flow that only the user can finish. Ask them to run \`${cli} login\` in their terminal, wait for them to confirm, then run the command again. (A key can also be supplied as the CARTOCODE_API_KEY environment variable.)

### 2. Pick a workspace

    ${cli} workspace list

Prints lines like \`<slug>  <name>  (<role>)\`. Ask the user which workspace to use (by slug) unless there is only one. If they have none or want a new one, this prints the new workspace's slug:

    ${cli} workspace create "<name>"

### 3. Pick or create the project

    ${cli} project list -w <workspace-slug>

If a project for this codebase already exists, note its slug and continue at step 4. Otherwise, from the repository root:

    ${cli} project create "<name>" -w <workspace-slug>

This creates the project and writes ${MCP_FILE_NAME} into the current directory.

### 4. Add the server to your MCP client

No client reads a root ${MCP_FILE_NAME} unless it is listed for yours below. Put the "cartocode" entry in your client's file, creating it if needed. If the file already holds other servers or settings, add the entry to them; never overwrite the file. Project paths are relative to the repository root.

${renderClientConfigs()}

### 5. Verify, then restart the client

    ${cli} branch list -p <project-slug>

It succeeds when the key can access the project (a new project may have no branches yet). Then restart or reload the MCP client (some need a new session, and some ignore project config until the user trusts the folder) so it launches the server. The CartoCode tools then appear, and the server sends its workflow instructions on connect: follow them.

The user can browse the graph at ${BASE_URL}/projects/<project-slug>/visualize.

## Branches

You write to one branch per project: \`--branch\` / CARTOCODE_BRANCH, else the branch set with \`branch switch\`, else the current git branch, else \`main\`. Nothing to configure: a missing branch is forked from \`main\` on first use. Manage branches with \`${cli} branch list|create|switch -p <project-slug>\`.

## Troubleshooting

- "Missing API key": the user has not run \`login\` (step 1).
- "Missing project slug": pass \`-p <project-slug>\` or set CARTOCODE_PROJECT.
- "CARTOCODE_OUTDATED_ERROR" or "OUTDATED CLI VERSION": use \`@latest\`.
- The tools never appear: the entry is in the wrong file for your client (step 4), or the client was not restarted or does not trust the folder yet (step 5).

## Environment variables

CARTOCODE_API_KEY, CARTOCODE_PROJECT, CARTOCODE_BRANCH, CARTOCODE_URL (point at another CartoCode instance).
`;
}

export const guideCommand = defineCommand({
  meta: {
    name: "guide",
    description: "Print the step-by-step setup guide for AI agents",
  },
  run() {
    process.stdout.write(renderGuide());
  },
});
