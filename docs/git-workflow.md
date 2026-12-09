# OSHub Git workflow for four students

Use short-lived feature branches and small pull requests.

```bash
git switch main
git pull --ff-only
git switch -c feature/environments-create
# make and test changes
git add <specific-files>
git commit -m "feat(environments): create restricted container"
git push -u origin feature/environments-create
```

Suggested branch prefixes are `feature/`, `fix/`, `docs/`, and `test/`. Use scoped commits such as `feat(terminal): handle resize messages`. Do not commit directly to `main`; require one teammate review where possible.

Avoid dividing work only by files. Agree on shared API types first, keep modules independent, and merge small vertical changes regularly to reduce integration conflicts.

From the repository root, validate the current scaffold before opening a pull request.

```bash
npm ci
npm test
npm run typecheck
npm run build
docker compose --profile deployment config --quiet
```

For environment lookup or server startup changes, run `node server/modules/environments/smoke.mjs` with Docker configured. Run the health endpoint smoke check in the root README for backend changes.

