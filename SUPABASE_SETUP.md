# Optional Supabase setup for Girma

Girma is **local-first** and works completely without a backend: accounts,
progress, notes, prayers and settings stay in this browser/device, and the
entire Bible plus sample content is bundled for offline use.

Connecting Supabase enables:

- Cloud email/password accounts (Supabase Auth, including email confirmation and
  secure password-reset links)
- Automatic cross-device sync of a user's progress snapshot

> **Security:** only the Supabase **anon (publishable)** key belongs in the
> frontend. Never put a `service_role` / secret key in a `VITE_` variable or
> anywhere in client code. Row Level Security restricts every snapshot row to
> its owner.

## 1. Create a Supabase project

Create a project at [supabase.com](https://supabase.com), then open the SQL
Editor and run:

```
supabase/migrations/202612240001_girma_devotional_app.sql
```

This creates `public.user_snapshots` with Row Level Security policies so a user
can only select/insert/update/delete their own row (`auth.uid() = user_id`).
Anonymous visitors (guest mode) have no access.

## 2. Configure Auth URLs

In **Authentication → URL Configuration**:

- Set **Site URL** to your deployed Girma URL (e.g. `https://girma.example.com`).
- Add redirect URLs for your domains. Password reset redirects to
  `https://your-site/#/auth?recovery=1`.
- If you want to test without email confirmation, disable "Confirm email" under
  **Authentication → Sign In / Providers → Email** (optional).

## 3. Add frontend environment variables

Create `.env.local` (or set them in your host's dashboard):

```sh
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-publishable-key
```

Restart the dev server / rebuild after changing them. When both variables are
present, the app automatically uses Supabase Auth and syncs snapshots to
`user_snapshots`; when absent, it falls back to local device accounts.

### How sync works

- The whole `UserData` object is stored as a JSON snapshot (`jsonb`) per user.
- Changes are pushed automatically after a short debounce (2.5 s) and pulled on
  sign-in / app start.
- If a push fails (offline, network error), the snapshot is queued in
  `localStorage` (`grace:sync:queue`) and flushed on the next successful pull or
  manual **Settings → Account → Sync now**.
- Newer remote snapshots replace older local state based on `updated_at` /
  `lastSyncAt`.
- Deleting a cloud account is done from the Supabase dashboard (or your own
  admin tooling); the app instructs users accordingly. Local accounts can be
  deleted in-app with password confirmation.