# OSHub – Virtual Linux Laboratory

OSHub is a university project for creating and managing isolated Linux laboratory environments in Docker containers. The project is being built incrementally so every team member can explain and defend the implementation. The finished whole server will be hosted on Linux home server. See [the architecture](docs/architecture.md) for the component and deployment design.

## Local API and browser terminal

OSHub has a local TypeScript Express API, a Docker-backed environment lifecycle, and a React/xterm.js browser terminal. The client and server use one root `package.json` and lockfile. See `AGENTS.md` for the shared agent handoff.

The lifecycle API creates, lists, starts, stops, restarts, and deletes approved labs. See [backend setup and commands](server/README.md) for the Docker smoke test.

Select a running lab to see its CPU and RAM history and current process/thread count in **Lab monitoring**. The panel also shows the configured limits.

Labs keep their files in a Docker named volume and can be backed up and restored from the **Backups** panel. Running labs with no terminal activity for 30 minutes (by default) are stopped automatically. The approved templates are Ubuntu, Python, Node.js, Java, Debian, and Arch.

## Prerequisites

- Linux host (Ubuntu or Debian recommended)
- Git
- Node.js 22 LTS or newer and npm
- Docker Engine with the Compose plugin
- A non-root user allowed to use Docker locally

> Docker group membership is effectively root-level host access. Only trusted developers should receive it.

## Repository layout

```text
client/          React/Vite browser terminal
server/          Express API, WebSocket server, and Docker integration
  templates/     Approved environment definitions
package.json     Dependencies and scripts for the entire project
compose.yaml     Home-server deployment scaffold
docs/
  architecture.md
  development-journal.md
  git-workflow.md
data/            Reserved for future SQLite data (ignored by Git)
backups/         Local backup output (ignored by Git)
```

## Quick verification

```bash
node --version
npm --version
docker --version
docker compose version
npm ci
npm test
npm run typecheck
npm run build
docker compose --profile deployment config --quiet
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

Expect HTTP 200 and `{"status":"ok","service":"oshub"}`. Stop the development server with Ctrl+C. To run the compiled backend, use `npm start` after `npm run build`. The Compose profile remains a scaffold until the Dockerfile is added.

## Configuration

Copy `.env.example` to `.env` for local development. Never commit `.env`, backups, credentials, or tokens.

OSHub settings use the `OSHUB_` prefix. `NODE_ENV` is the standard Node.js ecosystem setting.

The backend listens on `127.0.0.1` and defaults to port 3001; the Vite proxy follows `OSHUB_SERVER_PORT`. The client defaults to port 5173 and follows `OSHUB_CLIENT_PORT`. If a port is taken, change the matching value in `.env`. If curl reports connection refused, check that the server is running and that the port matches its startup message.

Docker access defaults to Docker Desktop's Linux engine named pipe on Windows and `/var/run/docker.sock` on Unix. For Docker Desktop on Linux, set `OSHUB_DOCKER_SOCKET_PATH` in `.env` to the absolute path of its user socket, commonly `/home/<user>/.docker/desktop/docker.sock`.

## Planned stages

1. Architecture and project setup
2. Local Express backend foundation
3. Ubuntu container lifecycle with CPU, memory, process, and network restrictions (ready for review)
4. Minimal environment management UI (implemented)
5. Interactive terminal and first end-to-end local demo (implemented and locally verified)
6. Resource monitoring (implemented)
7. Persistent files, inactivity automation, backup and restore, and additional templates (implemented and locally verified)
8. Authentication, ownership, security hardening, and home-server deployment

## Home-server deployment target

The finished system is intended to run on Linux home server as one Docker Compose service. The deployment image will package the built React frontend and the Express API, terminal WebSockets, monitoring WebSockets, and Docker integration together.

The Compose service is currently a deployment scaffold: it binds host loopback port 8080 to the server, mounts the Docker socket, and reserves storage for application data. The application remains loopback-only today. Before remote users can access it, the project needs authentication and ownership checks, production static-file serving, an HTTPS reverse proxy with WebSocket support, and verified container isolation.
