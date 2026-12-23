import { defineCommand } from "citty";
import { consola } from "consola";

import { getMe } from "../api";
import { BASE_URL } from "../constants";
import { resolveApiKey } from "../utils/auth";

export const whoamiCommand = defineCommand({
  meta: {
    name: "whoami",
    description: "Show the signed-in account",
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
    const me = await getMe(resolveApiKey(args["api-key"]));
    consola.success(`Signed in as ${me.name} <${me.email}> · ${me.coin} coins`);
    console.log(`  Server: ${BASE_URL}`);
  },
});
