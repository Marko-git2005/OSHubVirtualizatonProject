# OSHub development journal

This journal records architectural decisions, commands, tests, problems, and AI assistance. Team members should append a dated entry for meaningful changes.

## 2026-12-12 – Supabase authentication, ownership, security, and production image

- With AI assistance, replaced the planned SQLite/custom-session design with Supabase Auth and PostgreSQL. Added migrations for profiles, one regular-user role, labs, ownership, preferences, activity logs, quotas, automatic signup provisioning, indexes, constraints, and RLS.
- Added email registration, confirmation, login, logout, recovery/reset, persistent refreshable sessions, protected React routes, and profile editing. Express verifies Supabase access tokens and never trusts frontend user or ownership claims.
- Added atomic lab allocation, total/running quotas, ownership-only lifecycle and backup authorization, and activity logging. Verified a second user sees zero foreign labs and has no grants to change roles, ownership, or quotas.
- Added 30-second single-use, scope-bound WebSocket tickets. Verified owned Python terminal input/output, monitoring, and rejection of connections without tickets.
- Reworked the client into a cyber-operations interface and added a dependency-free OSHub circuit-terminal SVG logo.
- Added a multi-stage production Dockerfile and hardened Compose service: non-root UID 1000, read-only root filesystem, dropped capabilities, loopback-only host binding, backup mount, and numeric Docker socket group. Built `oshub:latest`; verified health, SPA fallback, security headers, and Docker socket access.
- Passed `npm test`, `npm run typecheck`, `npm run build`, `docker compose --profile deployment config --quiet`, and `git diff --check`. Vite continues to report a non-blocking bundle-size warning.
- After deployment review, removed email confirmation and self-service forgotten-password/reset screens by project choice. Registration now creates an immediately usable Supabase session; password recovery requires manual account support through the Supabase dashboard.

## 2026-12-10 – Highlighted command input

- Added template-specific highlighting directly on the active Bash, Python, and Node.js terminal prompt, with AI assistance.

## 2026-12-09 – Browser terminal verification and integration

- Added the main-page lifecycle controls: create, start, restart, stop, and delete labs.
- Verified Ubuntu, Debian, and Arch Bash; Python `print("Hello, world!")`; and Node.js `console.log("Hello World")` through Docker.
- Verified terminal resize, wrapping, disconnects, and stopped-lab errors. Tested create → start → terminal → restart → stop → delete end to end; no temporary labs remained.
- Made the Docker socket configurable with `OSHUB_DOCKER_SOCKET_PATH` for Docker Desktop.
- Ran `npm test`, `npm run typecheck`, `npm run build`, and `git diff --check`; all passed. The Ubuntu lifecycle smoke test also passed for health, create, list, start, restart, stop, and delete.

## 2026-12-08 – Browser terminal implementation

- Switched to the `dona` branch and set up React, Vite, and xterm.js.
- Added the mock terminal, WebSocket bridge, template-specific shell/REPL launch commands, and the injectable terminal activity callback.
- Fixed live TTY streaming and added tests for fake-clock activity throttling.

## 2026-12-06 – Browser terminal workflow and setup

- Reviewed the terminal handoff and documented the mock-first workflow, template-specific prompts, proposed WebSocket message contract, and local security boundaries in the architecture notes with AI assistance.
- Switched to the `dona` branch, installed the repository dependencies, and verified the existing server scaffold with typecheck, build, and the health endpoint.


## 2026-12-02 – Multiple lab templates

- Added Python 3.13, Node.js 24, and Debian 12 alongside Ubuntu using Docker Official Images. The catalog drives both create validation and the local browser picker. Existing Ubuntu labels and the lifecycle response shape are supported. AI assistance covered implementation and local verification.
- Verified each template against Docker through creation, shell access as UID 1000, OS or runtime version, limits, restart, stop, and deletion. The API rejected an arbitrary image name. The test removed its temporary labs.
- Added the Arch template using `archlinux:base` and the **Arch** create-button label with AI assistance. Verified the label, Bash access as UID 1000, lab limits, and the lifecycle against Docker.

## 2026-12-02 – Lifecycle testing tools

- Added a standalone smoke script and a local HTML test page within Marko's environment module with AI assistance. Both exercise the existing lifecycle API with one Ubuntu template. The page is hidden in production.
- Type checking and compilation passed. The smoke script passed against Docker and deleted its temporary lab. HTTP checks confirmed the test page is served in development and returns 404 in production.

## 2026-12-01 – Stage 3 restart

