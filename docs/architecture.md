# OSHub architecture

## First demo

One local user creates an environment, opens its browser terminal, runs commands, then stops and deletes the container. Docker labels preserve OSHub IDs and Docker state, so the lifecycle list remains available after Express restarts. Each lab keeps its files in a named volume.

CPU, memory, process, and network restrictions apply from the first container. Start labs with networking disabled and use the local Docker socket for terminal access.

## Target system overview

```text
Browser (React + xterm.js + monitoring charts)
             |
       HTTP + WebSocket
             |
Node.js server (Express, authentication, ownership checks)
     |               |                 |
             Dockerode       Terminal sessions
           Docker socket     Docker exec streams
                     |
           isolated lab containers
             + named volumes
```

The browser never communicates with Docker directly. It calls one Node.js server, which validates the signed-in user, checks environment ownership, and performs narrowly defined Docker operations.

## Main components

### Client (`client/`)

The React application provides the dashboard, environment cards, monitoring graphs, and xterm.js terminal. It contains presentation and browser state, but no Docker credentials or host access.

### Server (`server/`)

The Express application exposes REST endpoints for environment lifecycle operations and WebSocket endpoints for terminals and live metrics. Separate server modules will cover environments, terminal sessions, monitoring, automation, storage, templates, and authentication.

The root manifest manages dependencies for both folders. Add a plain `shared/` source folder if both sides need the same types. The approved template catalog lives in `server/templates/`.

### Docker Engine

Dockerode talks to the local Docker Engine through Docker Desktop's Linux engine named pipe on Windows and `/var/run/docker.sock` on Unix. Set `OSHUB_DOCKER_SOCKET_PATH` to use a different local endpoint. The socket is private to the trusted OSHub server.

Each lab environment uses:

- one unprivileged container from a predefined trusted image;
- a named volume for persistent user files;
- explicit CPU, memory, and process (`pids`) limits;
- dropped Linux capabilities and `no-new-privileges`;
- no host bind mounts, privileged mode, or Docker socket;
- networking disabled by default to block access to host and LAN services.

## Virtualization concepts

A virtual machine emulates hardware and runs its own kernel. A Docker container instead shares the Linux host kernel while isolating processes with namespaces. Control groups (cgroups) account for and limit CPU, memory, and process use. Container images are immutable templates; containers are runtime instances; volumes preserve selected data after a container is deleted.

Containers are lighter than virtual machines, but sharing the host kernel means container isolation is not the same security boundary as a VM. OSHub therefore treats every terminal user as untrusted, applies several Docker restrictions, and keeps host interfaces inaccessible.

## Request flows

### Environment creation

1. The client selects an approved template and resource limits.
2. The server authenticates the user and validates the request.
3. The server creates a named volume and a restricted container through Dockerode.
4. The client receives a safe environment view, never raw Docker access.

### Interactive terminal

1. The browser lists labs from `GET /api/environments` and lets the user select a running lab. The xterm.js panel owns the connection state and terminal resize events.
2. The browser connects to `/api/terminal/:id`. The server resolves the OSHub ID with `findEnvironmentContainer(id)`, checks the container state and approved template, then starts the matching program: Python opens `>>>`, Node.js opens `>`, and Ubuntu, Debian, and Arch open Bash.
3. The server creates an interactive Docker `exec` session with a TTY, bridges data, and applies terminal resize messages. Docker credentials and internal container IDs remain server-side.
4. Closing the browser connection closes only the exec stream. It does not stop, restart, or delete the lab. Missing or stopped labs return a structured terminal error; a process exit returns its exit code when available.

The live endpoint uses JSON text frames:

| Direction         | Message  | Payload                                            |
| ----------------- | -------- | -------------------------------------------------- |
| Server to browser | `ready`  | Session is attached and accepts input              |
| Browser to server | `input`  | `data` typed by the user                           |
| Browser to server | `resize` | terminal `cols` and `rows`                         |
| Server to browser | `output` | `data` from the terminal stream                    |
| Server to browser | `error`  | stable error `code` and display-safe `message`     |
| Server to browser | `exit`   | optional process `code` when the exec session ends |

