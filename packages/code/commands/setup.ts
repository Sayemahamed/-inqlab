import path from "node:path";

import { defineCommand } from "citty";
import { consola } from "consola";
import { colors } from "consola/utils";

import { createProject, createWorkspace, listWorkspaces } from "../api";
import { MCP_FILE_NAME, NPX_COMMAND } from "../constants";
import { findApiKey } from "../utils/auth";
import { reportMcpFile, writeMcpFile } from "../utils/mcp-file";
import { runLoginFlow } from "./login";

interface Picked {
  slug: string;
  name: string;
}

/** Thrown by consola prompts (with `cancel: "reject"`) on Ctrl+C / Esc. */
const isCancel = (err: unknown) =>
  err instanceof Error && err.name === "ConsolaPromptCancelledError";

/**
 * Asks until the answer is non-empty. consola's text prompt has no validation,
 * and `cancel: "reject"` keeps Ctrl+C from silently accepting a default.
 */
async function askName(message: string, fallback?: string): Promise<string> {
  for (;;) {
    const answer = await consola.prompt(message, {
      type: "text",
      default: fallback,
      // clack prints the placeholder verbatim on submit, so never leave it undefined
      placeholder: fallback ?? "",
      cancel: "reject",
    });
    const value = String(answer ?? "").trim();
    if (value) return value;
    consola.warn("A name is required.");
  }
}

async function ensureApiKey(override?: string): Promise<string> {
  const existing = findApiKey(override);
  if (existing) return existing;

  consola.warn("You are not signed in to CartoCode.");
  const signIn = await consola.prompt("Open your browser to sign in now?", {
    type: "confirm",
    initial: true,
    cancel: "reject",
  });
  if (!signIn) {
    consola.info(`Sign in whenever you are ready: ${NPX_COMMAND} login`);
    process.exit(1);
  }

  await runLoginFlow();
  const key = findApiKey();
  if (!key) {
    consola.error("Sign-in finished but no API key was saved.");
    process.exit(1);
  }
  return key;
}

async function createWorkspaceInteractively(key: string): Promise<Picked> {
  const name = await askName("Workspace name");
  const ws = await createWorkspace(key, name);
  consola.success(`Created workspace '${ws.name}' (${ws.slug})`);
  return ws;
}

async function pickWorkspace(key: string): Promise<Picked> {
  consola.start("Loading your workspaces...");
  const workspaces = await listWorkspaces(key);

  if (workspaces.length === 0) {
    consola.info("You have no workspaces yet. Let's create one.");
    return createWorkspaceInteractively(key);
  }

  // Option values are list indexes, so no workspace slug can collide with the
  // trailing "create new" entry.
  const createNew = String(workspaces.length);
  const choice = await consola.prompt("Select a workspace", {
    type: "select",
    initial: "0",
    cancel: "reject",
    options: [
      ...workspaces.map((w, i) => ({
        value: String(i),
        label: w.name,
        hint: `${w.slug} · ${w.role}`,
      })),
      { value: createNew, label: "+ Create a new workspace" },
    ],
  });

  return choice === createNew
    ? createWorkspaceInteractively(key)
    : workspaces[Number(choice)];
}

export const setupCommand = defineCommand({
  meta: {
    name: "setup",
    description:
      "Interactive setup for humans: pick a workspace, create a project, get mcp.json",
  },
  args: {
    "api-key": {
      type: "string",
      alias: "k",
      valueHint: "key",
      description: "Override API key",
    },
  },
  async run({ args }) {
    // Prompts wait on keyboard input forever when there is no terminal, which
    // is exactly how an agent would hang. Fail fast and point it at `guide`.
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      consola.error("'setup' is interactive and needs a terminal.");
      consola.info(
        `Agents and scripts: run '${NPX_COMMAND} guide' for the non-interactive steps.`,
      );
      process.exit(1);
    }

    consola.box(
      `${colors.bold(colors.cyan("CartoCode setup"))}\n${colors.dim(`Create a project and get its ${MCP_FILE_NAME}`)}`,
    );

    try {
      const key = await ensureApiKey(args["api-key"]);
      const workspace = await pickWorkspace(key);
      const projectName = await askName(
        `Project name (in ${workspace.name})`,
        path.basename(process.cwd()),
      );

      consola.start(`Creating project '${projectName}'...`);
      const project = await createProject(key, workspace.slug, projectName);
      consola.success(`Created project '${project.name}' (${project.slug})`);

      reportMcpFile(writeMcpFile(project.slug), project.slug);
    } catch (err: unknown) {
      if (isCancel(err)) {
        consola.info("Setup cancelled.");
        process.exit(130);
      }
      consola.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    }
  },
});
