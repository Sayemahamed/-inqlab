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

It connects AI development assistants (like **Cursor**, **Claude Desktop**, and **Windsurf**) directly to your live software architecture graph over stdio JSON-RPC.

The MCP tool list is discovered dynamically from the server, so new or changed tools reach agents without a CLI release.

### Why CartoCode?

* 🧠 **Architectural Grounding**: Eliminates hallucinated dependencies by feeding real structural dependency subgraphs into your AI context.
* 🔄 **Dynamic Branch Tracking**: Switch active working branches on the fly from any terminal—your editor's running MCP gateway routes calls to the new branch instantly with zero editor reloads.
* 📝 **Architectural Journaling**: Automatically record architectural changes (nodes, relations, contracts) in lockstep with your Git commits.
* 🔐 **Seamless Browser Authentication**: One-command browser login storing credentials securely in your user home configuration.

---

## 🚀 Quick Start

No permanent global installation required—run directly with `npx` (or `bunx`).

### For humans: one interactive command

```bash
npx -y @inqlab/code@latest setup
```

Signs you in if needed, lists your workspaces (arrow keys to choose, **+ Create a new workspace** at the bottom), asks for a project name, creates the project, and writes `mcp.json` into the current directory.

### For AI agents: a guide they can read

Agents can't drive interactive prompts, and without help they start reading this package's source from npm. Point them at:

```bash
npx -y @inqlab/code@latest guide
```

It prints what CartoCode is and the complete non-interactive setup, step by step, as plain Markdown. `setup` refuses to run without a terminal and points back to `guide`.

### Step by step

```bash
# 1. Authenticate via browser callback
npx -y @inqlab/code@latest login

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

## 📄 `mcp.json`

Every project creation (`project create` and `setup`) writes an `mcp.json` into the directory you run it from:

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

- An existing `mcp.json` is **merged**, never replaced: other servers stay, only the `cartocode` entry is set. A file that isn't valid JSON is left untouched and the snippet is printed instead.
- It holds no secrets. The API key stays in `~/.inqlab/code.json`, so the file is safe to commit.
- No client reads a root `mcp.json` by itself. Copy the entry to where your client looks (see below). `guide` lists the locations.

---

## 💻 Editor Integration

### 1. Cursor Setup (`.cursor/mcp.json`)

Add the following to your project's `.cursor/mcp.json` (or global Cursor MCP settings):

```json
{
  "mcpServers": {
    "cartocode": {
      "command": "npx",
      "args": [
        "-y",
        "@inqlab/code@latest",
        "--mcp",
        "--project",
        "my-project-slug"
      ]
    }
  }
}
```

> **Dynamic Branch Resolution**: You do not need to hardcode `--branch` in `.cursor/mcp.json`. Running `npx -y @inqlab/code@latest branch switch <name> -p <slug>` in any terminal immediately redirects the active MCP session to that branch.

### 2. Claude Desktop Setup (`claude_desktop_config.json`)

On macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`  
On Windows: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "cartocode": {
      "command": "npx",
      "args": [
        "-y",
        "@inqlab/code@latest",
        "--mcp",
        "--project",
        "my-project-slug"
      ]
    }
  }
}
```

---

## 🛠️ CLI Command Reference

| Command | Description |
| :--- | :--- |
| `npx -y @inqlab/code@latest guide` | Print what CartoCode is and the step-by-step setup, for AI agents |
| `npx -y @inqlab/code@latest setup` | Interactive setup for humans: pick a workspace, create a project, get `mcp.json` |
| `npx -y @inqlab/code login` | Authenticate in browser via local loopback port |
| `npx -y @inqlab/code workspace list` | List accessible workspaces for current user |
| `npx -y @inqlab/code workspace create <name>` | Create a new workspace |
| `npx -y @inqlab/code project list [-w <slug>]` | List projects (all or filtered by workspace) |
| `npx -y @inqlab/code project create <name> -w <slug>` | Create a new project within a workspace and write `mcp.json` to the current directory |
| `npx -y @inqlab/code path [dir] -p <slug>` | Link a local checkout for editor deep links (default: cwd) |
| `npx -y @inqlab/code branch list -p <slug>` | List project branches with activity counts |
| `npx -y @inqlab/code branch create <name> -p <slug> [--from <branch>]` | Create a branch and make it active |
| `npx -y @inqlab/code branch switch <name> -p <slug>` | Set the branch MCP sessions write to |
| `npx -y @inqlab/code status -p <slug>` | Check key, project access, branch, and tools |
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
