#!/usr/bin/env node
import { defineCommand, runMain, showUsage } from "citty";

import { guideCommand } from "./commands/guide";
import { keyCommand } from "./commands/key";
import { loginCommand } from "./commands/login";
import {
  createCommand,
  geminiKeyCommand,
  languagesCommand,
  meCommand,
  projectsCommand,
  updateCommand,
} from "./commands/project";
import { setupCommand } from "./commands/setup";
import { CLI_VERSION } from "./constants";
import { checkCliVersion } from "./utils/version";

const main = defineCommand({
  meta: {
    name: "intelli",
    version: CLI_VERSION,
    description:
      "Intelli CLI. Humans: 'setup' and 'key'. Agents: see 'guide'.",
  },
  setup: checkCliVersion,
  subCommands: {
    setup: setupCommand,
    key: keyCommand,
    guide: guideCommand,
    login: loginCommand,
    me: meCommand,
    languages: languagesCommand,
    projects: projectsCommand,
    create: createCommand,
    update: updateCommand,
    "gemini-key": geminiKeyCommand,
  },
  // citty also calls this after a subcommand, so only act when none was given.
  async run({ rawArgs, cmd }) {
    if (rawArgs.every((arg) => arg.startsWith("-"))) await showUsage(cmd);
  },
});

runMain(main);
