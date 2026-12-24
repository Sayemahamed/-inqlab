import { defineCommand } from "citty";

import { NPX_COMMAND } from "../constants";
import { getSdkInstruction } from "../utils/api";

const GUIDE = `INTELLI CLI

For humans (interactive, needs a terminal):
  setup     Create a project step by step and get its API key
  key       Pick a project and get a new API key

For agents and scripts (never prompts; add --json for the full response; errors exit 1):
  login <apiKey>                        Sign in with an account API key
  me                                    Show the signed-in user
  languages                             List languages and their IDs
  projects                              List projects
  create --name <name>                  Create a project (uses 100 coins)
      [--language <id>] [--details <text>]
      [--sitemap <file.md>] [--anon-limit <n>]
  update <projectId> [--name <name>]    Change only the flags given; "" clears
      [same flags as create]
  gemini-key <projectId> [geminiKey]    Set the Gemini key (or $GEMINI_API_KEY)
  key <projectId> [--name <n>] [--env]  Print a new project API key; --env writes .env

Run each as: ${NPX_COMMAND} <command>
The account API key signs in to this CLI. The project API key is for your app.`;

export const guideCommand = defineCommand({
  meta: {
    name: "guide",
    description: "Command reference and SDK instructions for agents",
  },
  async run() {
    process.stdout.write(`${GUIDE}\n`);
    try {
      const { instruction } = await getSdkInstruction();
      process.stdout.write(`\nSDK INSTRUCTIONS\n\n${instruction}\n`);
    } catch {
      process.stderr.write("Could not load the SDK instructions.\n");
    }
  },
});
