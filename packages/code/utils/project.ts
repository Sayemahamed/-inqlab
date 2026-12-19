import { consola } from "consola";

export function resolveProject(projectSlug?: string): string {
  const project = projectSlug || process.env.CARTOCODE_PROJECT;
  if (!project) {
    consola.error("Missing project slug.");
    consola.info(
      "Specify the project using --project <slug> (or -p <slug>) or set CARTOCODE_PROJECT.",
    );
    process.exit(1);
  }
  return project;
}
