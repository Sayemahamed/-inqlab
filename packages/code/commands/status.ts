import { defineCommand } from "citty";
import { consola } from "consola";

import { getMe, getToolCatalog, listBranches } from "../api";
import { checkCliVersion, resolveBranch } from "../config";
import { BASE_URL } from "../constants";
import { resolveApiKey } from "../utils/auth";
import { resolveProject } from "../utils/project";

export const statusCommand = defineCommand({
  meta: {
    name: "status",
    description: "Check key, access and tools",
  },
  args: {
    project: {
      type: "string",
      alias: "p",
      valueHint: "slug",
      description: "Project slug in CartoCode",
    },
    branch: {
      type: "string",
      alias: "b",
      valueHint: "name",
      description: "Branch override",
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
    await checkCliVersion({ force: true, isMcp: false });
    const branchName = resolveBranch(project, args.branch);

    const [me, branches, catalog] = await Promise.all([
      getMe(key),
      listBranches(key, project),
      getToolCatalog(),
    ]);
    const branch = branches.find((b) => b.name === branchName);

    consola.success(
      `Signed in as ${me.name} <${me.email}> · ${me.coin} coins`,
    );
    console.log(`  Server:   ${BASE_URL}`);
    console.log(`  Project:  ${project}`);
    console.log(
      `  Branch:   ${branchName}${branch ? ` (${branch.activityCount} entries)` : " (created from main on first write)"}`,
    );
    console.log(`  Tools:    ${catalog.tools.map((t) => t.name).join(", ")}`);
  },
});
