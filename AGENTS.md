# OSHub repository guide

OSHub is a four-student Virtualization and Containers course project. Use one root npm manifest and lockfile. Keep code small enough for the team to explain live.

## Current state

- Stage 1 established the repository layout, OSHub naming, architecture, Git workflow, and Compose scaffold.
- Stage 2 adds a TypeScript Express API with `GET /api/health` and local configuration. Run `npm ci`, `npm run typecheck`, and `npm run build` from the repository root. Use `npm run dev` and `curl -i http://127.0.0.1:3001/api/health` for a smoke check.
- `server/app.ts` registers routes, `server/index.ts` starts the app, and `server/config.ts` reads the port. `client/` is a placeholder. `server/templates/catalog.ts` lists Ubuntu, Python, Node.js, Debian, and Arch. Every template uses the same current resource limits.
- The Compose deployment profile is configuration-only until its Dockerfile exists. The backend talks to the local Docker socket and has no SQLite dependency.

## Stage 3 handoff

- Marko's local lifecycle tools are `/api/environments/test` in the browser and `node server/modules/environments/smoke.mjs` in a second terminal. Both use the existing API. The browser test page lives within the environment module and is disabled in production.

- The Ubuntu lifecycle is implemented on `marko` and published as commit `96c9a78` on `origin/marko`. Open or review the PR into `main`. Once merged, teammates can update their branches from `main` for integration.
- The local API creates and lists labs at `/api/environments`. It accepts `POST /api/environments/:id/start`, `POST /api/environments/:id/stop`, `POST /api/environments/:id/restart`, and `DELETE /api/environments/:id`. The list returns `id`, `template`, `status`, and `limits` (`cpuCores`, `memoryMiB`, and `pids`). See `server/README.md` for setup and curl commands.
- Verified health, create, list, start, command execution as UID 1000, restart, stop, and delete against Docker. The same lab remained visible after Express restarted. Inspected network isolation, absence of host mounts, and CPU, memory, and process limits. Type checking, compilation, and Compose configuration validation passed.
- **Dona (`dona`)** can use `findEnvironmentContainer(id)` in `server/modules/environments/docker.ts` to resolve a running lab for the browser terminal. Develop against a mock WebSocket until the lifecycle is available on the branch.
  - When implementing the web terminal, open Python labs (`python`) directly in the Python interactive prompt (`>>>`) and Node.js labs (`nodejs`) directly in the Node.js interactive prompt (`>`). Open Ubuntu, Debian, and Arch labs in Bash.
  - Choose the launch command on the backend from the resolved lab's approved template. Use an interactive Docker exec session with a TTY so the prompt, input, output, and terminal resizing work in the browser. Closing the session should leave the lab running.
  - Verify that `print("Hello, world!")` in a Python lab and `console.log("Hello World")` in a Node.js lab print directly in the browser without a separate shell command.
- **Bojan (`bojan`)** can use the same lookup for Docker stats and the API's limit fields for display. The lifecycle currently applies fixed limits. Coordinate changes to those limits with Marko.
- **Genta (`genta`)** owns future changes to the approved template catalog. The templates use the same lifecycle and isolation rules, and the browser picker loads them from `GET /api/environments/templates`. Idle shutdown can use the lifecycle stop operation once terminal activity rules are agreed with Dona. Set up persistent lab storage before backup and restore.

## Stage boundaries and collaboration

- Work on the requested stage and wait for team approval before starting the next one. Stage 3 is local Ubuntu environment lifecycle management. See `README.md` for the full roadmap.
- Keep one shared `AGENTS.md` at the repository root. Update its current-state notes and append to `docs/development-journal.md` as stages land. Record commands, verification results, and AI assistance.
- Use focused branches and agree on API contracts where work overlaps. Team assignments are in `docs/architecture.md` and branch conventions are in `docs/git-workflow.md`.
- Use OSHub in prose, `oshub` for technical identifiers, and `OSHUB_` for project environment variables. Keep secrets, SQLite data, and backups out of Git.
- Keep development loopback-only. Before enabling remote access, implement authentication and ownership checks. Keep the Docker socket private and outside lab containers. Use approved images, no privileged mode or host bind mounts, and enforce CPU, memory, process, and network restrictions from the first lab.
