
# CartoCode

An architecture graph Engine for AI coding agents.
It provides archetectural super context to ai agents and realtime analysis of code base from agent interaction.

Agents record the code they read and write (files, functions, components, endpoints) and how those pieces connect. They do this through MCP tools as they work. CartoCode keeps that record as an append-only journal per branch and folds it into a live graph. Agents query the graph instead of re-reading source files. Developers browse the same graph in the web app.

- **For agents:** a compact outline of the codebase, focused subgraphs, upstream impact before an edit, and argument checks against parameter contracts.
- **For developers:** an interactive call graph and file tree, branch diffs, replay of any range of journal entries, and Markdown/Mermaid/PNG/SVG exports.
