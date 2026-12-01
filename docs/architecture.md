# Proposed architecture

## First demo

One local user creates an Ubuntu environment, opens its browser terminal, runs a command, then stops and deletes the container. Express tracks demo environments in memory. Restarting it clears that list, so the lifecycle stage will need a way to identify and clean up DevLab containers after a restart. SQLite and named lab volumes come after the first demo.

CPU, memory, process, and network restrictions apply from the first container. Start labs with networking disabled and use the local Docker socket for terminal access.

## Target system overview

```text
Browser (React + xterm.js + Recharts)
             |
       HTTP + WebSocket
             |
Node.js server (Express, authentication, ownership checks)
     |               |                 |
  SQLite         Dockerode       Terminal sessions
 metadata       Docker socket     Docker exec streams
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

### SQLite

SQLite stores users, environment metadata, ownership, configuration, activity timestamps, and backup records. Docker remains the source of truth for a container's actual runtime state, so the server reconciles database records with Docker.

### Docker Engine

Dockerode talks to the local Docker Engine through `/var/run/docker.sock`. That socket is mounted only into the trusted DevLab server container during deployment. It is never exposed through a network port and is never mounted into lab containers.

Each lab environment uses:

- one unprivileged container from a predefined trusted image;
- a named volume for persistent user files;
- explicit CPU, memory, and process (`pids`) limits;
- dropped Linux capabilities and `no-new-privileges`;
- no host bind mounts, privileged mode, or Docker socket;
- networking disabled by default to block access to host and LAN services.

## Virtualization concepts

A virtual machine emulates hardware and runs its own kernel. A Docker container instead shares the Linux host kernel while isolating processes with namespaces. Control groups (cgroups) account for and limit CPU, memory, and process use. Container images are immutable templates; containers are runtime instances; volumes preserve selected data after a container is deleted.

Containers are lighter than virtual machines, but sharing the host kernel means container isolation is not the same security boundary as a VM. DevLab therefore treats every terminal user as untrusted, applies several Docker restrictions, and keeps host interfaces inaccessible.

## Request flows after authentication and storage are added

### Environment creation

1. The client selects an approved template and resource limits.
2. The server authenticates the user and validates the request.
3. The server creates a named volume and a restricted container through Dockerode.
4. The server saves ownership and metadata in SQLite.
5. The client receives a safe environment view, never raw Docker access.

### Interactive terminal

1. The authenticated browser opens a WebSocket for an owned environment.
2. The server starts a Docker `exec` session with a pseudo-terminal.
3. Input, output, and resize messages pass through the server.
4. Disconnects close the exec stream but do not delete persistent data.

## Team module boundaries

| Student | Primary server module | Primary client area | Shared contract |
| --- | --- | --- | --- |
| 1 – Environments | `modules/environments` | `features/environments` | Environment DTOs and lifecycle states |
| 2 – Terminal | `modules/terminal` | `features/terminal` | WebSocket terminal messages |
| 3 – Monitoring | `modules/monitoring` | `features/monitoring` | Metrics, processes, limits |
| 4 – Automation/storage | `modules/automation`, `modules/storage`, templates | Backup/template UI | Activity, backup, template types |

Authentication and authorization affect every module and should be reviewed by the whole team before remote access is enabled.

## Deployment direction

During local development, Vite serves the client and Express handles API and terminal connections on loopback. On the Ubuntu or Debian home server, a single Docker image will build the React frontend and serve its static files, API, and WebSockets through Express on the same origin. Compose will publish that service on host loopback and use a named volume for SQLite once storage is added.

The trusted application service alone mounts the Docker socket, which grants powerful host access. Keep that socket off the network and out of lab containers. Before exposing the app remotely, verify the lab restrictions, add authentication and environment ownership checks to HTTP and WebSocket routes, and configure an HTTPS reverse proxy that supports WebSocket upgrades.

