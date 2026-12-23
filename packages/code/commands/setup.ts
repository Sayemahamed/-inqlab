import path from "node:path";

import { defineCommand } from "citty";
import { consola } from "consola";
import { colors } from "consola/utils";

import {
  createProject,
  createWorkspace,
  listProjects,
  listWorkspaces,
} from "../api";
import { CLIENTS, displayPath, type McpClient } from "../utils/clients";
import { reportMcpConfig, writeMcpConfig } from "../utils/mcp-file";
import {
  askName,
  choose,
  ensureApiKey,
  runInteractive,
} from "../utils/prompts";

interface Picked {
  slug: string;
  name: string;
}

async function pickWorkspace(key: string): Promise<Picked> {
  consola.start("Loading your workspaces...");
  const workspaces = await listWorkspaces(key);

  if (workspaces.length > 0) {
    const picked = await choose(
      "Select a workspace",
      workspaces,
      (w) => ({ label: w.name, hint: `${w.slug} · ${w.role}` }),
      "+ Create a new workspace",
    );
    if (picked) return picked;
  } else {
    consola.info("You have no workspaces yet. Let's create one.");
  }

  const ws = await createWorkspace(key, await askName("Workspace name"));
  consola.success(`Created workspace '${ws.name}' (${ws.slug})`);
  return ws;
}

async function pickProject(key: string, workspace: Picked): Promise<Picked> {
  consola.start(`Loading projects in ${workspace.name}...`);
  const projects = await listProjects(key, workspace.slug);

  if (projects.length > 0) {
    const picked = await choose(
      "Select a project",
      projects,
      (p) => ({ label: p.name, hint: p.slug }),
      "+ Create a new project",
    );
    if (picked) return picked;
  } else {
    consola.info(`No projects in ${workspace.name} yet. Let's create one.`);
  }

  const name = await askName(
    `Project name (in ${workspace.name})`,
    path.basename(process.cwd()),
  );
  const project = await createProject(key, workspace.slug, name);
  consola.success(`Created project '${project.name}' (${project.slug})`);
  return project;
}

async function pickClient(): Promise<McpClient> {
  const picked = await choose(
    "Which IDE or agent CLI do you use?",
    CLIENTS,
    (c) => ({
      label: c.label,
      hint: c.userWide
        ? `${displayPath(c)} · applies to every folder`
        : displayPath(c),
    }),
  );
  return picked as McpClient; // no "create new" entry, so always one of them
}

export const setupCommand = defineCommand({
  meta: {
    name: "setup",
    description:
      "Interactive: pick a workspace, project and IDE/agent, and write its MCP config",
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
    await runInteractive("setup", async () => {
      consola.box(
        `${colors.bold(colors.cyan("CartoCode setup"))}\n${colors.dim("Connect a project to your IDE or agent")}`,
      );

      const key = await ensureApiKey(args["api-key"]);
      const workspace = await pickWorkspace(key);
      const project = await pickProject(key, workspace);
      const client = await pickClient();

      reportMcpConfig(
        client,
        writeMcpConfig(client, project.slug),
        project.slug,
      );
    });
  },
});
