# OSHub server

The TypeScript Express backend starts in `index.ts`. It reads the local port in `config.ts` and registers `GET /api/health` in `app.ts`. Run the npm commands from the repository root.

## Authenticated lab lifecycle

Use the authenticated React application at `http://localhost:5173`. The legacy test page and smoke scripts do not attach Supabase sessions and are not the current lifecycle verification path.

Start Docker, confirm your local user can run `docker info`, and pull the template image you plan to use. On Windows, run Docker Desktop in Linux containers mode. OSHub uses `//./pipe/dockerDesktopLinuxEngine` on Windows and `/var/run/docker.sock` on Unix. If you have an older `.env` with the Linux socket explicitly set on Windows, remove that setting to use the Windows default. Set `OSHUB_DOCKER_SOCKET_PATH` if your installation uses a different local endpoint. The browser picker reads the catalog from `GET /api/environments/templates`.

| Template ID | Image to pull | Try in a running lab |
| --- | --- | --- |
| `ubuntu` | `ubuntu:24.04` | `cat /etc/os-release` |
| `python` | `python:3.13-slim-bookworm` | `python --version` |
| `nodejs` | `node:24-bookworm-slim` | `node --version` |
| `java` | `eclipse-temurin:21-jdk` | `java --version` |
| `debian` | `debian:bookworm-slim` | `cat /etc/os-release` |
| `arch` | `archlinux:base` | `cat /etc/os-release` |

Pull the required image, start `npm run dev` and `npm run dev:client`, then use the signed-in command deck.

Creation returns HTTP 201 and a record with `id`, `template`, `status`, and `limits` (`cpuCores`, `memoryMiB`, and `pids`). Substitute the returned ID in the `LAB` URL. Creation leaves the lab in `created` state. Start runs its configured process and listing shows `running`. Restart runs the process again in the same container, keeping the OSHub ID. Stop ends the process and listing shows `exited`. Start, stop, restart, and delete return HTTP 204 on success. Repeated start or stop calls also return 204. Unknown IDs return 404, and a running lab must be stopped before deletion.

Docker labels connect a Supabase lab ID to its container. PostgreSQL stores the owner and quota; Express returns only containers whose IDs belong to the authenticated user. Backend modules can use `findEnvironmentContainer` only after authorization succeeds.

If Docker returns a permission or daemon error, check `docker info` with the same user that runs npm. If the image is missing, the API reports the matching pull command. Newly created labs start in writable `/tmp` and run without network access, so installing packages from the internet inside a lab is unavailable.

## Lab monitoring

The browser first requests an authenticated, owned, single-use monitoring ticket and then connects to `/api/monitoring/:id?ticket=...`. The WebSocket emits `{type: "sample", timestamp, cpuCores, memoryMiB, pids}` while the lab runs. Tickets expire after 30 seconds and cannot be reused or exchanged between terminal and monitoring scopes.

With the local API running and Ubuntu pulled, run `node server/modules/monitoring/smoke.mjs`. The script creates a temporary lab and verifies real samples, terminal coexistence, stop handling, and missing lab handling. Pass `http://localhost:5173` to test through a running Vite proxy.

## Idle shutdown

`index.ts` passes the terminal's `onTerminalActivity` events to `modules/automation/idle-shutdown.ts`. Once a minute it lists running labs and stops any lab with no terminal activity for `OSHUB_INACTIVITY_TIMEOUT_MINUTES` (default 30, whole minutes from 1 to 1440). A running lab without activity starts its idle time when the check first sees it. Activity times are kept in memory, so restarting Express gives running labs a fresh timer. Set the value to `1` in `.env` and restart the backend for a quick manual test. `npm test` covers the deadline rules with fake timestamps.

## Lab files and backups

Each lab keeps `/tmp`, its home and working folder, in a Docker named volume called `oshub-<id>-files`. The volume survives container replacement and is deleted with the lab. No host directory is mounted into labs.

| Request | Result |
| --- | --- |
| `GET /api/backups/:id` | Lists the lab's backups, newest first |
| `POST /api/backups/:id` | Saves `/tmp` as `backups/<id>-<timestamp>.tar` and returns HTTP 201 with `name`, `createdAt`, and `sizeBytes` |
| `POST /api/backups/:id/restore` with `{"name":"..."}` | Copies the backup back into `/tmp` and returns HTTP 204 |

Restore replaces files with the same names and keeps newer files. It accepts only existing backups of the same lab and returns 404 otherwise. The `backups/` folder is ignored by Git. With the local API running and Ubuntu pulled, run `node server/modules/storage/smoke.mjs` to verify writing, backup, restore, and rejected backup names.

Dependencies and npm scripts live in the root manifest. Approved images are defined in `server/templates/`.

