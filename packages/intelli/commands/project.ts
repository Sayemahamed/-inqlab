/** Non-interactive commands for agents and scripts, one per `/cli` endpoint. */
import { readFileSync } from "node:fs";
import { defineCommand } from "citty";

import type { CliProject, CreateProjectPayload } from "../types";
import { jsonArg, requireApiKey, runAgent, table } from "../utils/agent";
import {
  createProject,
  getMe,
  listLanguages,
  listProjects,
  setGeminiKey,
  updateProject,
} from "../utils/api";
import { loadConfig } from "../utils/config";

const projectArgs = {
  language: {
    type: "string",
    valueHint: "id",
    description: "Language ID (see 'languages')",
  },
  details: {
    type: "string",
    valueHint: "text",
    description: "Project details",
  },
  sitemap: {
    type: "string",
    valueHint: "file.md",
    description: "Markdown site map file (max 20,000 characters)",
  },
  "anon-limit": {
    type: "string",
    valueHint: "n",
    description: "Anonymous token limit",
  },
} as const;

interface ProjectFlags {
  language?: string;
  details?: string;
  sitemap?: string;
  "anon-limit"?: string;
}

/** Omitted flags are left out; an empty value clears the field. */
function projectFields(args: ProjectFlags): Partial<CreateProjectPayload> {
  const fields: Partial<CreateProjectPayload> = {};
  if (args.language !== undefined) fields.languageId = args.language || null;
  if (args.details !== undefined) {
    fields.projectDetails = args.details || null;
  }
  if (args.sitemap !== undefined) {
    fields.siteMap = args.sitemap
      ? readFileSync(args.sitemap, "utf-8")
      : null;
  }
  if (args["anon-limit"] !== undefined) {
    const limit = Number(args["anon-limit"]);
    if (!args["anon-limit"] || !Number.isInteger(limit) || limit < 0) {
      throw new Error("--anon-limit must be a whole number, 0 or greater.");
    }
    fields.anonymousTokenLimit = limit;
  }
  return fields;
}

const summary = (verb: string, project: CliProject) =>
  `${verb} '${project.name}'\nProject ID: ${project.id}`;

export const meCommand = defineCommand({
  meta: { name: "me", description: "Show the signed-in user" },
  args: jsonArg,
  run: ({ args }) =>
    runAgent(
      args.json,
      async () => getMe(requireApiKey()),
      ({ user }) => `${user.name} <${user.email}>`,
    ),
});

export const languagesCommand = defineCommand({
  meta: { name: "languages", description: "List languages and their IDs" },
  args: jsonArg,
  run: ({ args }) =>
    runAgent(
      args.json,
      () => listLanguages(loadConfig().apiKey),
      ({ languages }) =>
        table(
          ["NAME", "ID"],
          languages.map((l) => [l.name, l.id]),
        ),
    ),
});

export const projectsCommand = defineCommand({
  meta: { name: "projects", description: "List your projects" },
  args: jsonArg,
  run: ({ args }) =>
    runAgent(
      args.json,
      async () => listProjects(requireApiKey()),
      ({ projects }) =>
        projects.length === 0
          ? "No projects yet."
          : table(
              ["NAME", "ID", "UPDATED"],
              projects.map((p) => [p.name, p.id, p.updatedAt.slice(0, 10)]),
            ),
    ),
});

export const createCommand = defineCommand({
  meta: { name: "create", description: "Create a project (uses 100 coins)" },
  args: {
    name: {
      type: "string",
      valueHint: "name",
      description: "Project name",
      required: true,
    },
    ...projectArgs,
    ...jsonArg,
  },
  run: ({ args }) =>
    runAgent(
      args.json,
      async () =>
        createProject(requireApiKey(), {
          name: args.name,
          ...projectFields(args),
        }),
      ({ project }) => summary("Created", project),
    ),
});

export const updateCommand = defineCommand({
  meta: {
    name: "update",
    description: 'Update a project; only the flags given change ("" clears)',
  },
  args: {
    projectId: {
      type: "positional",
      description: "Project ID",
      required: true,
    },
    name: { type: "string", valueHint: "name", description: "New name" },
    ...projectArgs,
    ...jsonArg,
  },
  run: ({ args }) =>
    runAgent(
      args.json,
      async () =>
        updateProject(requireApiKey(), {
          id: args.projectId,
          ...(args.name !== undefined && { name: args.name }),
          ...projectFields(args),
        }),
      ({ project }) => summary("Updated", project),
    ),
});

export const geminiKeyCommand = defineCommand({
  meta: {
    name: "gemini-key",
    description: "Set a project's Gemini API key",
  },
  args: {
    projectId: {
      type: "positional",
      description: "Project ID",
      required: true,
    },
    geminiApiKey: {
      type: "positional",
      description: "Gemini API key (default: $GEMINI_API_KEY)",
      required: false,
    },
    ...jsonArg,
  },
  run: ({ args }) =>
    runAgent(
      args.json,
      async () => {
        const geminiApiKey = args.geminiApiKey || process.env.GEMINI_API_KEY;
        if (!geminiApiKey) {
          throw new Error("Pass the Gemini API key or set GEMINI_API_KEY.");
        }
        return setGeminiKey(requireApiKey(), args.projectId, geminiApiKey);
      },
      ({ project }) => summary("Saved the Gemini API key for", project),
    ),
});
