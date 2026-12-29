# Project agent memory

This file is the project's committed home for project-intrinsic agent knowledge: build, test, release, architecture, and sharp-edge notes that should travel with the code.

- Edit the HTML template, styles, ML engine, and browser UI in `src/`.
- Run `node build.mjs` from the repository root to regenerate the standalone HTML.
- Run `node serve.mjs` to serve the app on loopback and verify photo inference, scenarios, and the benchmark in Chrome.
- Keep model fitting, adaptation, and evaluation data separate. See `README.md` for the protocol.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
