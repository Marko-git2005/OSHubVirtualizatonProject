# OSHub repository guide

OSHub is a four-student Virtualization and Containers course project. Keep the implementation and explanations small enough for the team to understand and present. Use one root npm manifest and lockfile.

## Current project

- The hosted application is available at `https://oshub.villadiva.mk/`. The public HTTPS ingress and host configuration are managed outside this repository.
- `client/` is the React/Vite application with Supabase email/password auth, lab controls, xterm.js terminal, monitoring, and backup UI. In production, Express serves the built client and API from one origin.
- `server/app.ts` registers health, auth, WebSocket-ticket, environment, and backup routes. `server/index.ts` starts HTTP/WebSocket handling and idle shutdown; `server/config.ts` reads the host, port, and idle timeout.
- Supabase Auth verifies Bearer tokens. PostgreSQL records lab ownership and related app data. Lifecycle and backup routes enforce ownership; terminal and monitoring WebSockets require 30-second, single-use, scope-bound tickets. Do not add an admin or ownership bypass without an explicit design review.
- `server/templates/catalog.ts` defines Ubuntu, Python, Node.js, Java, Debian, and Arch. Labs run with configured CPU, memory, and PID limits, dropped capabilities, no host mounts, and networking disabled. Each lab's `/tmp` is stored in its `oshub-<id>-files` volume.
- Backups are stored in the ignored `backups/` directory. Idle shutdown stops labs after the configured inactivity timeout (30 minutes by default); activity state is in memory.
- The production Docker image packages the client and server. Compose runs as non-root with a read-only root filesystem and dropped capabilities, mounting only the backup directory and Docker socket. `OSHUB_DOCKER_GID` grants access to the socket group. The public ingress forwards to the loopback-bound host service; never expose the Docker socket or app container directly to the internet.

## Development and verification

- Run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build` from the repository root.
- For local development, configure `.env` from `.env.example`, then run `npm run dev` and `npm run dev:client` in separate terminals. The UI is at `http://localhost:5173/`; the health endpoint is `http://localhost:3001/api/health`.
- Use the authenticated React UI for user-facing lifecycle verification. Older test pages and smoke scripts may exercise modules directly and do not replace authenticated end-to-end checks.
- Review `docs/architecture.md`, `docs/development-journal.md`, and `docs/git-workflow.md` when changing architecture, recording stage work, or coordinating shared interfaces.
- Never use the hosted production app for destructive tests unless explicitly requested. Prefer a local Docker-backed setup and test account.

## Collaboration and security

- Keep changes focused, use agreed API contracts, and wait for team review before expanding into unrelated stages.
- **Dona (`dona`)** owns terminal/WebSocket work and `client/src/TerminalApp.tsx`. **Bojan (`bojan`)** owns monitoring. **Genta (`genta`)** owns templates, automation, and storage. Coordinate shared auth, ownership, and deployment changes with the team.
- Use OSHub in prose, `oshub` for technical identifiers, and `OSHUB_` for project environment variables. Never commit secrets, local `.env`, or backups.
- Keep the Docker socket private and outside lab containers. Use only approved images; do not enable privileged mode or host bind mounts. Preserve CPU, memory, process, network, authentication, and ownership restrictions.
