import { defineCommand } from "citty";

import {
  BASE_URL,
  CLI_VERSION,
  MCP_FILE_NAME,
  NPX_COMMAND,
} from "../constants";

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

- Run only the non-interactive commands on this page. \`setup\` is an interactive wizard for humans: do not run it.
- Never run \`--mcp\` in your shell. It is a stdio server for an MCP client; it waits for input and never exits.
- Keep \`@latest\` in every npx call. Outdated versions can be blocked by the server.
- Never put an API key in ${MCP_FILE_NAME} or in the repository. The key lives in ~/.inqlab/code.json.

## Steps

### 1. Check the user is signed in

    ${cli} workspace list

- Prints lines like \`<slug>  <name>  (<role>)\`: signed in, go to step 2.
- Fails with "Missing API key": sign-in is a browser flow that only the user can finish. Ask them to run \`${cli} login\` in their terminal, wait for them to confirm, then run the command again. (A key can also be supplied as the CARTOCODE_API_KEY environment variable.)

### 2. Pick a workspace

Ask the user which workspace to use (by slug) unless there is only one. If they have none or want a new one:

    ${cli} workspace create "<name>"

It prints the new workspace's slug.

### 3. Pick or create the project

    ${cli} project list -w <workspace-slug>

If a project for this codebase already exists, note its slug and continue at step 4 (existing project). Otherwise, from the repository root:

    ${cli} project create "<name>" -w <workspace-slug>

This creates the project and writes ${MCP_FILE_NAME} into the current directory.

### 4. Get ${MCP_FILE_NAME}

\`project create\` writes it for you. For an existing project, create it yourself with that project's slug:

    {
      "mcpServers": {
        "cartocode": {
          "command": "npx",
          "args": ["-y", "@inqlab/code@latest", "--mcp", "-p", "<project-slug>"]
        }
      }
    }

If ${MCP_FILE_NAME} already exists, only the "cartocode" entry is added or replaced; other servers are kept.

### 5. Register it with your MCP client

No client reads a root ${MCP_FILE_NAME} by itself. Put the same server entry where yours looks for MCP config:

| Client | Where |
| --- | --- |
| Claude Code | \`.mcp.json\` in the repo root (same content), or \`claude mcp add cartocode -- npx -y @inqlab/code@latest --mcp -p <project-slug>\` |
| Cursor | \`.cursor/mcp.json\` (same content) |
| VS Code | \`.vscode/mcp.json\`, but the top-level key is \`servers\` and the entry needs \`"type": "stdio"\` |
| Windsurf | \`~/.codeium/windsurf/mcp_config.json\` (same content) |
| Claude Desktop | \`claude_desktop_config.json\` (same content) |

If the target file already has other servers, add the "cartocode" entry to them; do not overwrite the file.

### 6. Verify, then restart the client

    ${cli} status -p <project-slug>

Expect "Signed in as ..." and a Tools line. Then restart or reload the MCP client (some need a new session) so it launches the server. The CartoCode tools then appear, and the server sends its workflow instructions on connect: follow them.

## Branches

You write to one branch per project: \`--branch\` / CARTOCODE_BRANCH, else the branch set with \`branch switch\`, else the current git branch, else \`main\`. Nothing to configure: a missing branch is forked from \`main\` on first use. Manage branches with \`${cli} branch list|create|switch -p <project-slug>\`.

## Troubleshooting

- "Missing API key": the user has not run \`login\` (step 1).
- "Missing project slug": pass \`-p <project-slug>\` or set CARTOCODE_PROJECT.
- "CARTOCODE_OUTDATED_ERROR" or "OUTDATED CLI VERSION": use \`@latest\`.
- The tools never appear: the entry is in the wrong file for your client (step 5), or the client was not restarted (step 6).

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
