@AGENTS.md

## Operational Details

- **Database**: Turso (hosted SQLite) — connection string in `.env` as `TURSO_DATABASE_URL`
- **Deploy command**: `vercel --prod` (GitHub webhook auto-deploy is BROKEN — must deploy manually)
- **Auth**: Password is `intervention`, cookie is `ggp_auth=authenticated`
- **Branch**: Always work on `main`. Worktree branches do NOT deploy to production.

### Critical Gotchas

- **GitHub auto-deploy is broken** — always run `vercel --prod` explicitly after merging/pushing changes
- **TypeScript errors block build**: Run `npx next build` locally to catch TypeScript errors before deploying to Vercel
- **Worktree branches**: If you're in a git worktree, `cd` to the main repo directory before running `vercel --prod` — Vercel deploys from the branch of the directory you run it in
- **CSS/UI changes not appearing**: Check Vercel deployment caching, CSS specificity, or whether the build was triggered at all
