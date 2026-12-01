# OSHub server

The TypeScript Express backend starts in `index.ts`. It reads the local port in `config.ts` and registers `GET /api/health` in `app.ts`. Run the npm commands from the repository root.

Planned modules: `environments`, `terminal`, `monitoring`, `automation`, `storage`, `templates`, and `auth`.

Dependencies and npm scripts live in the root manifest. Approved images are defined in `server/templates/`.