- Added `POST /api/environments/:id/restart` with AI assistance. It shares the local-origin check and OSHub ID lookup with start and stop.
- Type checking and compilation passed. The Docker smoke test confirmed that the restart kept the same container and OSHub IDs, changed the process start time, returned the lab to `running`, and allowed a new command to run as UID 1000. A cross-origin request returned HTTP 403, and a missing lab returned HTTP 404.

## 2026-12-01 – Stage 3 start and stop

- Added start and stop routes with AI assistance. Both resolve the OSHub ID through Docker labels. Docker's already-started and already-stopped responses map to HTTP 204. The routes reject cross-origin browser requests.
- `npm run typecheck` and `npm run build` passed. A real Docker smoke test verified `created → running → exited → deleted`, repeated actions, rejection of cross-origin requests, HTTP 409 when deleting a running lab, and HTTP 404 for a missing lab.

## Stage 3 first slice – Ubuntu creation, listing, and deletion

- On `marko`, added a Dockerode adapter and environment router with AI assistance. The Ubuntu template uses `ubuntu:24.04`. The developer loads it with `docker pull ubuntu:24.04`.
- Lab creation uses a fixed non-root user, networking mode `none`, dropped capabilities, no host mounts, and limits of 0.5 CPU cores, 256 MiB RAM, and 64 processes. The API uses OSHub IDs and finds matching containers through Docker labels.
- Verified type checking and compilation. Against the local daemon, creation returned HTTP 201, listing found the same lab after an Express restart, and deletion returned HTTP 204. An unsupported template returned HTTP 400 and deleting a missing lab returned HTTP 404. `docker inspect` confirmed the container settings. The smoke test removed its temporary container.
- The next slice adds start and stop operations.

## 2026-12-01 – Stage 2: Local Express backend

- Added a TypeScript Express server with a loopback listener and `GET /api/health`. The port defaults to 3001 and can be set with `OSHUB_SERVER_PORT`. Invalid ports and bind errors produce startup diagnostics.
- The server runs as a normal Linux process. In a future stage it will use the local Docker socket to ask the Docker daemon to create separate lab containers. The health endpoint checks the HTTP server.
- Verified `npm run typecheck`, `npm run build`, and `docker compose --profile deployment config --quiet`. Both `npm run dev` and `npm start` returned HTTP 200 with the expected JSON. Invalid and occupied ports exited with status 1. Local socket restrictions in the agent sandbox required running the smoke check with permission.
- AI assistance covered the initial Express code, test commands, and shared root `AGENTS.md` handoff. The handoff records stage boundaries and security requirements for teammates.

## 2026-12-01 – Stage 1 revision

- Replaced the npm workspaces with one root manifest and lockfile. React and Express have separate source folders and use the same dependency install. The trusted template catalog moved under the server.
- Defined the first demo around one local Ubuntu environment with resource limits and networking disabled. Monitoring and persistent lab files follow the first working terminal flow.
- Chose one Compose service for home hosting. Express will serve the built React files and handle API and WebSocket traffic. Remote access requires authentication, ownership checks, verified container isolation, and an HTTPS reverse proxy.
- AI assistance covered the scaffold changes and deployment plan. Verification covers the dependency lockfile and Compose configuration. Runtime checks begin once the application and Dockerfile exist.

## 2026-11-28 – Stage 1: architecture and repository setup

### Goal

Establish a team-friendly repository and agree on a secure architecture before implementing features.

### Decisions

- Use an npm workspace monorepo so the React client, Node server, shared types, and template definitions are versioned together.
- Keep all Docker Engine access in the trusted server.
- Use Docker named volumes for laboratory files.
- Build feature modules that match the four-student work division.
- Require resource limits and prohibit privileged lab containers, host mounts, and Docker socket access.
- Defer remote access until authentication and ownership enforcement exist.

### Concepts learned

- Images are reusable, immutable templates; containers are their running instances.
- Namespaces isolate processes and cgroups limit/account for resources.
- Volumes persist data independently from a container lifecycle.
- The Docker socket grants powerful control over the host and must remain private.

### Commands used

```bash
git init -b main
node --version
npm --version
docker --version
docker compose version
npm run typecheck
docker compose config
```

### Testing result

Node.js, npm, Docker Engine, Docker Compose, and Git are installed. The npm workspace and Compose configuration commands passed after adding minimal package manifests. No feature code or containers were started in this stage.

### AI-assisted development disclosure

An AI assistant helped propose the architecture, repository layout, security checklist, documentation, and initial configuration. The team reviewed the generated material and remains responsible for understanding, testing, and presenting every decision.

### Problems and resolutions

- The first workspace check reported that no npm workspaces existed because the empty directories had no package manifests. Minimal private manifests were added for each planned workspace.
- The managed development environment initially prevented Git from writing `.git`; repository initialization required permission to write protected Git metadata.


