# OSHub client

The Vite/React client provides the environment picker, lifecycle controls, and xterm.js browser terminal. Dependencies and scripts live in the root manifest.

From the repository root, start the API and client in separate terminals with `npm run dev` and `npm run dev:client`, then open `http://127.0.0.1:5173/`. Vite proxies API and WebSocket requests according to `OSHUB_SERVER_PORT`; the client port is controlled by `OSHUB_CLIENT_PORT`.

The client uses the environment and template APIs to create, start, restart, stop, and delete labs. The terminal connects to the selected running lab.

**Lab monitoring** shows recent CPU and RAM usage and the current process/thread count for the selected running lab. The dashed lines mark the configured CPU and RAM limits. Changing or stopping the selected lab clears the charts.

