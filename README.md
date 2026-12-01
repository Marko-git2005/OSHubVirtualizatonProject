# DevLab – Virtual Linux Laboratory

DevLab is a university project for creating and managing isolated Linux laboratory environments in Docker containers. The project is being built incrementally so every team member can explain and defend the implementation.

## Stage 1 status

The scaffold uses a single root `package.json` and lockfile. The client and server are source folders in the same repository. Feature implementation begins after Stage 1 approval.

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
docker compose --profile deployment config --quiet
```

These checks validate the dependency lockfile and Compose model. The Dockerfile and application entry points are added in later stages, when runtime checks become possible.

## Configuration

Copy `.env.example` to `.env` for local development. Never commit `.env`, database files, backups, credentials, or tokens.

## Planned stages

1. Architecture and project setup (current)
2. Local Express backend foundation
3. Ubuntu container lifecycle with CPU, memory, process, and network restrictions
4. Minimal environment management UI
5. Interactive terminal and first end-to-end local demo
6. SQLite metadata and resource monitoring
7. Persistent files, inactivity automation, backup and restore, and additional templates
8. Authentication, ownership, security hardening, and home-server deployment

The home-server build will package the React frontend and Express backend in one Compose service. The service initially binds to loopback. Enable remote access through an HTTPS reverse proxy after authentication, ownership checks, and verified container isolation are in place.

