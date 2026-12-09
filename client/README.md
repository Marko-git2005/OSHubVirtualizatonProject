# OSHub client

The Vite/React client provides the environment picker, lifecycle controls, and xterm.js browser terminal. Dependencies and scripts live in the root manifest.

From the repository root, start the API and client in separate terminals with `npm run dev` and `npm run dev:client`, then open `http://127.0.0.1:5173/`. Vite proxies API and WebSocket requests according to `OSHUB_SERVER_PORT`; the client port is controlled by `OSHUB_CLIENT_PORT`.

Use `http://127.0.0.1:5173/?mock=1` to test synthetic labs without the API or Docker. Both modes support creating a lab, starting it, opening a terminal, restarting/stopping it, and deleting stopped labs. The normal route uses the environment and template APIs and connects only to a running lab. Mock mode also exposes terminal error and disconnect controls.

