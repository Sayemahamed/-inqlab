import http from "node:http";
import { defineCommand } from "citty";
import { consola } from "consola";

import { CALLBACK_PORT, NPX_COMMAND } from "../constants";
import { jsonArg, runAgent } from "../utils/agent";
import { getMe } from "../utils/api";
import { openBrowser } from "../utils/browser";
import { loadConfig, saveConfig } from "../utils/config";

const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;

const LOGIN_DONE_PAGE = `<!doctype html><meta charset="utf-8"><title>Intelli CLI</title>
<body style="font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0">
<p>Signed in. You can close this tab and return to your terminal.</p></body>`;

/** Waits for `/cli-auth` to redirect back with an API key. */
function receiveKey(): Promise<string> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url || "/", `http://localhost:${CALLBACK_PORT}`);
      const key =
        url.pathname === "/callback" &&
        (url.searchParams.get("key") || url.searchParams.get("token"));
      if (!key) {
        res.writeHead(404).end();
        return;
      }

      res
        .writeHead(200, { "content-type": "text/html", connection: "close" })
        .end(LOGIN_DONE_PAGE);
      clearTimeout(timer);
      server.close();
      resolve(key);
    });

    const timer = setTimeout(() => {
      server.close();
      reject(new Error("Sign-in timed out."));
    }, LOGIN_TIMEOUT_MS);

    server.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    server.listen(CALLBACK_PORT, "localhost", () => {
      const callback = `http://localhost:${CALLBACK_PORT}/callback`;
      const authUrl = new URL("/cli-auth", loadConfig().endpoint);
      authUrl.searchParams.set("callback", callback);
      consola.info(`Sign-in URL: ${authUrl}`);
      openBrowser(authUrl.toString());
    });
  });
}

export async function runBrowserLogin(): Promise<string> {
  const apiKey = await receiveKey();
  const { user } = await getMe(apiKey);
  saveConfig({ apiKey });
  consola.success(`Signed in as ${user.email}`);
  return apiKey;
}

export const loginCommand = defineCommand({
  meta: {
    name: "login",
    description: "Sign in with an API key, or through the browser",
  },
  args: {
    apiKey: {
      type: "positional",
      description: "Account API key (omit to use the browser)",
      required: false,
    },
    endpoint: {
      type: "string",
      valueHint: "url",
      description: "Use a different Intelli server from now on",
    },
    ...jsonArg,
  },
  async run({ args }) {
    if (args.endpoint) saveConfig({ endpoint: args.endpoint });
    const { apiKey } = args;

    if (apiKey) {
      await runAgent(
        args.json,
        async () => {
          const res = await getMe(apiKey);
          saveConfig({ apiKey });
          return res;
        },
        ({ user }) => `Signed in as ${user.email}`,
      );
      return;
    }

    if (!process.stdout.isTTY) {
      consola.error(`Browser sign-in needs a terminal. Run: ${NPX_COMMAND} login <apiKey>`);
      process.exit(1);
    }

    try {
      await runBrowserLogin();
    } catch (err: unknown) {
      consola.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    }
  },
});
