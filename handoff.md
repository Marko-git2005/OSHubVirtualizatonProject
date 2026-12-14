# OSHub team handoff

OSHub is a hosted virtual Linux lab application for the IVCS course. The public application is at [https://oshub.villadiva.mk/](https://oshub.villadiva.mk/). See [README.md](README.md) for user-facing project and development information, [AGENTS.md](AGENTS.md) for repository guidance, [the architecture](docs/architecture.md) for request and deployment flows, and [the development journal](docs/development-journal.md) for implementation history.

## Current implementation

- The React client supports Supabase email/password sign-in, lab lifecycle controls, xterm.js terminals, monitoring, and backups.
- Express serves the built client and API from one origin in production. Supabase verifies Bearer tokens; PostgreSQL stores lab ownership and related application data.
- Environment lifecycle and backup operations check ownership. Terminal and monitoring WebSockets use 30-second, single-use, scope-bound tickets.
- Labs use approved images, CPU/memory/PID limits, dropped capabilities, no host mounts, and disabled networking. The server alone can access Docker.
- The production image runs as non-root with a read-only root filesystem. The public ingress and host configuration are managed outside this repository.

## Local verification

Use a local Docker-backed setup and a test account; do not perform destructive tests against the hosted application unless explicitly requested. From the repository root, configure `.env` using `.env.example`, then run:

```bash
npm ci
npm test
npm run typecheck
npm run build
```

For interactive testing, run the API and Vite client in separate terminals with `npm run dev` and `npm run dev:client`. Open `http://localhost:5173/`, register or sign in, and use the authenticated UI. The API health check is `http://localhost:3001/api/health`. Legacy smoke scripts can still help test individual modules but do not replace authenticated UI checks.

## Team ownership

- **Dona (`dona`)** owns terminal/WebSocket work and `client/src/TerminalApp.tsx`.
- **Bojan (`bojan`)** owns monitoring in `server/modules/monitoring/` and `client/src/features/monitoring/`.
- **Genta (`genta`)** owns templates, automation, and storage.
- Coordinate changes to shared authentication, ownership, deployment, or API contracts with the team.

Keep the Docker socket private and outside lab containers. Do not enable privileged mode, host bind mounts, or lab networking, and preserve authentication, ownership, CPU, memory, and process restrictions. Never commit `.env`, secrets, or backups.