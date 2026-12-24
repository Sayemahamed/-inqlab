/**
 * HTTP client for the `/cli` API. The account API key goes in the query string
 * for GET requests and in the JSON body for POST and PUT.
 */
import type {
  CliLanguage,
  CliProject,
  CliUser,
  CliVersionPayload,
  CreateProjectPayload,
  UpdateProjectPayload,
} from "../types";
import { loadConfig } from "./config";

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
  method?: "GET" | "POST" | "PUT";
  apiKey?: string;
  body?: object;
  timeoutMs?: number;
}

/** Validation errors arrive as a JSON list of issues; make them one line. */
function readable(message: string): string {
  try {
    const issues = JSON.parse(message) as {
      path: string[];
      message: string;
    }[];
    return issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
  } catch {
    return message;
  }
}

async function request<T>(
  path: string,
  { method = "GET", apiKey, body, timeoutMs = 30_000 }: RequestOptions = {},
): Promise<T> {
  const url = new URL(path, loadConfig().endpoint);
  if (method === "GET" && apiKey) url.searchParams.set("apiKey", apiKey);

  const res = await fetch(url, {
    method,
    headers: {
      accept: "application/json",
      ...(method !== "GET" && { "content-type": "application/json" }),
    },
    body: method === "GET" ? undefined : JSON.stringify({ ...body, apiKey }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    let message = `HTTP ${res.status} ${res.statusText}`;
    try {
      const error = (await res.json()) as {
        message?: string;
        statusMessage?: string;
      };
      message = readable(error.message || error.statusMessage || message);
    } catch {}
    throw new ApiError(res.status, message);
  }

  return (await res.json()) as T;
}

type Ok<T> = { success: true } & T;

export const getCliVersion = () =>
  request<CliVersionPayload>("/cli/version", { timeoutMs: 3_000 });

export const getSdkInstruction = () =>
  request<Ok<{ instruction: string }>>("/cli/sdk-instruction", {
    timeoutMs: 5_000,
  });

export const getMe = (apiKey: string) =>
  request<Ok<{ user: CliUser }>>("/cli/me", { apiKey });

/** Public, but the key is sent when known: older servers require it. */
export const listLanguages = (apiKey?: string) =>
  request<Ok<{ languages: CliLanguage[] }>>("/cli/languages", { apiKey });

export const listProjects = (apiKey: string) =>
  request<Ok<{ projects: CliProject[] }>>("/cli/projects", { apiKey });

export const createProject = (apiKey: string, body: CreateProjectPayload) =>
  request<Ok<{ project: CliProject }>>("/cli/projects", {
    method: "POST",
    apiKey,
    body,
  });

export const updateProject = (apiKey: string, body: UpdateProjectPayload) =>
  request<Ok<{ project: CliProject }>>("/cli/projects", {
    method: "PUT",
    apiKey,
    body,
  });

export const createProjectKey = (
  apiKey: string,
  projectId: string,
  name?: string,
) =>
  request<Ok<{ key: string }>>("/cli/api-key", {
    method: "POST",
    apiKey,
    body: { projectId, name },
  });

export const setGeminiKey = (
  apiKey: string,
  projectId: string,
  geminiApiKey: string,
) =>
  request<Ok<{ project: CliProject }>>("/cli/gemini-api-key", {
    method: "POST",
    apiKey,
    body: { projectId, geminiApiKey },
  });
