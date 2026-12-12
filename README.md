# OSHub – Virtual Linux Laboratory

OSHub is a university project for creating and managing isolated Linux laboratory environments in Docker containers. The project is being built incrementally so every team member can explain and defend the implementation. The finished whole server will be hosted on Linux home server. See [the architecture](docs/architecture.md) for the component and deployment design.

## Local API and browser terminal

OSHub has a local TypeScript Express API, a Docker-backed environment lifecycle, and a React/xterm.js browser terminal. The client and server use one root `package.json` and lockfile. See `AGENTS.md` for the shared agent handoff.

Supabase provides verified email/password identities and PostgreSQL ownership records. Express validates the authenticated identity and ownership before every Docker operation. Terminal and monitoring WebSockets require short-lived, single-use tickets issued by Express after the same checks.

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
supabase/        PostgreSQL schema and security migrations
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

Open `http://127.0.0.1:5173/` and register or sign in. The protected command deck can create a lab from an approved template, start it, open its terminal, then stop or delete it. Restart is available for running labs; deletion requires a stopped lab and confirmation. Email ownership verification and self-service password recovery are intentionally disabled for this course deployment.

In a third terminal, the API health check is:

```bash
curl -i http://127.0.0.1:3001/api/health
```

Expect HTTP 200 and `{"status":"ok","service":"oshub"}`. Stop the development server with Ctrl+C. To run the compiled backend, use `npm start` after `npm run build`. The production Compose profile builds and runs the complete same-origin application.

## Configuration

Copy `.env.example` to `.env` for local development. Never commit `.env`, backups, credentials, or tokens.

OSHub settings use the `OSHUB_` prefix. `NODE_ENV` is the standard Node.js ecosystem setting.

The browser receives only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Express uses the matching `OSHUB_SUPABASE_URL` and publishable key to verify identities, and keeps `OSHUB_SUPABASE_SECRET_KEY` server-only. Never create a `VITE_` variable containing the secret key.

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
8. Supabase authentication, ownership, and security hardening (implemented and verified)
9. Hacker-workstation redesign (implemented)
10. Production container packaging (implemented and locally verified)
11. Home-server and Cloudflare Tunnel deployment (guided deployment remaining)

## Home-server deployment target

The finished system runs on a Linux home server as one Docker Compose service. The production image packages the built React frontend and the Express API, terminal WebSockets, monitoring WebSockets, and Docker integration together.

The Compose service binds a configurable host loopback port to Express, runs as a non-root user on a read-only filesystem, and mounts the Docker socket plus the backup directory. Set `OSHUB_DOCKER_GID` to the socket's numeric group on the host. Cloudflare Tunnel will connect the public HTTPS origin `oshub.villadiva.mk` to this loopback service without opening a router port.
