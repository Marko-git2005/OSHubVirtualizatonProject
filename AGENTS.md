# OSHub repository guide

OSHub is a four-student Virtualization and Containers course project. Use one root npm manifest and lockfile. Keep code small enough for the team to explain live.

## Current state

- Stage 1 established the repository layout, OSHub naming, architecture, Git workflow, and Compose scaffold.
- Stage 2 adds a TypeScript Express API with `GET /api/health` and local configuration. Run `npm ci`, `npm run typecheck`, and `npm run build` from the repository root. Use `npm run dev` and `curl -i http://127.0.0.1:3001/api/health` for a smoke check.
- `server/app.ts` defines routes, `server/index.ts` starts the app, and `server/config.ts` reads the port. `client/` and `server/templates/` are placeholders.
- Stage 3 on `marko` supports creating, listing, starting, stopping, restarting, and deleting Ubuntu labs through `/api/environments`. See `server/README.md` for the API and local Docker setup. Other backend modules can use `findEnvironmentContainer(id)` to resolve an OSHub lab.
- The Compose deployment profile is configuration-only until its Dockerfile exists. The backend talks to the local Docker socket and has no SQLite dependency.

## Stage boundaries and collaboration

- Work on the requested stage and wait for team approval before starting the next one. Stage 3 is local Ubuntu environment lifecycle management. See `README.md` for the full roadmap.
- Keep one shared `AGENTS.md` at the repository root. Update its current-state notes and append to `docs/development-journal.md` as stages land. Record commands, verification results, and AI assistance.
- Use focused branches and agree on API contracts where work overlaps. Team assignments are in `docs/architecture.md` and branch conventions are in `docs/git-workflow.md`.
- Use OSHub in prose, `oshub` for technical identifiers, and `OSHUB_` for project environment variables. Keep secrets, SQLite data, and backups out of Git.
- Keep development loopback-only. Before enabling remote access, implement authentication and ownership checks. Keep the Docker socket private and outside lab containers. Use approved images, no privileged mode or host bind mounts, and enforce CPU, memory, process, and network restrictions from the first lab.
