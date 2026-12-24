import { readFileSync } from "node:fs";
import { defineCommand } from "citty";
import { consola } from "consola";

import { NPX_COMMAND, SITEMAP_MAX_LENGTH } from "../constants";
import {
  createProject,
  createProjectKey,
  listLanguages,
  setGeminiKey,
} from "../utils/api";
import { writeEnvFile } from "../utils/env";
import {
  ask,
  askSecret,
  askUntil,
  choose,
  confirm,
  ensureSignedIn,
  runInteractive,
} from "../utils/prompts";

const message = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

async function pickLanguage(apiKey: string): Promise<string | null> {
  try {
    const { languages } = await listLanguages(apiKey);
    const picked = await choose(
      "Primary language",
      [{ id: "", name: "None" }, ...languages],
      (l) => ({ label: l.name }),
    );
    return picked.id || null;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "ConsolaPromptCancelledError") {
      throw err;
    }
    consola.warn(`Could not load languages, skipping: ${message(err)}`);
    return null;
  }
}

function readSiteMap(file: string): string | null {
  if (!file) return null;
  const content = readFileSync(file, "utf-8").trim();
  if (content.length > SITEMAP_MAX_LENGTH) {
    throw new Error(
      `The site map is ${content.length} characters; the limit is ${SITEMAP_MAX_LENGTH}.`,
    );
  }
  return content || null;
}

function parseLimit(answer: string): number {
  const limit = Number(answer || "0");
  if (!Number.isInteger(limit) || limit < 0) {
    throw new Error("Enter a whole number, 0 or greater.");
  }
  return limit;
}

export const setupCommand = defineCommand({
  meta: {
    name: "setup",
    description: "Interactive: create a project step by step and get its API key",
  },
  async run() {
    await runInteractive("setup", async () => {
      consola.box("Intelli project setup");
      const apiKey = await ensureSignedIn();

      const name = await askUntil("Project name", (answer) => {
        if (!answer) throw new Error("A name is required.");
        return answer;
      });
      const projectDetails =
        (await ask("Project details (enter to skip)")) || null;
      const languageId = await pickLanguage(apiKey);
      const siteMap = await askUntil(
        "Path to a Markdown site map (enter to skip)",
        readSiteMap,
      );
      const anonymousTokenLimit = await askUntil(
        "Anonymous token limit",
        parseLimit,
        "0",
      );
      const geminiApiKey = await askSecret(
        "Gemini API key (hidden, enter to skip)",
      );

      if (!(await confirm(`Create '${name}'? This uses 100 coins.`))) {
        consola.info("Nothing was created.");
        return;
      }

      const { project } = await createProject(apiKey, {
        name,
        projectDetails,
        languageId,
        siteMap,
        anonymousTokenLimit,
      });
      consola.success(`Created project '${project.name}' (${project.id})`);

      // The project now exists, so a failure below must say how to resume
      // rather than lead the user into creating (and paying for) another one.
      if (geminiApiKey) {
        try {
          await setGeminiKey(apiKey, project.id, geminiApiKey);
          consola.success("Saved your Gemini API key");
        } catch (err: unknown) {
          consola.warn(`Could not save the Gemini API key: ${message(err)}`);
          consola.info(
            `Set it later with: ${NPX_COMMAND} gemini-key ${project.id} <geminiApiKey>`,
          );
        }
      }

      let key: string;
      try {
        ({ key } = await createProjectKey(apiKey, project.id));
      } catch (err: unknown) {
        throw new Error(
          `The project was created, but its API key was not: ${message(err)}\nRun '${NPX_COMMAND} key' to get one.`,
        );
      }

      consola.box(`Project ID: ${project.id}\nAPI key:    ${key}`);
      if (await confirm("Write these to ./.env?")) {
        writeEnvFile(project.id, key);
        consola.success("Saved to .env (keep it out of git)");
      }
    });
  },
});
