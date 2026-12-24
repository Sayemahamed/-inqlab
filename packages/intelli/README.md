<div align="center">

# @inqlab/intelli

**Intelli Autonomous In-Browser Voice Agent Control Plane & CLI**

[![npm version](https://img.shields.io/npm/v/@inqlab/intelli.svg?style=flat-square)](https://www.npmjs.com/package/@inqlab/intelli)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](https://opensource.org/licenses/MIT)
[![Node: >=18](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg?style=flat-square)](https://nodejs.org/)
[![Bun: Ready](https://img.shields.io/badge/bun-ready-black.svg?style=flat-square)](https://bun.sh/)
[![Platform](https://img.shields.io/badge/platform-intelli.inqlab.dev-purple.svg?style=flat-square)](https://intelli.inqlab.dev)
[![Author](https://img.shields.io/badge/author-Sayem%20Ahamed-black.svg?style=flat-square)](https://github.com/Sayemahamed)

</div>

---

## ⚡ Overview

`@inqlab/intelli` is the official command-line interface for **[Intelli](https://intelli.inqlab.dev)**, the full-stack control plane and real-time backend engine for autonomous in-browser voice agents.

It streamlines agent creation, model configuration, API key provisioning, and local environment setup directly from your terminal.

## 🚀 Quick Start

Two interactive commands, for people:

```bash
# Sign in (browser), answer a few questions, get your project's API key
bunx @inqlab/intelli setup

# Pick an existing project and get a new API key
bunx @inqlab/intelli key
```

---

## 🤖 Commands for Agents and Scripts

These never prompt. They print a short result; add `--json` for the full API response. Errors go to stderr with exit code 1.

| Command | Description |
| :--- | :--- |
| `login <apiKey>` | Sign in with an account API key (`--endpoint <url>` to change server) |
| `me` | Show the signed-in user |
| `languages` | List languages and their IDs |
| `projects` | List projects |
| `create --name <name>` | Create a project (uses 100 coins). Optional: `--language`, `--details`, `--sitemap <file.md>`, `--anon-limit` |
| `update <projectId>` | Change only the flags given (`--name` and those of `create`); `""` clears a field |
| `gemini-key <projectId> [key]` | Set the project's Gemini API key (default `$GEMINI_API_KEY`) |
| `key <projectId>` | Create a project API key (`--name <label>`, `--env` to write `.env`) |
| `guide` | Command reference and SDK instructions |

```bash
bunx @inqlab/intelli login "$INTELLI_ACCOUNT_KEY"
bunx @inqlab/intelli create --name "Customer Support Agent" --sitemap ./sitemap.md
bunx @inqlab/intelli key <projectId> --env
```

---

## 📦 In-Browser Client SDK Integration

Once your project and API key are generated, embed the Intelli Voice Agent in any client web application:

```html
<script type="module">
  import { IntelliAgent } from "https://intelli.inqlab.dev/sdk/index.js";

  const agent = new IntelliAgent({
    projectId: "your-project-id",
    apiKey: "your-api-key",
  });

  await agent.connect();
</script>
```

---

## ⚙️ Configuration

The account API key is stored in `~/.inqlab/intelli.json`. Set `INTELLI_ENDPOINT` to use another server for one run.

`setup` and `key` can write the project's credentials to `.env` as `INTELLI_PROJECT_ID` and `INTELLI_API_KEY`. Keep that file out of git.

---

## 📄 License

[MIT](https://github.com/Sayemahamed/-inqlab/blob/main/LICENSE) © [Sayem Ahamed](https://github.com/Sayemahamed)
