# OSHub client

The React/Vite client provides Supabase email/password authentication, the lab dashboard, lifecycle controls, an xterm.js browser terminal, live monitoring, and backup controls. Dependencies and scripts live in the root manifest.

For local development, start the API and Vite client in separate terminals from the repository root with `npm run dev` and `npm run dev:client`, then open `http://localhost:5173/` and sign in. Configure the Supabase browser values in `.env` as described in the root [README](../README.md). Vite proxies API and WebSocket requests according to `OSHUB_SERVER_PORT`; the client port is controlled by `OSHUB_CLIENT_PORT`.

The client uses authenticated APIs to create, start, restart, stop, and delete owned labs. Terminal and monitoring WebSockets first obtain short-lived authorization tickets. **Lab monitoring** shows recent CPU and RAM usage and the current process/thread count for the selected running lab, along with configured limits.

