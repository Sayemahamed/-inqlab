import { defineCommand } from "citty";
import { consola } from "consola";

import { listProjects } from "../api";
import { openBrowser } from "../config";
import { BASE_URL, NPX_COMMAND } from "../constants";
import { choose, ensureApiKey, runInteractive } from "../utils/prompts";

export const viewCommand = defineCommand({
  meta: {
    name: "view",
    description:
      "Interactive: pick a project and open its graph in the browser",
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
    await runInteractive("view", async () => {
      const key = await ensureApiKey(args["api-key"]);
      consola.start("Loading your projects...");
      const projects = await listProjects(key);
      if (projects.length === 0) {
        consola.info(`No projects yet. Create one with: ${NPX_COMMAND} setup`);
        return;
      }

      const project = await choose("Select a project", projects, (p) => ({
        label: p.name,
        hint: `${p.slug} · ${p.workspaceName}`,
      }));
      if (!project) return;

      const url = `${BASE_URL}/projects/${encodeURIComponent(project.slug)}/visualize`;
      // Printed as well as opened: over SSH there may be no browser to open.
      consola.success(`Opening ${url}`);
      openBrowser(url);
    });
  },
});