The route is loopback-only during development. Before remote access, authenticate both the HTTP environment lookup and WebSocket upgrade and verify environment ownership. Acceptance checks cover typing/output, resize, disconnect, errors, and the Python `print("Hello, world!")` and Node.js `console.log("Hello World")` expressions directly at their prompts. Leaving either session must leave its lab running.

### Terminal activity and idle shutdown

The terminal module exposes `onTerminalActivity(event)` as an injectable callback; it does not depend on the automation module. Events contain the OSHub `labId`, a server-generated Unix timestamp in milliseconds, and a reason (`session_opened` or `terminal_input`). A successful terminal session emits `session_opened` immediately. Non-empty user input emits `terminal_input` no more than once every 12 seconds per lab, using an injectable clock for deterministic tests.

Terminal output, resize messages, WebSocket heartbeats, and close/disconnect events do not count as activity. The existing `.env.example` sets `OSHUB_INACTIVITY_TIMEOUT_MINUTES=30`, within the agreed 15–30 minute range; values down to 1 minute are accepted for quick manual tests. The automation module in `server/modules/automation/` consumes the callback in `server/index.ts`, checks running labs once a minute, and stops expired labs through Docker's stop operation. Activity timestamps are kept in memory and are not part of the terminal module.

### Lab monitoring

The selected running lab opens a read-only WebSocket at `/api/monitoring/:id`. The server uses the same label-based lookup as the lifecycle API and reads sequential, non-streaming Docker stats snapshots with a two-second pause between requests. It sends a JSON `sample` with a Unix timestamp in milliseconds, CPU usage in cores, RAM working set in MiB, and the cgroup PID count (processes and threads). Unavailable measurements are `null`. The socket sends `stopped`, `missing`, or `error` and closes when sampling cannot continue. The terminal and monitoring routes share the loopback WebSocket upgrade checks.

The client keeps up to 30 samples per selected running lab and displays the configured CPU, RAM, and PID limits from the lifecycle API.

### Lab files and backups

Each lab mounts its own named volume, `oshub-<id>-files`, at `/tmp`, the lab's home and working directory. Docker copies the image's `/tmp` permissions into the new volume, so the unprivileged lab user (UID 1000) can write to it without any host bind mount. The volume survives container replacement and is deleted with the lab.

Backups use Docker's archive API: the server copies `/tmp` out of the container as a tar archive into the ignored `backups/` folder and copies it back to restore. Restore accepts only existing backups of the same lab, which prevents path traversal. Backups stay on the server and are never exposed to lab containers.

## Team module boundaries

| Student                | Primary server module                              | Primary client area     | Shared contract                       |
| ---------------------- | -------------------------------------------------- | ----------------------- | ------------------------------------- |
| 1 – Environments       | `modules/environments`                             | `features/environments` | Environment DTOs and lifecycle states |
| 2 – Terminal           | `modules/terminal`                                 | `features/terminal`     | WebSocket terminal messages           |
| 3 – Monitoring         | `modules/monitoring`                               | `features/monitoring`   | Metrics, processes, limits            |
| 4 – Automation/storage | `modules/automation`, `modules/storage`, templates | Backup/template UI      | Activity, backup, template types      |

Authentication and authorization affect every module and should be reviewed by the whole team before remote access is enabled.

## Deployment direction

During local development, Vite serves the client and Express handles API and terminal connections on loopback. The intended deployment is on Linux home server: a single Docker image will build the React frontend and serve its static files, API, and WebSockets through Express on the same origin.

The existing `compose.yaml` provides a loopback-bound deployment scaffold and mounts the Docker socket into the OSHub service. It is not yet runnable as a complete deployment image because the repository has no `Dockerfile`, and Express does not currently serve the built React `client/dist` files. No Dockerfile exists in Git history, so this is a missing deployment file rather than a deleted one.

Authentication and ownership checks are not implemented yet. Before exposing the app remotely, add those pieces, serve production static files from Express or a suitable proxy, verify the lab restrictions, and configure an HTTPS reverse proxy that supports WebSocket upgrades. The trusted application service alone mounts the Docker socket, which grants powerful host access. Keep that socket off the network and out of lab containers.
