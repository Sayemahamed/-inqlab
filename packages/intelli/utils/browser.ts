import { exec } from "node:child_process";

/**
 * Opens a URL in the default browser. Failure is ignored: callers print the URL.
 */
export function openBrowser(url: string): void {
  const cmd =
    process.platform === "darwin"
      ? "open"
      : process.platform === "win32"
        ? 'start ""' // the first quoted argument of `start` is a window title
        : "xdg-open";

  exec(`${cmd} "${url}"`, () => {});
}
