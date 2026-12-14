# OSHub - Virtual Linux Laboratory

OSHub is a university project for creating and managing isolated Linux lab environments in Docker containers. The hosted application is available at [oshub.villadiva.mk](https://oshub.villadiva.mk/). Sign in or create an account to manage your labs.

## Hosted application

The public HTTPS site is the production OSHub application, not a separate demo page. It provides account sign-in and registration, lab lifecycle controls, a browser terminal, live resource monitoring, and per-lab backups. Labs are Docker containers managed by the server; they are not created on the visitor's device.

The browser uses Supabase Auth for email/password identities. Express validates access tokens and checks database ownership before allowing lab or backup operations. Terminal and monitoring connections use short-lived, single-use tickets issued only after authorization. The deployed service is packaged as one application serving the frontend, API, and WebSockets on the same origin. The public domain is routed to the host deployment; the app's Docker service is not exposed directly as a public container port.

## What OSHub does

- Create, list, start, stop, restart, and delete labs from approved templates: Ubuntu, Python, Node.js, Java, Debian, and Arch.
- Open an interactive xterm.js terminal in a running lab.
- View CPU, memory, and process/thread usage alongside the configured resource limits.
- Preserve lab files in a Docker named volume and create or restore backups from the **Backups** panel.
- Stop running labs after a configurable period without terminal activity (30 minutes by default).

Labs run with CPU, memory, and process limits, dropped Linux capabilities, and networking disabled. They do not receive host bind mounts or access to the Docker socket. Container isolation shares the host Linux kernel and is not equivalent to a virtual machine.

## Architecture

The production Docker image serves the built React client and TypeScript Express API from one origin. Express handles authenticated REST operations and terminal/monitoring WebSockets, and uses Docker Engine to manage restricted lab containers. Supabase Auth verifies identities; PostgreSQL stores profiles, lab ownership, and related application records. The browser never receives Docker credentials or direct Docker access.

For deployment, Compose runs the service as a non-root user with a read-only root filesystem, dropped capabilities, and access only to the Docker socket and the server-side backup directory. The host publishes the service on a loopback port for the configured HTTPS ingress. The live public entry point is [https://oshub.villadiva.mk/](https://oshub.villadiva.mk/); the ingress is configured on the host and is not part of this repository. See [the architecture](docs/architecture.md) for request flows and security boundaries.

## Prerequisites

- Linux host (Ubuntu or Debian recommended) for local Docker-backed development
- Git
- Node.js 22 or newer and npm
- Docker Engine with the Compose plugin
- A non-root user allowed to use Docker locally

> Docker group membership is effectively root-level host access. Only trusted developers should receive it.

## Repository layout

```text
client/          React/Vite browser application and xterm.js terminal
server/          Express API, WebSocket server, and Docker integration
  templates/     Approved environment definitions
supabase/        PostgreSQL schema and security migrations
package.json     Dependencies and scripts for the entire project
compose.yaml     Production deployment service
Dockerfile       Multi-stage production image
docs/            Architecture, development journal, and Git workflow
backups/         Server-side backup output (ignored by Git)
```

## Local development

Copy `.env.example` to `.env`, then set the Supabase project URL and keys for both the browser (`VITE_` variables) and server (`OSHUB_` variables). Never commit `.env`, backups, credentials, or tokens. The Supabase publishable key may be included in the browser build; keep `OSHUB_SUPABASE_SECRET_KEY` server-only.

Install and verify from the repository root:

```bash
npm ci
npm test
npm run typecheck
npm run build
```

For a Compose configuration check, create `.env` first and run:

```bash
docker compose --profile deployment config --quiet
```

Run the API and Vite client in separate terminals:

```bash
npm run dev
npm run dev:client
```

Open `http://localhost:5173/` and register or sign in. The command deck can create a lab from an approved template, start it, open its terminal, then stop or delete it. Restart is available for running labs; deletion requires a stopped lab and confirmation. Password recovery is not currently implemented in the client. Whether account confirmation is required is controlled by the Supabase project's Auth settings.

The API health check is `curl -i http://localhost:3001/api/health`; expect HTTP 200 and `{"status":"ok","service":"oshub"}`. Stop the development servers with Ctrl+C. To run the compiled backend, use `npm start` after `npm run build`.

## Configuration

OSHub-specific settings use the `OSHUB_` prefix. `NODE_ENV` is the standard Node.js setting. The development API defaults to port 3001 and binds to loopback; the Vite client defaults to port 5173. Configure these with `OSHUB_SERVER_PORT` and `OSHUB_CLIENT_PORT`.

Docker access defaults to Docker Desktop's Linux engine named pipe on Windows and `/var/run/docker.sock` on Unix. Set `OSHUB_DOCKER_SOCKET_PATH` to override the endpoint. For Docker Desktop on Linux, this is commonly `/home/<user>/.docker/desktop/docker.sock`.

The production Compose service listens inside the container on port 3001 and maps to the configurable host port `OSHUB_HOST_PORT` (default 8080). Set `OSHUB_DOCKER_GID` to the numeric group ID of the host Docker socket. The service uses `OSHUB_SERVER_HOST=0.0.0.0` only inside the container so Compose can reach it; its published host port is loopback-only. The hosted HTTPS ingress forwards requests for the public domain to this service without exposing the Docker socket or opening a direct public application port.

## Project status

Architecture, local API, restricted Docker lifecycle, browser terminal, monitoring, storage and backups, idle shutdown, Supabase authentication and ownership, and production container packaging are implemented. The application is hosted at [oshub.villadiva.mk](https://oshub.villadiva.mk/). Deployment ingress and host configuration are managed outside this repository.
