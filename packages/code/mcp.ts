/**
 * Local stdio MCP server. It holds no tool definitions of its own: the tool
 * list and the agent instructions come from `GET /mcp/tools`, and every call
 * is forwarded to `POST /mcp/rpc`. Tools added or changed on the server reach
 * agents without a CLI release.
 */
import { Server } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";

import {
  callTool,
  getToolCatalog,
  setProjectPath,
  type ToolResult,
} from "./api";
import { resolveBranch } from "./config";
import { CLI_VERSION, MCP_SERVER_NAME } from "./constants";

const errorResult = (text: string): ToolResult => ({
  content: [{ type: "text", text }],
  isError: true,
});

const message = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

export async function startMcpServer(options: {
  apiKey: string;
  projectSlug: string;
  /** Fixed branch from --branch; otherwise resolved on every call. */
  branchOverride?: string;
}): Promise<void> {
  // stdout carries the MCP protocol: route every log line to stderr.
  console.log = console.error;
  console.info = console.error;

  const { apiKey, projectSlug } = options;
  const catalog = await getToolCatalog();
  const toolNames = new Set(catalog.tools.map((tool) => tool.name));

  const server = new Server(
    { name: MCP_SERVER_NAME, version: CLI_VERSION },
    { capabilities: { tools: {} }, instructions: catalog.instructions },
  );

  server.setRequestHandler("tools/list", async () => ({
    tools: catalog.tools,
  }));

  server.setRequestHandler("tools/call", async (request) => {
    const { name, arguments: args = {} } = request.params;
    if (!toolNames.has(name)) {
      return errorResult(`Unknown tool '${name}'.`);
    }
    // Resolved per call, so `branch switch` takes effect without restarting the agent.
    const branch = resolveBranch(projectSlug, options.branchOverride);
    try {
      return await callTool(apiKey, projectSlug, branch, name, args);
    } catch (err) {
      return errorResult(`CartoCode request failed: ${message(err)}`);
    }
  });

  // Remember where this project is checked out, for editor deep links.
  setProjectPath(apiKey, projectSlug, process.cwd()).catch((err) =>
    console.error(`Could not record project path: ${message(err)}`),
  );

  await server.connect(new StdioServerTransport());
}
