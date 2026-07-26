# Job Apply Assistant (monorepo)

This repo combines the two previously-separate projects:

- **`extension/`** — the Chrome extension (Manifest V3). See `extension/README.md`
  for install and usage instructions.
- **`backend/`** — the FastAPI + Supabase backend (auth, profile storage,
  generation history) that powers the hosted web version.

## Deploying the backend on Vercel

Since this is now a subfolder, set the Vercel project's **Root Directory** to
`backend/` under **Settings → General → Root Directory**, then redeploy.
Environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_KEY`, `ANTHROPIC_API_KEY`, `PASSWORD_RESET_REDIRECT_URL`)
stay configured the same way as before, just re-verify they're still set
after any project reconfiguration.
