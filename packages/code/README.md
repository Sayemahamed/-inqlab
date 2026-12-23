<div align="center">

# @inqlab/code

**CartoCode Architecture Graph Engine & Model Context Protocol (MCP) CLI**

[![npm version](https://img.shields.io/npm/v/@inqlab/code.svg?style=flat-square)](https://www.npmjs.com/package/@inqlab/code)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](https://opensource.org/licenses/MIT)
[![Node: >=18](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg?style=flat-square)](https://nodejs.org/)
[![Bun: Ready](https://img.shields.io/badge/bun-ready-black.svg?style=flat-square)](https://bun.sh/)
[![Platform](https://img.shields.io/badge/platform-cartocode.inqlab.dev-purple.svg?style=flat-square)](https://cartocode.inqlab.dev)

</div>

---

## ⚡ Overview

`@inqlab/code` is the official command-line interface and Model Context Protocol (MCP) gateway for **[CartoCode](https://cartocode.inqlab.dev)**.

It connects AI development assistants (**Claude Code**, **Cursor**, **VS Code**, **Codex CLI**, **Zed** and [more](#-client-config-files)) directly to your live software architecture graph over stdio JSON-RPC.

The MCP tool list is discovered dynamically from the server, so new or changed tools reach agents without a CLI release.

### Why CartoCode?

* 🧠 **Architectural Grounding**: Eliminates hallucinated dependencies by feeding real structural dependency subgraphs into your AI context.
* 🔄 **Dynamic Branch Tracking**: Switch active working branches on the fly from any terminal—your editor's running MCP gateway routes calls to the new branch instantly with zero editor reloads.
* 📝 **Architectural Journaling**: Automatically record architectural changes (nodes, relations, contracts) in lockstep with your Git commits.
* 🔐 **Seamless Browser Authentication**: One-command browser login storing credentials securely in your user home configuration.

---

## 🚀 Quick Start

No permanent global installation required—run directly with `npx` (or `bunx`).

### For humans: interactive menus

```bash
npx -y @inqlab/code@latest setup   # connect a project to your IDE or agent
npx -y @inqlab/code@latest view    # open a project's graph in the browser
```

`setup` signs you in if needed, then asks three things, each an arrow-key list:

1. **Workspace**, or **+ Create a new workspace**
2. **Project** in that workspace, or **+ Create a new project**
3. **IDE or agent CLI**, and it writes that client's config file

To connect the same project to another client, run `setup` again and pick the existing project.

`view` lists your projects and opens the one you pick at `https://cartocode.inqlab.dev/projects/<slug>/visualize`.

### For AI agents: a guide they can read

Agents can't drive interactive menus, and without help they start reading this package's source from npm. Point them at:

```bash
npx -y @inqlab/code@latest guide
```

It prints what CartoCode is and the complete non-interactive setup, step by step, as plain Markdown. `setup` and `view` refuse to run without a terminal and point back to `guide`.

### Step by step, without menus

```bash
# 1. Authenticate via browser callback, then check the account
npx -y @inqlab/code@latest login
npx -y @inqlab/code@latest whoami

# 2. View workspaces and projects
npx -y @inqlab/code@latest workspace list
npx -y @inqlab/code@latest project list

# 3. Create a project (also writes ./mcp.json)
npx -y @inqlab/code@latest project create "My App" -w <workspace-slug>

# 4. Set your active branch
npx -y @inqlab/code@latest branch switch feat/my-branch -p <project-slug>

# 5. Start the MCP stdio gateway (your editor does this for you)
npx -y @inqlab/code@latest --mcp -p <project-slug>
```

---

## 📄 Client config files

`setup` writes the file your client reads, relative to the folder you run it in:

| Client | File |
| :--- | :--- |
| Claude Code | `.mcp.json` |
| VS Code (GitHub Copilot) | `.mcp.json` |
| GitHub Copilot CLI | `.mcp.json` |
| Cursor | `.cursor/mcp.json` |
| Codex CLI | `.codex/config.toml` |
| Gemini CLI | `.gemini/settings.json` |
| Antigravity (IDE and CLI) | `.agents/mcp_config.json` |
| OpenCode | `opencode.json` |
| Zed | `.zed/settings.json` |
| Devin Desktop (Windsurf) | `.devin/mcp_config.json` |
| Claude Desktop | `claude_desktop_config.json` (one per user, shared by every folder) |
| Other | `mcp.json` (copy the entry to your client yourself) |

The entry looks like this in most of them; key names differ for Codex, OpenCode and Zed, and `guide` prints every variant:

```json
{
  "mcpServers": {
    "cartocode": {
      "command": "npx",
      "args": ["-y", "@inqlab/code@latest", "--mcp", "-p", "<project-slug>"]
    }
  }
}
```

- An existing file is **edited, never replaced**: other servers, settings and comments stay, and only the `cartocode` entry is set. A file that can't be edited safely is left untouched and the entry is printed instead.
- It holds no secrets. The API key stays in `~/.inqlab/code.json`, so project files are safe to commit.
- You don't need `--branch` in it. `branch switch` in any terminal redirects the running MCP session.

---

## 🛠️ CLI Command Reference

| Command | Description |
| :--- | :--- |
| `npx -y @inqlab/code@latest setup` | Interactive: pick a workspace, project and IDE/agent, and write its MCP config |
| `npx -y @inqlab/code@latest view` | Interactive: pick a project and open its graph in the browser |
| `npx -y @inqlab/code login` | Authenticate in browser via local loopback port |
| `npx -y @inqlab/code whoami` | Show the signed-in account |
| `npx -y @inqlab/code@latest guide` | Print what CartoCode is and the step-by-step setup, for AI agents |
| `npx -y @inqlab/code workspace list` | List accessible workspaces for current user |
| `npx -y @inqlab/code workspace create <name>` | Create a new workspace |
| `npx -y @inqlab/code project list [-w <slug>]` | List projects (all or filtered by workspace) |
| `npx -y @inqlab/code project create <name> -w <slug>` | Create a new project within a workspace and write `mcp.json` to the current directory |
| `npx -y @inqlab/code path [dir] -p <slug>` | Link a local checkout for editor deep links (default: cwd) |
| `npx -y @inqlab/code branch list -p <slug>` | List project branches with activity counts |
| `npx -y @inqlab/code branch create <name> -p <slug> [--from <branch>]` | Create a branch and make it active |
| `npx -y @inqlab/code branch switch <name> -p <slug>` | Set the branch MCP sessions write to |
| `npx -y @inqlab/code --mcp -p <slug> [-b <branch>]` | Launch stdio Model Context Protocol gateway |

---

## 🧰 MCP Tools

When the server runs in `--mcp` mode, it exposes the tool catalog published by `GET /mcp/tools`:

- The server is the source of truth for tool names, descriptions, input schemas, and agent instructions.
- Every tool call is forwarded to `POST /mcp/rpc` with the active project and branch headers.
- Tool-level problems are returned to the agent as `isError` results, and transport or HTTP failures never crash the server.

---

## ⚙️ Configuration & Environment

Configuration is stored in `~/.inqlab/code.json`:

```json
{
  "apiKey": "cc_live_...",
  "projects": {
    "my-project-slug": {
      "activeBranch": "feat/user-auth"
    }
  }
}
```

Environment variable overrides:

- `CARTOCODE_URL`: Point the CLI at another server instance (default `https://cartocode.inqlab.dev`).
- `CARTOCODE_API_KEY`: Override stored API key.
- `CARTOCODE_PROJECT`: Default project slug.
- `CARTOCODE_BRANCH`: Override dynamic branch resolution.

---

## 📄 License

[MIT](https://github.com/Sayemahamed/-inqlab/blob/main/LICENSE) © [Sayem Ahamed](https://github.com/Sayemahamed)
