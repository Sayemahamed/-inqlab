import { defineCommand } from "citty";
import { consola } from "consola";

import { NPX_COMMAND } from "../constants";
import { createProjectKey, listProjects } from "../utils/api";
import { jsonArg, requireApiKey, runAgent } from "../utils/agent";
import { writeEnvFile } from "../utils/env";
import {
  choose,
  confirm,
  ensureSignedIn,
  runInteractive,
} from "../utils/prompts";

export const keyCommand = defineCommand({
  meta: {
    name: "key",
    description:
      "Get a new project API key: pick from a list, or pass a project ID",
  },
  args: {
    projectId: {
      type: "positional",
      description: "Project ID; prints the key without prompting",
      required: false,
    },
    name: {
      type: "string",
      valueHint: "name",
      description: "Key label",
    },
    env: {
      type: "boolean",
      description: "With a project ID: write the key to ./.env",
    },
    ...jsonArg,
  },
  async run({ args }) {
    const { projectId } = args;

    if (projectId) {
      await runAgent(
        args.json,
        async () => {
          const { key } = await createProjectKey(
            requireApiKey(),
            projectId,
            args.name,
          );
          if (args.env) writeEnvFile(projectId, key);
          return { success: true, projectId, key };
        },
        // Only the key, so that KEY=$(intelli key <id>) works.
        ({ key }) => (args.env ? "Saved to .env" : key),
      );
      return;
    }

    await runInteractive("key", async () => {
      const apiKey = await ensureSignedIn();
      const { projects } = await listProjects(apiKey);
      if (projects.length === 0) {
        consola.info(`No projects yet. Create one with: ${NPX_COMMAND} setup`);
        return;
      }

      const project = await choose("Select a project", projects, (p) => ({
        label: p.name,
        hint: p.id,
      }));
      const { key } = await createProjectKey(apiKey, project.id, args.name);

      consola.box(`Project ID: ${project.id}\nAPI key:    ${key}`);
      if (await confirm("Write these to ./.env?")) {
        writeEnvFile(project.id, key);
        consola.success("Saved to .env (keep it out of git)");
      }
    });
  },
});
