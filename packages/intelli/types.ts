/** Mirrors the request and response schemas of the `/cli` API. */

export interface CliUser {
  id: string;
  email: string;
  name: string;
}

export interface CliLanguage {
  id: string;
  name: string;
}

export interface CliProject {
  id: string;
  name: string;
  languageId: string | null;
  projectDetails: string | null;
  siteMap: string | null;
  anonymousTokenLimit: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectPayload {
  name: string;
  languageId?: string | null;
  projectDetails?: string | null;
  siteMap?: string | null;
  anonymousTokenLimit?: number;
}

export type UpdateProjectPayload = Partial<CreateProjectPayload> & {
  id: string;
};

export interface CliVersionPayload {
  latest: string;
  deprecated: string;
  minSupported: string;
  message: string | null;
}

export interface CliConfig {
  endpoint: string;
  /** Account API key. */
  apiKey?: string;
  versionCache?: {
    lastChecked: number;
    payload: CliVersionPayload;
  };
}
