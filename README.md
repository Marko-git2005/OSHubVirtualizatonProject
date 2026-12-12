# OSHub – Virtual Linux Laboratory

OSHub is a university project for creating and managing isolated Linux laboratory environments in Docker containers. The project is being built incrementally so every team member can explain and defend the implementation. See [the architecture](docs/architecture.md) for component relationships and virtualization concepts.

## Local API and browser terminal

OSHub has a local TypeScript Express API, a Docker-backed environment lifecycle, and a React/xterm.js browser terminal. The client and server use one root `package.json` and lockfile. See `AGENTS.md` for the shared agent handoff.

The lifecycle API creates, lists, starts, stops, restarts, and deletes approved labs. See [backend setup and commands](server/README.md) for the Docker smoke test.

Select a running lab to see its CPU and RAM history and current process/thread count in **Lab monitoring**. The panel also shows the configured limits.

Labs keep their files in a Docker named volume and can be backed up and restored from the **Backups** panel. Running labs with no terminal activity for 30 minutes (by default) are stopped automatically. The approved templates are Ubuntu, Python, Node.js, Java, Debian, and Arch.

## Prerequisites

- Linux host (Ubuntu or Debian recommended)
- Git
- Node.js 22 LTS or newer and npm
- Docker Engine
- A non-root user allowed to use Docker locally

> Docker group membership is effectively root-level host access. Only trusted developers should receive it.

## Repository layout

```text
client/          React/Vite dashboard and browser terminal
server/          Express API, WebSocket server, and Docker integration
  templates/     Approved environment definitions
package.json     Dependencies and scripts for the entire project
docs/
  architecture.md
  development-journal.md
  git-workflow.md
backups/         Local backup output (ignored by Git)
```

## Quick verification

```bash
node --version
npm --version
docker --version
npm ci
npm test
npm run typecheck
npm run build
node server/modules/environments/smoke.mjs
node server/modules/monitoring/smoke.mjs
node server/modules/storage/smoke.mjs
```

Run the API and browser client in separate terminals from the repository root:

```bash
npm run dev
npm run dev:client
```

Open `http://127.0.0.1:5173/`. The main page can create a lab from an approved template, start it, open its terminal, then stop or delete it. Restart is also available for running labs; deletion requires a stopped lab and confirmation. The [local lifecycle tester](http://127.0.0.1:3001/api/environments/test) remains available for API checks.

In a third terminal, the API health check is:

```bash
curl -i http://127.0.0.1:3001/api/health
```

Expect HTTP 200 and `{"status":"ok","service":"oshub"}`. Stop the development server with Ctrl+C. To run the compiled backend, use `npm start` after `npm run build`. The build may report a Vite bundle-size warning.

## Configuration

Copy `.env.example` to `.env` for local development. Never commit `.env`, backups, credentials, or tokens.

OSHub settings use the `OSHUB_` prefix. `NODE_ENV` is the standard Node.js ecosystem setting.

The backend listens on `127.0.0.1` and defaults to port 3001; the Vite proxy follows `OSHUB_SERVER_PORT`. The client defaults to port 5173 and follows `OSHUB_CLIENT_PORT`. If a port is taken, change the matching value in `.env`. If curl reports connection refused, check that the server is running and that the port matches its startup message.

Docker access defaults to Docker Desktop's Linux engine named pipe on Windows and `/var/run/docker.sock` on Unix. For Docker Desktop on Linux, set `OSHUB_DOCKER_SOCKET_PATH` in `.env` to the absolute path of its user socket, commonly `/home/<user>/.docker/desktop/docker.sock`.

Set `OSHUB_INACTIVITY_TIMEOUT_MINUTES` to change the idle timeout. It defaults to 30 minutes and accepts whole-minute values from 1 to 1440. Terminal session openings count as activity immediately; non-empty terminal input counts at most once every 12 seconds per lab. Terminal output, resize, heartbeat, and close events do not count.

## Lab storage and backups

Each lab mounts a Docker named volume at `/tmp`, the lab's home and working directory. The volume is named `oshub-<id>-files`, survives container replacement, and is removed with the lab. No host directory is mounted into a lab.

The **Backups** panel lists and creates `/tmp` backups. A backup is stored as a tar archive in the ignored `backups/` folder. Restore copies the archive back into `/tmp`, replacing files with the same names while keeping newer files. Restore is restricted to existing backups for the selected lab.

## Project status

OSHub is a complete local laboratory environment for the course project. It includes the Docker-backed lifecycle, browser terminal, resource monitoring, persistent lab storage, idle shutdown, backups, and all approved templates.
