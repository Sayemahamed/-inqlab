import http from "node:http";
import { defineCommand } from "citty";
import { consola } from "consola";

import { openBrowser, saveConfig } from "../config";
import { BASE_URL, CALLBACK_PORT } from "../constants";

const LOGIN_DONE_PAGE = `<!doctype html><meta charset="utf-8"><title>CartoCode CLI</title>
<body style="font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0">
<p>Signed in. You can close this tab and return to your terminal.</p></body>`;

/**
 * Browser sign-in: `/cli-auth` creates an API key and redirects to a local
 * callback with `?key=`, which is stored in the config file.
 */
export async function runLoginFlow(): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(
        req.url || "/",
        `http://localhost:${CALLBACK_PORT}`,
      );
      const key = url.pathname === "/callback" && url.searchParams.get("key");
      if (!key) {
        res.writeHead(404).end();
        return;
      }

      saveConfig({ apiKey: key });
      res.writeHead(200, { "content-type": "text/html" }).end(LOGIN_DONE_PAGE);
      consola.success("Signed in. API key saved to ~/.inqlab/code.json");
      server.close(() => resolve());
    });

    server.on("error", reject);
    server.listen(CALLBACK_PORT, () => {
      const callback = `http://localhost:${CALLBACK_PORT}/callback`;
      const authUrl = `${BASE_URL}/cli-auth?callback=${encodeURIComponent(callback)}`;
      consola.info(`Opening ${authUrl}`);
      openBrowser(authUrl);
    });
  });
}

export const loginCommand = defineCommand({
  meta: {
    name: "login",
    description: "Authenticate via browser and store API key",
  },
  async run() {
    await runLoginFlow();
  },
});
