# Development journal

This journal records architectural decisions, commands, tests, problems, and AI assistance. Team members should append a dated entry for meaningful changes.

## 2026-12-01 – Stage 1 revision

- Replaced the npm workspaces with one root manifest and lockfile. React and Express have separate source folders and use the same dependency install. The trusted template catalog moved under the server.
- Defined the first demo around one local Ubuntu environment with resource limits and networking disabled. SQLite, monitoring, and persistent lab files follow the first working terminal flow.
- Chose one Compose service for home hosting. Express will serve the built React files and handle API and WebSocket traffic. Remote access requires authentication, ownership checks, verified container isolation, and an HTTPS reverse proxy.
- AI assistance covered the scaffold changes and deployment plan. Verification covers the dependency lockfile and Compose configuration. Runtime checks begin once the application and Dockerfile exist.

## 2026-11-28 – Stage 1: architecture and repository setup

### Goal

Establish a team-friendly repository and agree on a secure architecture before implementing features.

### Decisions

- Use an npm workspace monorepo so the React client, Node server, shared types, and template definitions are versioned together.
- Keep all Docker Engine access in the trusted server.
- Use SQLite for application metadata and Docker named volumes for laboratory files.
- Build feature modules that match the four-student work division.
- Require resource limits and prohibit privileged lab containers, host mounts, and Docker socket access.
- Defer remote access until authentication and ownership enforcement exist.

### Concepts learned

- Images are reusable, immutable templates; containers are their running instances.
- Namespaces isolate processes and cgroups limit/account for resources.
- Volumes persist data independently from a container lifecycle.
- The Docker socket grants powerful control over the host and must remain private.

### Commands used

```bash
git init -b main
node --version
npm --version
docker --version
docker compose version
npm run typecheck
docker compose config
```

### Testing result

Node.js, npm, Docker Engine, Docker Compose, and Git are installed. The npm workspace and Compose configuration commands passed after adding minimal package manifests. No feature code or containers were started in this stage.

### AI-assisted development disclosure

An AI assistant helped propose the architecture, repository layout, security checklist, documentation, and initial configuration. The team reviewed the generated material and remains responsible for understanding, testing, and presenting every decision.

### Problems and resolutions

- The first workspace check reported that no npm workspaces existed because the empty directories had no package manifests. Minimal private manifests were added for each planned workspace.
- The managed development environment initially prevented Git from writing `.git`; repository initialization required permission to write protected Git metadata.

