import { defineCommand } from "citty";
import { consola } from "consola";

import { createBranch, listBranches } from "../api";
import { resolveBranch, setActiveBranch } from "../config";
import { resolveApiKey } from "../utils/auth";
import { resolveProject } from "../utils/project";

export const branchListCommand = defineCommand({
  meta: {
    name: "list",
    description: "List branches and activity counts",
  },
  args: {
    project: {
      type: "string",
      alias: "p",
      valueHint: "slug",
      description: "Project slug in CartoCode",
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
    const active = resolveBranch(project);
    const branches = await listBranches(key, project);
    if (branches.length === 0) {
      consola.info(
        `No branches yet for '${project}'. Create one with: npx -y @inqlab/code branch create <name> -p ${project}`,
      );
      return;
    }

    for (const b of branches) {
      const own = b.activityCount - b.initialActivity;
      console.log(
        `${b.name === active ? "*" : " "} ${b.name.padEnd(28)} ${String(b.activityCount).padStart(5)} entries (${own} own)`,
      );
    }
  },
});

export const branchCreateCommand = defineCommand({
  meta: {
    name: "create",
    description: "Create a branch from another branch",
  },
  args: {
    name: {
      type: "positional",
      valueHint: "name",
      description: "Branch name to create",
      required: true,
    },
    project: {
      type: "string",
      alias: "p",
      valueHint: "slug",
      description: "Project slug in CartoCode",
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
      description: "Override API key",
    },
  },
  async run({ args }) {
    const key = resolveApiKey(args["api-key"]);
    const project = resolveProject(args.project);
    const b = await createBranch(key, project, args.name, args.from);
    setActiveBranch(project, b.name);
    consola.success(
      `Created '${b.name}' from '${b.sourceBranch}' (${b.initialActivity} entries copied) and made it active.`,
    );
  },
});

export const branchSwitchCommand = defineCommand({
  meta: {
    name: "switch",
    description: "Set the branch MCP sessions write to",
  },
  args: {
    name: {
      type: "positional",
      valueHint: "name",
      description: "Target branch name",
      required: true,
    },
    project: {
      type: "string",
      alias: "p",
      valueHint: "slug",
      description: "Project slug in CartoCode",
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
    const exists = (await listBranches(key, project)).some(
      (b) => b.name === args.name,
    );
    setActiveBranch(project, args.name);
    consola.success(
      `Active branch for '${project}' is now '${args.name}'.`,
    );
    if (!exists) {
      consola.info(
        "It doesn't exist yet; it is forked from main on first use.",
      );
    }
  },
});

export const branchCommand = defineCommand({
  meta: {
    name: "branch",
    description: "Manage CartoCode branches",
  },
  subCommands: {
    list: branchListCommand,
    create: branchCreateCommand,
    switch: branchSwitchCommand,
  },
});
