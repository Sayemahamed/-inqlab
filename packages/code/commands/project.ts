import { defineCommand } from "citty";
import { consola } from "consola";

import { createProject, listProjects, setProjectPath } from "../api";
import { resolveApiKey } from "../utils/auth";
import { GENERIC_CLIENT } from "../utils/clients";
import { reportMcpConfig, writeMcpConfig } from "../utils/mcp-file";
import { resolveProject } from "../utils/project";

export const projectListCommand = defineCommand({
  meta: {
    name: "list",
    description: "List projects (all or filtered by workspace)",
  },
  args: {
    workspace: {
      type: "string",
      alias: "w",
      valueHint: "slug",
      description: "Filter by workspace slug",
    },
    "api-key": {
      type: "string",
      alias: "k",
      valueHint: "key",
      description: "Override API key",
    },
  },
  async run({ args }) {
    const key = resolveApiKey(args["api-key"]);
    const projects = await listProjects(key, args.workspace);
    if (projects.length === 0) {
      consola.info("No projects found.");
      return;
    }

    for (const p of projects) {
      console.log(`  ${p.slug.padEnd(28)} ${p.name}  [${p.workspaceSlug}]`);
    }
  },
});

export const projectCreateCommand = defineCommand({
  meta: {
    name: "create",
    description:
      "Create a project in a workspace and write mcp.json to the current directory",
  },
  args: {
    name: {
      type: "positional",
      valueHint: "name",
      description: "Project name",
      required: true,
    },
    workspace: {
      type: "string",
      alias: "w",
      valueHint: "slug",
      description: "Target workspace slug",
      required: true,
    },
    "api-key": {
      type: "string",
      alias: "k",
      valueHint: "key",
      description: "Override API key",
    },
  },
  async run({ args }) {
    const key = resolveApiKey(args["api-key"]);
    const p = await createProject(key, args.workspace, args.name);
    consola.success(`Created project '${p.name}' (${p.slug})`);
    reportMcpConfig(
      GENERIC_CLIENT,
      writeMcpConfig(GENERIC_CLIENT, p.slug),
      p.slug,
    );
  },
});

export const projectPathCommand = defineCommand({
  meta: {
    name: "path",
    description: "Link a local checkout (default: cwd)",
  },
  args: {
    project: {
      type: "string",
      alias: "p",
      valueHint: "slug",
      description: "Project slug in CartoCode",
    },
    path: {
      type: "positional",
      valueHint: "dir",
      description: "Local checkout directory (defaults to current directory)",
      required: false,
    },
    "api-key": {
      type: "string",
      alias: "k",
      valueHint: "key",
      description: "Override API key",
    },
  },
  async run({ args }) {
    const key = resolveApiKey(args["api-key"]);
    const project = resolveProject(args.project);
    const targetPath = args.path || process.cwd();
    const result = await setProjectPath(key, project, targetPath);
    consola.success(`Linked ${result.project} → ${result.path}`);
  },
});

export const projectCommand = defineCommand({
  meta: {
    name: "project",
    description: "Manage CartoCode projects",
  },
  subCommands: {
    list: projectListCommand,
    create: projectCreateCommand,
  },
});
