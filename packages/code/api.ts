/**
 * HTTP client for the CartoCode server. Every type here mirrors a server
 * response schema (server/validation/cli.schema.ts, project.schema.ts,
 * mcp.schema.ts). Authenticated calls send `x-api-key`; project-scoped calls
 * also send `x-project`, and MCP calls `x-branch`.
 */
import { BASE_URL } from "./constants";

export type WorkspaceRole = "owner" | "admin" | "dev" | "visitor";

export interface Me {
  name: string;
  email: string;
  coin: number;
}

export interface Workspace {
  slug: string;
  name: string;
  role: WorkspaceRole;
  paidTill: string | null;
  createdAt: string;
}

export interface CreatedWorkspace {
  name: string;
  slug: string;
  paidTill: string | null;
  createdAt: string;
}

export interface Project {
  slug: string;
  name: string;
  /** Your local checkout; empty when unset. */
  path: string;
  workspaceSlug: string;
  workspaceName: string;
  createdAt: string;
}

export interface CreatedProject {
  name: string;
  slug: string;
  workspaceSlug: string;
  createdAt: string;
}

export interface Branch {
  name: string;
  /** Entries copied from the source branch when it was forked. */
  initialActivity: number;
  activityCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedBranch {
  name: string;
  sourceBranch: string;
  initialActivity: number;
  activityCount: number;
  createdAt: string;
}

export interface ProjectPath {
  project: string;
  path: string;
}

export interface CliVersion {
  latest: string;
  deprecated: string;
  minSupported: string;
  message: string | null;
}

/** One tool as published by `GET /mcp/tools` (types are aliases so they fit the MCP SDK's index signatures). */
export type CatalogTool = {
  name: string;
  description: string;
  /** JSON Schema of the arguments. */
  inputSchema: { type: "object"; [key: string]: unknown };
  annotations: { readOnlyHint: boolean };
};

export interface ToolCatalog {
  /** Workflow rules for the agent; sent as MCP server instructions. */
  instructions: string;
  tools: CatalogTool[];
}

/** MCP `CallToolResult`, returned verbatim to the agent. */
export type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: true;
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  apiKey?: string;
  project?: string;
  branch?: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value) url.searchParams.set(key, value);
  }

  const headers: Record<string, string> = { accept: "application/json" };
  if (options.apiKey) headers["x-api-key"] = options.apiKey;
  if (options.project) headers["x-project"] = options.project;
  if (options.branch) headers["x-branch"] = options.branch;
  if (options.body !== undefined) headers["content-type"] = "application/json";

  const res = await fetch(url, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  return (await res.json()) as T;
}

/** h3 errors arrive as `{ statusMessage, message }`; fall back to the status line. */
async function errorMessage(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const body = JSON.parse(text) as {
      message?: string;
      statusMessage?: string;
    };
    return body.message || body.statusMessage || `HTTP ${res.status}`;
  } catch {
    return text && !text.trimStart().startsWith("<")
      ? text
      : `HTTP ${res.status} ${res.statusText}`;
  }
}

// ── Public ────────────────────────────────────────────────────

export const getCliVersion = () => request<CliVersion>("/cli/version");

export const getToolCatalog = () => request<ToolCatalog>("/mcp/tools");

// ── Account, workspaces, projects ─────────────────────────────

export const getMe = (apiKey: string) => request<Me>("/cli/me", { apiKey });

export const listWorkspaces = (apiKey: string) =>
  request<Workspace[]>("/cli/workspaces", { apiKey });

export const createWorkspace = (apiKey: string, name: string) =>
  request<CreatedWorkspace>("/cli/workspaces", {
    method: "POST",
    apiKey,
    body: { name },
  });

export const listProjects = (apiKey: string, workspace?: string) =>
  request<Project[]>("/cli/projects", { apiKey, query: { workspace } });

export const createProject = (
  apiKey: string,
  workspace: string,
  name: string,
) =>
  request<CreatedProject>("/cli/projects", {
    method: "POST",
    apiKey,
    body: { workspace, name },
  });

// ── Project-scoped (x-project) ────────────────────────────────

export const setProjectPath = (apiKey: string, project: string, path: string) =>
  request<ProjectPath>("/cli/path", {
    method: "POST",
    apiKey,
    project,
    body: { path },
  });

export const listBranches = (apiKey: string, project: string) =>
  request<Branch[]>("/cli/branches", { apiKey, project });

export const createBranch = (
  apiKey: string,
  project: string,
  name: string,
  from?: string,
) =>
  request<CreatedBranch>("/cli/branches", {
    method: "POST",
    apiKey,
    project,
    body: { name, from },
  });

// ── MCP ───────────────────────────────────────────────────────

/** Runs one tool. Tool-level failures come back as `isError` results, not throws. */
export const callTool = (
  apiKey: string,
  project: string,
  branch: string,
  tool: string,
  args: Record<string, unknown>,
) =>
  request<ToolResult>("/mcp/rpc", {
    method: "POST",
    apiKey,
    project,
    branch,
    body: { tool, arguments: args },
  });
