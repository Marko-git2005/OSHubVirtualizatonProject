# OSHub – Virtual Linux Laboratory

OSHub is a university project for creating and managing isolated Linux laboratory environments in Docker containers. The project is being built incrementally so every team member can explain and defend the implementation.

## Stage 3 ready for review

OSHub now has a local TypeScript Express server with a health endpoint. The client and server use one root `package.json` and lockfile. See `AGENTS.md` for the shared agent handoff.

The local lifecycle API creates, lists, starts, stops, restarts, and deletes Ubuntu labs. See [backend setup and commands](server/README.md) for the local Docker smoke test.

## Prerequisites

- Linux host (Ubuntu or Debian recommended)
- Git
- Node.js 22 LTS or newer and npm
- Docker Engine with the Compose plugin
- A non-root user allowed to use Docker locally

> Docker group membership is effectively root-level host access. Only trusted developers should receive it.

## Repository layout

```text
client/          React browser application
server/          Express API, WebSocket server, and Docker integration
  templates/     Approved environment definitions
package.json     Dependencies and scripts for the entire project
compose.yaml     Home-server deployment scaffold
docs/
  architecture.md
  development-journal.md
  git-workflow.md
data/            Local SQLite data (ignored by Git)
backups/         Local backup output (ignored by Git)
```

## Quick verification

```bash
node --version
npm --version
docker --version
docker compose version
npm ci
npm run typecheck
npm run build
docker compose --profile deployment config --quiet
```

Run `npm run dev` from the repository root. In a second terminal run:

```bash
curl -i http://127.0.0.1:3001/api/health
```

Expect HTTP 200 and `{"status":"ok","service":"oshub"}`. Stop the development server with Ctrl+C. To run the compiled backend, use `npm start` after `npm run build`. The Compose profile remains a scaffold until the Dockerfile is added.

## Configuration

Copy `.env.example` to `.env` for local development. Never commit `.env`, database files, backups, credentials, or tokens.

OSHub settings use the `OSHUB_` prefix. `NODE_ENV` is the standard Node.js ecosystem setting. The default SQLite filename is `oshub.sqlite`.

The backend listens on `127.0.0.1` and defaults to port 3001. If the port is taken, set `OSHUB_SERVER_PORT=3002` in `.env` and use port 3002 in curl. If curl reports connection refused, check that the server is running and that the port matches its startup message.

## Planned stages

1. Architecture and project setup
2. Local Express backend foundation
3. Ubuntu container lifecycle with CPU, memory, process, and network restrictions (ready for review)
4. Minimal environment management UI
5. Interactive terminal and first end-to-end local demo
6. SQLite metadata and resource monitoring
7. Persistent files, inactivity automation, backup and restore, and additional templates
8. Authentication, ownership, security hardening, and home-server deployment

The home-server build will package the React frontend and Express backend in one Compose service. The service initially binds to loopback. Enable remote access through an HTTPS reverse proxy after authentication, ownership checks, and verified container isolation are in place.

