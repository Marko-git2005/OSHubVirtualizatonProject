# OSHub team handoff

OSHub is our virtual Linux lab for the IVCS course. The first browser demo is **create a lab → start it → open the terminal → run a command → stop and delete the lab**. Live monitoring can be integrated independently and shown in the same demo if it is ready.

## Where to start

The lifecycle API, approved templates, smoke test, local browser tester, React terminal UI, and lifecycle controls are available on the repository. The lifecycle implementation has passed Docker smoke tests.

- [AGENTS.md](AGENTS.md) has the shared repository instructions and current technical handoff.
- [Backend README](server/README.md) has the full API walkthrough and image pull commands.
- [Architecture](docs/architecture.md), [Git workflow](docs/git-workflow.md), and [development journal](docs/development-journal.md) cover the design, contribution process, and testing history.

## Run the current project locally

From the repository root on a Linux machine with Node.js 22 or newer and a working Docker Engine:

```bash
npm ci
docker info
docker pull ubuntu:24.04
npm run dev
npm run dev:client
```

Leave both processes running. Open `http://127.0.0.1:5173/` for the environment hub. The [local lifecycle tester](http://127.0.0.1:3001/api/environments/test) remains available. Run the following in a second terminal; if the backend uses another port, substitute it.

```bash
curl -i http://127.0.0.1:3001/api/health
node server/modules/environments/smoke.mjs
```

The smoke test creates and cleans up a temporary Ubuntu lab. To test another template, pull its image from the backend README and pass the base URL and template ID, for example `node server/modules/environments/smoke.mjs http://127.0.0.1:3001 python`. The tester's **Local test terminal** section gives you a command to open Bash in a running lab using a terminal on the Docker host.

## Shared API contract

| Request | Result |
| --- | --- |
| `GET /api/health` | Checks whether Express is responding |
| `GET /api/environments/templates` | Approved template IDs and display names |
| `GET /api/environments` | All OSHub labs, including stopped labs |
| `POST /api/environments` with `{"template":"ubuntu"}` | Creates a lab in `created` state and returns it with HTTP 201 |
| `POST /api/environments/:id/start` | Starts the lab |
| `POST /api/environments/:id/restart` | Restarts the lab in the same container |
| `POST /api/environments/:id/stop` | Stops the lab, which then reports `exited` |
| `DELETE /api/environments/:id` | Removes a stopped lab and its files volume |
| `GET /api/backups/:id` | Lists the lab's backups, newest first |
| `POST /api/backups/:id` | Backs up the lab's `/tmp` folder and returns it with HTTP 201 |
| `POST /api/backups/:id/restore` with `{"name":"..."}` | Restores one of the lab's backups |

Start, stop, restart, delete, and backup restore return HTTP 204 on success. Handle 404 for a missing lab or backup and 409 for a conflict such as deleting a running lab. The lab response includes `id`, `template`, `status`, and `limits` with `cpuCores`, `memoryMiB`, and `pids`. The current limits are 0.5 CPU cores, 256 MiB RAM, and 64 processes.

Pass the OSHub lab `id` between UI features. Backend modules can use `findEnvironmentContainer(id)` in [server/modules/environments/docker.ts](server/modules/environments/docker.ts). Docker labels connect OSHub IDs to containers, and Docker supplies the current state. Keep Docker's internal IDs and socket on the backend.

## Who owns what

### Marko (`marko`) — Environment management

- The lifecycle API and local test tools are implemented. Review the PR, answer API questions, and help teammates integrate with the lookup and lifecycle operations.
- Coordinate changes to environment response fields, creation settings, or shared lifecycle behavior with the teammate who needs them.

### Dona (`dona`) — Browser terminal

- The xterm.js panel and live WebSocket bridge are implemented.
- The backend resolves the selected running lab through `findEnvironmentContainer(id)` and uses the approved template. Ubuntu, Debian, and Arch open Bash. Python opens `>>>`, and Node.js opens `>`.
- Verified typing, output, resizing, disconnects, stopped-lab errors, Python `print("Hello, world!")`, and Node.js `console.log("Hello World")`. Closing a terminal leaves the lab running.

### Bojan (`bojan`) — Monitoring and limits

- The monitoring panel shows CPU and RAM charts, current process/thread count, and configured limits from the lifecycle API.
- Live charts use Docker stats over `/api/monitoring/:id` independently of the terminal. The panel clears history when the selected lab changes or stops. The monitoring smoke test covers running, stopped, and missing labs.
- Bojan and Marko agreed to keep CPU, RAM, and process limits fixed. The monitoring panel displays them as read-only values.

### Genta (`genta`) — Templates, automation, and storage

- The approved catalog has Ubuntu, Python, Node.js, Java, Debian, and Arch. Java labs use `eclipse-temurin:21-jdk` and open `jshell --execution local`, which fits the shared limits. Verify any new image against the shared lifecycle and restrictions.
- Idle shutdown consumes Dona's `onTerminalActivity` events and checks running labs once a minute. Labs with no activity for `OSHUB_INACTIVITY_TIMEOUT_MINUTES` (default 30) are stopped through Docker's stop operation, and active labs keep running. `npm test` covers the deadline rules with fake timestamps.
- Each lab keeps `/tmp`, its home folder, in a named volume, `oshub-<id>-files`, that survives container replacement and is deleted with the lab. The **Backups** panel and `/api/backups/:id` save `/tmp` to the ignored `backups/` folder and restore it. `node server/modules/storage/smoke.mjs` covers backup, restore, and rejected backup names.

## Work in parallel and integrate in order

1. **Agree on shared files.** Pick one person to initialize React and Vite, then put each UI feature in its own folder. Agree on how the shared UI passes the selected lab ID. Coordinate edits to `server/app.ts`, `package.json`, and `package-lock.json`.
2. **Develop independently.** Open small PRs for review as pieces are ready.
3. **Merge the lifecycle first.** Once it's on `main`, update each feature branch from `origin/main`. Terminal and live monitoring can then integrate independently, in either order.
4. **Connect automation after its inputs exist.** Idle shutdown needs a stop operation and activity tracking. Backup and restore need persistent storage. Keep those dependencies separate so either track can progress independently.

From your own branch after the lifecycle PR merges:

```bash
git fetch origin
git merge origin/main
npm ci
npm run typecheck
npm run build
```

Run the lifecycle smoke test when changes touch lab creation, lookup, or lifecycle behavior. Include what you tested in the PR and record meaningful changes in the development journal.

## Local development boundary

Keep the app on loopback during development. Approved labs run without privileged mode, host directory mounts, a Docker socket mount, or network access, and retain their CPU, memory, and process limits. Remote access waits for authentication and environment ownership checks on both HTTP and WebSocket routes. The Compose deployment file is a scaffold for the later self-hosting stage.
