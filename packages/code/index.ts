#!/usr/bin/env node
import { type ArgsDef, defineCommand, parseArgs, runMain } from "citty";

import { branchCommand } from "./commands/branch";
import { guideCommand } from "./commands/guide";
import { loginCommand } from "./commands/login";
import { projectCommand, projectPathCommand } from "./commands/project";
import { setupCommand } from "./commands/setup";
import { statusCommand } from "./commands/status";
import { workspaceCommand } from "./commands/workspace";
import { checkCliVersion } from "./config";
import { CLI_VERSION } from "./constants";
import { startMcpServer } from "./mcp";
import { resolveApiKey } from "./utils/auth";
import { resolveProject } from "./utils/project";

const main = defineCommand({
  meta: {
    name: "cartocode",
    version: CLI_VERSION,
    description:
      "CartoCode Architecture Graph Engine & Model Context Protocol Gateway",
  },
  args: {
    mcp: {
      type: "boolean",
      description: "Start stdio MCP server for Cursor / Claude",
    },
    project: {
      type: "string",
      alias: "p",
      valueHint: "slug",
      description: "Project slug in CartoCode (or CARTOCODE_PROJECT)",
    },
    workspace: {
      type: "string",
      alias: "w",
      valueHint: "slug",
      description: "Workspace slug in CartoCode",
    },
    branch: {
      type: "string",
      alias: "b",
      valueHint: "name",
      description:
        "Target branch override (or CARTOCODE_BRANCH; default: active branch, then git branch, then main)",
    },
    from: {
      type: "string",
      valueHint: "branch",
      description: "Source branch for 'branch create' (default: main)",
    },
    "api-key": {
      type: "string",
      alias: "k",
      valueHint: "key",
      description: "Override API key (or CARTOCODE_API_KEY; default: from 'login')",
    },
  },
  subCommands: {
    guide: guideCommand,
    setup: setupCommand,
    login: loginCommand,
    workspace: workspaceCommand,
    ws: workspaceCommand,
    project: projectCommand,
    proj: projectCommand,
    branch: branchCommand,
    br: branchCommand,
    path: projectPathCommand,
    status: statusCommand,
  },
  async setup({ rawArgs, args }) {
    // `guide` is read by agents: keep its stdout to the guide alone, and
    // skip the daily network check so it prints instantly and offline.
    if (rawArgs[0] === "guide") return;
    await checkCliVersion({ force: false, isMcp: args.mcp });
  },
});

const MCP_ARGS: ArgsDef = {
  mcp: { type: "boolean" },
  project: { type: "string", alias: "p" },
  branch: { type: "string", alias: "b" },
  "api-key": { type: "string", alias: "k" },
};

const argv = process.argv.slice(2);
const isHelp = argv.includes("--help") || argv.includes("-h");

// citty treats the first non-flag argument as a subcommand, so `--mcp -p slug`
// would mistake the slug for a command. Handle `--mcp` before subcommand
// dispatch to keep the documented `--mcp -p <project>` invocation working.
if (argv.includes("--mcp") && !isHelp) {
  runMcp(argv).catch((err: unknown) => {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
} else {
  runMain(main);
}

async function runMcp(args: string[]): Promise<void> {
  await checkCliVersion({ force: false, isMcp: true });
  const parsed = parseArgs(args, MCP_ARGS) as {
    project?: string;
    branch?: string;
    "api-key"?: string;
  };
  const apiKey = resolveApiKey(parsed["api-key"]);
  const projectSlug = resolveProject(parsed.project);
  await startMcpServer({
    apiKey,
    projectSlug,
    branchOverride: parsed.branch || process.env.CARTOCODE_BRANCH,
  });
}
