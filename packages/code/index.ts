#!/usr/bin/env node
import { type ArgsDef, defineCommand, parseArgs, runMain } from "citty";

import { branchCommand } from "./commands/branch";
import { guideCommand } from "./commands/guide";
import { loginCommand } from "./commands/login";
import { projectCommand, projectPathCommand } from "./commands/project";
import { setupCommand } from "./commands/setup";
import { viewCommand } from "./commands/view";
import { whoamiCommand } from "./commands/whoami";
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
  // Root flags only configure `--mcp`; every subcommand declares its own.
  args: {
    mcp: {
      type: "boolean",
      description: "Start the stdio MCP server (your IDE or agent runs this)",
    },
    project: {
      type: "string",
      alias: "p",
      valueHint: "slug",
      description: "Project slug for --mcp (or CARTOCODE_PROJECT)",
    },
    branch: {
      type: "string",
      alias: "b",
      valueHint: "name",
      description:
        "Branch for --mcp (or CARTOCODE_BRANCH; default: active branch, then git branch, then main)",
    },
    "api-key": {
      type: "string",
      alias: "k",
      valueHint: "key",
      description: "API key for --mcp (or CARTOCODE_API_KEY; default: from 'login')",
    },
  },
  subCommands: {
    // For humans
    setup: setupCommand,
    view: viewCommand,
    login: loginCommand,
    whoami: whoamiCommand,
    // For agents and scripts
    guide: guideCommand,
    workspace: workspaceCommand,
    project: projectCommand,
    branch: branchCommand,
    path: projectPathCommand,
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
