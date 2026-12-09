# OSHub server

The TypeScript Express backend starts in `index.ts`. It reads the local port in `config.ts` and registers `GET /api/health` in `app.ts`. Run the npm commands from the repository root.

## Stage 3 lab lifecycle

With the local server running, open `http://127.0.0.1:3001/api/environments/test` for a small browser page that exercises the lifecycle API. Use the port shown at startup if yours differs. Keep this page for local testing. It is disabled when `NODE_ENV=production`.

Start a lab and expand **Local test terminal** to copy its Docker shell command. Run it in a second terminal on the Docker host. Use `id` to check the lab user and `exit` to leave the shell.

To exercise the same API automatically, run `node server/modules/environments/smoke.mjs`. It defaults to Ubuntu. For another template, pass the local base URL and template ID, for example `node server/modules/environments/smoke.mjs http://127.0.0.1:3001 python`. The test creates its own lab, checks each lifecycle state, and attempts cleanup if a check fails.

Start Docker, confirm your local user can run `docker info`, and pull the template image you plan to use. Set `OSHUB_DOCKER_SOCKET_PATH` to Docker Desktop's Linux user socket when `/var/run/docker.sock` is unavailable. The browser picker reads the catalog from `GET /api/environments/templates`.

| Template ID | Image to pull | Try in a running lab |
| --- | --- | --- |
| `ubuntu` | `ubuntu:24.04` | `cat /etc/os-release` |
| `python` | `python:3.13-slim-bookworm` | `python --version` |
| `nodejs` | `node:24-bookworm-slim` | `node --version` |
| `debian` | `debian:bookworm-slim` | `cat /etc/os-release` |
| `arch` | `archlinux:base` | `cat /etc/os-release` |

For example, run `docker pull ubuntu:24.04`, start the backend with `npm run dev`, and use a second terminal.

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

If Docker returns a permission or daemon error, check `docker info` with the same user that runs npm. If the image is missing, the API reports the matching pull command. Newly created labs start in writable `/tmp` and run without network access, so installing packages from the internet inside a lab is unavailable.

Planned modules: `environments`, `terminal`, `monitoring`, `automation`, `storage`, `templates`, and `auth`.

Dependencies and npm scripts live in the root manifest. Approved images are defined in `server/templates/`.

