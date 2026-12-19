import { defineCommand } from "citty";
import { consola } from "consola";

import { createWorkspace, listWorkspaces } from "../api";
import { resolveApiKey } from "../utils/auth";

export const workspaceListCommand = defineCommand({
  meta: {
    name: "list",
    description: "List accessible workspaces",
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
    const key = resolveApiKey(args["api-key"]);
    const workspaces = await listWorkspaces(key);
    if (workspaces.length === 0) {
      consola.warn(
        "No workspaces yet: npx -y @inqlab/code workspace create <name>",
      );
      return;
    }

    for (const w of workspaces) {
      console.log(`  ${w.slug.padEnd(28)} ${w.name}  (${w.role})`);
    }
  },
});

export const workspaceCreateCommand = defineCommand({
  meta: {
    name: "create",
    description: "Create a new workspace",
  },
  args: {
    name: {
      type: "positional",
      valueHint: "name",
      description: "Workspace name",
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
    const ws = await createWorkspace(key, args.name);
    consola.success(`Created workspace '${ws.name}' (${ws.slug})`);
  },
});

export const workspaceCommand = defineCommand({
  meta: {
    name: "workspace",
    description: "Manage CartoCode workspaces",
  },
  subCommands: {
    list: workspaceListCommand,
    create: workspaceCreateCommand,
  },
});
