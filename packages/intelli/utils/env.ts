import { existsSync, readFileSync, writeFileSync } from "node:fs";

/** Writes the project credentials to ./.env, replacing any previous ones. */
export function writeEnvFile(projectId: string, apiKey: string): void {
  const current = existsSync(".env") ? readFileSync(".env", "utf-8") : "";
  const kept = current
    .split("\n")
    .filter((line) => !/^\s*INTELLI_(PROJECT_ID|API_KEY)\s*=/.test(line))
    .join("\n")
    .trimEnd();

  writeFileSync(
    ".env",
    `${kept ? `${kept}\n` : ""}INTELLI_PROJECT_ID=${projectId}\nINTELLI_API_KEY=${apiKey}\n`,
  );
}
