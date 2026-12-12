# OSHub repository guide

OSHub is a four-student Virtualization and Containers course project. Use one root npm manifest and lockfile. Keep code small enough for the team to explain live.

## Current state

- Stage 1 established the repository layout, OSHub naming, architecture, Git workflow, and Compose scaffold.
- Stage 2 adds a TypeScript Express API with `GET /api/health` and local configuration. Run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build` from the repository root. Use `npm run dev` and `curl -i http://127.0.0.1:3001/api/health` for a smoke check.
- `server/app.ts` registers routes, `server/index.ts` starts the HTTP and terminal WebSocket server and the idle-shutdown check, and `server/config.ts` reads the port and idle timeout. `client/` is a Vite/React xterm.js environment hub with create/start/restart/stop/delete controls, lab monitoring, and backups. `server/templates/catalog.ts` lists Ubuntu, Python, Node.js, Java, Debian, and Arch. Every template uses the same current resource limits.
- Docker access defaults to Docker Desktop's Linux engine named pipe on Windows and `/var/run/docker.sock` on Unix. Use `OSHUB_DOCKER_SOCKET_PATH` for a custom local endpoint.
- Supabase provides email/password authentication and PostgreSQL records. Express verifies every Bearer token, enforces ownership for lifecycle and backup operations, and issues 30-second single-use tickets for owned terminal and monitoring WebSockets. There is no administrator role or ownership bypass.
- The production Dockerfile builds React and Express into one non-root, read-only service. Compose binds it to host loopback, mounts only the backup folder and Docker socket, and uses `OSHUB_DOCKER_GID` for non-root socket access. Each lab stores `/tmp` in its own named volume, `oshub-<id>-files`.

## Stage 3 handoff

- The old unauthenticated lifecycle tester and smoke scripts predate Supabase and are not the current verification path. Use the authenticated React application for lifecycle checks.

- The Ubuntu lifecycle is implemented and available on the shared `main` branch. Teammates should sync with `origin/main` before terminal, monitoring, or automation integration.
- The local API creates and lists labs at `/api/environments`. It accepts `POST /api/environments/:id/start`, `POST /api/environments/:id/stop`, `POST /api/environments/:id/restart`, and `DELETE /api/environments/:id`. The list returns `id`, `template`, `status`, and `limits` (`cpuCores`, `memoryMiB`, and `pids`). See `server/README.md` for setup and curl commands.
- Verified health, create, list, start, command execution as UID 1000, restart, stop, and delete against Docker. The same lab remained visible after Express restarted. Inspected network isolation, absence of host mounts, and CPU, memory, and process limits. Type checking, compilation, and Compose configuration validation passed.
- **Dona (`dona`)** owns `server/modules/terminal/websocket.ts` and `client/src/TerminalApp.tsx`. The browser lists labs, opens `/api/terminal/:id` only for running labs, and exchanges JSON `ready`, `input`, `output`, `resize`, `error`, and `exit` messages. The server resolves IDs through `findEnvironmentContainer(id)`, checks the approved template, and starts an interactive TTY exec. Python opens `>>>`, Node.js opens `>`, and Ubuntu, Debian, and Arch open Bash. Closing a session closes only the exec stream; it never stops the lab. The terminal exposes an injectable `onTerminalActivity` callback: session openings emit immediately, and non-empty input emits at most once every 12 seconds per lab. Output, resize, heartbeat, and close events do not count.
  - Verify that `print("Hello, world!")` in a Python lab and `console.log("Hello World")` in a Node.js lab print directly in the browser without a separate shell command. Test resize, disconnects, stopped/missing labs, and structured WebSocket errors.
- **Bojan (`bojan`)** owns `server/modules/monitoring/` and `client/src/features/monitoring/`. The selected lab supplies the OSHub ID and configured limits. The local WebSocket at `/api/monitoring/:id` reads Docker stats independently of the terminal. Use `node server/modules/monitoring/smoke.mjs` to verify Docker integration. Bojan and Marko agreed to keep the limits fixed and read-only in the UI.
- **Genta (`genta`)** owns `server/templates/`, `server/modules/automation/`, `server/modules/storage/`, and `client/src/features/storage/`. Idle shutdown consumes Dona's `onTerminalActivity` events and stops running labs with no activity for `OSHUB_INACTIVITY_TIMEOUT_MINUTES` (default 30) through Docker's stop operation; activity times are kept in memory. Java labs (`java`) open `jshell --execution local`. Each lab keeps `/tmp` in a named volume that is deleted with the lab. `GET /api/backups/:id` lists backups, `POST /api/backups/:id` creates one, and `POST /api/backups/:id/restore` with `{"name": "..."}` restores one. Run `npm test` and `node server/modules/storage/smoke.mjs` to verify.

## Stage boundaries and collaboration

- Work on the requested stage and wait for team approval before starting the next one. Authentication, ownership, WebSocket tickets, and production packaging are implemented; home-server and Cloudflare Tunnel deployment remain guided manual stages.
- Keep one shared `AGENTS.md` at the repository root. Update its current-state notes and append to `docs/development-journal.md` as stages land. Record commands, verification results, and AI assistance.
- Use focused branches and agree on API contracts where work overlaps. Team assignments are in `docs/architecture.md` and branch conventions are in `docs/git-workflow.md`.
- Use OSHub in prose, `oshub` for technical identifiers, and `OSHUB_` for project environment variables. Keep secrets and backups out of Git.
- Keep development and the production origin loopback-only; Cloudflare Tunnel is the only planned public ingress. Keep the Docker socket private and outside lab containers. Use approved images, no privileged mode or host bind mounts, and enforce CPU, memory, process, and network restrictions.
