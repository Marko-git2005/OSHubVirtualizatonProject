# OSHub server

The TypeScript Express backend starts in `index.ts`. It reads the local port in `config.ts` and registers `GET /api/health` in `app.ts`. Run the npm commands from the repository root.

## Stage 3 Ubuntu lifecycle

Start Docker, confirm your local user can run `docker info`, and preload the approved image with `docker pull ubuntu:24.04`. Run `npm run dev`, then use a second terminal.

```bash
curl -i -X POST http://127.0.0.1:3001/api/environments \
  -H 'Content-Type: application/json' -d '{"template":"ubuntu"}'
curl -i http://127.0.0.1:3001/api/environments
LAB=http://127.0.0.1:3001/api/environments/REPLACE_WITH_ID
curl -i -X POST "$LAB/start"
curl -i http://127.0.0.1:3001/api/environments
curl -i -X POST "$LAB/restart"
curl -i http://127.0.0.1:3001/api/environments
curl -i -X POST "$LAB/stop"
curl -i http://127.0.0.1:3001/api/environments
curl -i -X DELETE "$LAB"
```

Creation returns HTTP 201 and a record with `id`, `template`, `status`, and `limits` (`cpuCores`, `memoryMiB`, and `pids`). Substitute the returned ID in the `LAB` URL. Creation leaves the lab in `created` state. Start runs its configured process and listing shows `running`. Restart runs the process again in the same container, keeping the OSHub ID. Stop ends the process and listing shows `exited`. Start, stop, restart, and delete return HTTP 204 on success. Repeated start or stop calls also return 204. Unknown IDs return 404, and a running lab must be stopped before deletion.

Docker labels connect an OSHub ID to its container. The list reads those labels and Docker's current state on each request, so restarting Express preserves the list. Backend modules can use `findEnvironmentContainer` for lookup by OSHub ID. The local API currently assumes a single trusted development user.

If Docker returns a permission or daemon error, check `docker info` with the same user that runs npm. If the Ubuntu image is missing, preload it with the pull command above.

Planned modules: `environments`, `terminal`, `monitoring`, `automation`, `storage`, `templates`, and `auth`.

Dependencies and npm scripts live in the root manifest. Approved images are defined in `server/templates/`.