## 2026-12-10 · Windows Docker Desktop connection

- The OSHub API returned HTTP 503 for lab operations because native Windows tried to open /var/run/docker.sock. With AI assistance, updated the Docker adapter to use the Docker Desktop Linux engine named pipe on Windows and documented the existing override.
- Verified HTTP 200 from GET /api/environments and ran node server/modules/environments/smoke.mjs http://127.0.0.1:3001 <template> for Ubuntu, Python, Node.js, Debian, and Arch. All five passed create, list, start, restart, stop, and delete.
- npm.cmd test, npm.cmd run typecheck, and npm.cmd run build passed. The build reported a bundle size warning.

## 2026-12-10 · Bojan — Implement lab monitoring

- Added loopback-only Docker stats over a separate WebSocket and selected-lab CPU and RAM charts, process/thread counts, configured limits, and sample data in mock mode. AI assistance covered implementation, documentation, and verification.
- Ran npm.cmd test, npm.cmd run typecheck, npm.cmd run build, and node server/modules/monitoring/smoke.mjs http://127.0.0.1:5173. The smoke test verified repeated live Docker samples through Vite, simultaneous terminal connectivity, and stopped and missing lab responses. The build reported a bundle size warning. Browser inspection was blocked by the unavailable browser access host.

- Recorded the agreement with Marko to keep resource limits fixed. Extended the monitoring smoke test to check the configured values and verify that metrics resume after a stopped lab starts again. The smoke test passed through Vite.

## 2026-12-11 · Bojan — Verify the Docker-backed dashboard and remove mock mode

- Restarted Docker Desktop and reran the monitoring smoke test through Vite. It verified live metrics, fixed limits, simultaneous terminal access, and stopped, restarted, and missing labs.
- With AI assistance, removed the mock terminal transport, synthetic labs and metrics, and simulation controls. Updated the setup and handoff documentation for the Docker-backed dashboard.
- Passed `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run build`, `node server/modules/monitoring/smoke.mjs http://127.0.0.1:5173`, and `node server/modules/environments/smoke.mjs`. Vite reported a bundle size warning.


## 2026-12-11 / 12 · Genta — Implement idle shutdown

- With AI assistance, added `server/modules/automation/idle.ts`, which records the latest terminal activity per lab, and `idle-shutdown.ts`, which checks running labs once a minute and stops labs idle for `OSHUB_INACTIVITY_TIMEOUT_MINUTES` through Docker's stop operation. `server/index.ts` connects Dona's `onTerminalActivity` callback. A running lab without terminal activity starts its idle time when the check first sees it. Activity times are kept in memory, so restarting Express gives running labs a fresh timer.
- Added fake-time tests in `test/idle-tracker.test.mjs` to `npm test`. Verified live with a 1-minute timeout: an unused lab stopped by itself, a lab receiving input every 20–30 seconds stayed running for four minutes, and it stopped after the input ended.

## 2026-12-12 · Genta — Add the Java template

- With AI assistance, added Java 21 (`eclipse-temurin:21-jdk`) to the approved catalog. Java labs open `jshell --execution local`, which runs in a single JVM. Under the shared limits, a Java lab used about 176 MiB of 256 MiB RAM and 20 of 64 PIDs.
- Verified `System.out.println("Hello World")` directly at the `jshell>` prompt in the browser. `node server/modules/environments/smoke.mjs http://127.0.0.1:3001 java` passed.

## 2026-12-12 · Genta — Persistent lab storage

- With AI assistance, gave each new lab a named volume, `oshub-<id>-files`, mounted at `/tmp`, the lab's existing home and working directory. Docker copies the image's `/tmp` permissions into the empty volume, so UID 1000 can write to it. Deleting a lab removes its volume.
- Verified that a file survived removing the container and was readable from a new container using the same volume. The environment and monitoring smoke tests passed and left no OSHub volumes behind.

## 2026-12-12 · Genta — Backup and restore

- With AI assistance, added backup and restore at `/api/backups/:id` and a **Backups** panel. A backup is a tar archive of `/tmp` from Docker's archive API, saved in the ignored `backups/` folder as `<lab id>-<timestamp>.tar`. Restore copies the archive back into the lab: files with the same names are replaced, and newer files are kept. Restore accepts only existing backups of the same lab. No host directory is mounted into labs.
- Added `node server/modules/storage/smoke.mjs`. It writes a file through the terminal, backs it up, changes it, rejects unsafe and foreign backup names, restores it, then removes its lab and backup files.
- Passed `npm test`, `npm run typecheck`, `npm run build`, and the environment (`ubuntu` and `java`), monitoring, and storage smoke tests. Vite reported a bundle size warning.
