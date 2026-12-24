# Girma — Daily Devotional & Bible Study

> A quiet place with God, every day.

Girma is a mobile-first, offline-capable Christian devotional and Bible study PWA
built with **React 19, Vite, TypeScript and Tailwind CSS v4**.

## Features

- **Home dashboard** — today's devotional, verse of the day (resolved from the selected Bible version), weekly rhythm, continue reading, active plan, daily quiz, challenge and quick access.
- **Daily devotional & Quiet Time** — a three-week rotating calendar of devotionals with a six-step quiet time flow (stillness, Scripture, teaching, reflection, prayer, completion), saved reflections and an explicit completion step.
- **Reading plans** — whole Bible in 30/90/180/365 days, New Testament 30/90, Old Testament 365, curated topical/gospel plans, per-book plans with custom duration, and a custom multi-book/chapter builder. Plans include pause/resume/restart/abandon and require explicit confirmation before a day or plan is completed.
- **Bible reader** — 8 public-domain versions bundled offline (KJV, ASV, WEB, BSB, YLT, DARBY, BBE, DRA), each with 66 books and the same book/chapter navigation. Includes a remembered version picker, version-aware search and passages, reference jump, bookmarks, five highlight colours, notes, sharing, recent passages, reading position, and adjustable font size/typeface. The reader lazy-loads one book at a time.
- **Spotify music (optional)** — Authorization Code sign-in with PKCE, secure token storage (native bridge) with web fallback, automatic token refresh, Web Playback SDK player for Premium accounts, track/playlist search, user playlists, seek/play/pause/skip controls, active device display and a persistent bottom player bar on devotion screens. Free accounts see the Premium message and the rest of the app keeps working.
- **Bible quizzes** — 14 categories, 7 question formats (multiple choice, true/false, fill-in-the-blank, scripture identification, who said it, complete the verse, matching), 3 difficulties, optional timer, explanations with scripture links, daily quiz, weekly challenge, streaks, points, achievements, history and category progress.
- **Prayer journal** — prayers, requests and testimonies with categories, answered notes and sample entries clearly labelled.
- **Growth tracker** — quiet time, reading and quiz streaks, weekly goal, activity charts by metric and range, 12 stat tiles, category accuracy and 22 achievements.
- **Reminders** — per-channel daily reminder times (devotional, reading, prayer, plan, quiz), in-app banners and optional system notifications.
- **Auth** — email/password accounts (local PBKDF2-hashed when Supabase is not configured, Supabase Auth when configured), forgot/reset password, and guest mode.
- **Profile & Settings** — avatar/bio, light/dark/system themes, Bible version picker, About / Bible versions screen, Bible text size, scripture typeface, Quiet Time comfort mode, weekly goal, offline plan downloads, Spotify status, content feed URL, password change, reset progress, account deletion.
- **Offline** — data is local-first (`localStorage`), all 8 Bible versions are bundled per book, and a service worker (production builds) caches the app shell plus every Bible book chunk on first load so reading, search and version switching work in airplane mode.
- **Remote content** — update devotionals, quiz questions and plans via a JSON feed from Settings; bundled items are marked **Sample**. See [docs/CONTENT_FEED.md](docs/CONTENT_FEED.md).

## Run locally

```sh
npm install
npm run dev
```

The Vite dev server listens on `PORT` (default `8443`). Open the printed URL.

```sh
npm run typecheck   # TypeScript
npm test            # Vitest unit tests
npm run build       # Production build
npm run preview     # Serve the production build
```

## Architecture

```
src/
  App.tsx            App shell, hash routing, theme, auth gating, SW registration
  index.css          Tailwind v4 tokens, dark variant, fonts, animations
  types/             Shared domain types
  lib/               Pure logic: bible, plans, quiz, growth, dates, router, reading, share
  data/              Bundled Bible versions (per-book JSON), devotionals, quizzes, plans, verses, achievements
  services/          localAuth, supabase, content feed, notifications, spotifyAuth (PKCE + token storage)
  store/AppStore.tsx Central state, persistence, all user actions
  components/        Design system (ui), SacredArt illustrations, bottom nav, toasts, verse sheet, Bible version picker, Spotify player bar
  screens/           One component per feature screen
  tests/             Vitest unit tests for Bible/plans/quiz/growth integrity
scripts/             Build helpers (Bible JSON / USFM → bundled per-book data)
supabase/            Optional Supabase migration for cloud sync (RLS-protected)
```

### Data & privacy

- Everything works on-device without a backend. User data is stored per scope
  under `grace:data:<userId|guest>` in `localStorage`.
- Local passwords are hashed with PBKDF2-SHA256 (120,000 iterations, random
  salt) via WebCrypto. Local accounts are device-only; the forgot-password flow
  shows a demo reset code because there is no mail server.
- **Supabase is optional.** Set `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY` (anon key only — never a service-role/secret key) to
  enable cloud accounts and snapshot sync. Apply
  `supabase/migrations/202612240001_girma_devotional_app.sql` first. See
  [SUPABASE_SETUP.md](SUPABASE_SETUP.md).
- Content feed items are sanitised before merging; see
  [docs/CONTENT_FEED.md](docs/CONTENT_FEED.md).

## Bible text

Only public-domain versions are bundled. Do not add NIV, ESV, NKJV, NLT, CSB
or NASB without written publisher permission.

| Code | Version | Source |
| --- | --- | --- |
| KJV | King James Version (1769) | eBible.org eng-kjv / bundled KJV JSON (UK Crown printing note shown in About) |
| ASV | American Standard Version (1901) | eBible.org eng-asv |
| WEB | World English Bible | eBible.org eng-web |
| BSB | Berean Standard Bible | eBible.org engbsb / berean.bible |
| YLT | Young's Literal Translation | eBible.org engylt |
| DARBY | Darby Translation | eBible.org engDBY |
| BBE | Bible in Basic English | eBible.org engBBE |
| DRA | Douay-Rheims 1899 American Edition | eBible.org engDRA |

- KJV book data: `src/data/bible/books/*.json` (built by `scripts/build-bible-data.mjs`).
- Other versions: `src/data/bible/versions/<CODE>/<book-id>.json`, generated from
  USFM by `scripts/build-bible-versions.mjs`. Run it during development only;
  the app never downloads Bible text at runtime:
  ```sh
  npm run bible:versions -- --cache .cache/bible-sources
  ```
  The script downloads each public-domain USFM archive once (cacheable), parses
  the verse text (removes footnotes/Strong's markup), keeps 66 books / 1,189
  chapters, preserves verse numbers (omitted verses are kept as empty slots so
  later verse numbers stay exact), and validates John 3:16 before writing.
- `src/data/bible/versions.json` is the list file read by the version picker
  (code, full name, short name, language, year, licence, source). The
  **About / Bible versions** screen shows every source and licence note.
- The production build emits `bible-chunks.json`; `public/sw.js` precaches every
  per-book chunk on first load. Total bundled data is about 31.8 MB of JSON,
  about 10 MB compressed in the production build. One book is loaded at a time.

## Android APK

The app can also be packaged as an Android app with Capacitor. The native project
lives in `android/`, and the web build is bundled inside the APK so Bible reading
works offline there too.

Requirements: JDK 21 and the Android SDK (`ANDROID_HOME`, or `~/Android/Sdk`).
On this machine the SDK command-line tools were installed in `~/Android/Sdk`.

```sh
npm run android:apk
```

This builds the web app, runs `cap sync android`, builds the debug APK with
Gradle and copies it to `releases/girma-debug.apk`.

- App ID: `com.girma.app`
- Spotify redirect URI for the APK: `girma://callback` — add this to the Spotify
  Developer Dashboard too, next to the HTTPS web redirect.
- Spotify sign-in opens in the phone's system browser and returns through the
  `girma://callback` deep link. Tokens use the Android Keystore-backed secure
  storage plugin.
- On Android, Girma controls the user's active Spotify device through the Web
  API (the browser Web Playback SDK is not used inside the WebView). Open the
  Spotify app on a device and start or select Girma there.
- `releases/girma-debug.apk` is debug-signed for testing. Create a release
  keystore before publishing to Google Play.

## Spotify music

Setup (one time):

1. Create an app at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) and copy its **Client ID**.
2. Add the redirect URL shown on Girma's Spotify screen in the Spotify
   dashboard:
   - Deployed (Vercel): `https://your-app.vercel.app/` — Spotify requires HTTPS
     for every non-loopback redirect URI and rejects insecure `http://` URLs.
   - Local dev: `http://127.0.0.1:8443/` — use the loopback IP; Spotify rejects
     the `localhost` hostname with "redirect URI is not secure".
   - Android APK: `girma://callback` (custom scheme accepted by Spotify for
     mobile apps).
   - The URL must match exactly, including the trailing slash.
3. Put the Client ID in `.env.local`, or in the Vercel project's Environment
   Variables for the deployed app (never commit it and never put the Client
   Secret in the app):
   ```sh
   VITE_SPOTIFY_CLIENT_ID=your_client_id
   # Optional override; leave empty to use the current page origin automatically.
   VITE_SPOTIFY_REDIRECT_URI=
   ```
   On Vercel, add the variables in Project Settings → Environment Variables,
   then redeploy.
4. Restart the dev server or redeploy. Open **Spotify music** from the Home
   quick access or Settings and press **Connect Spotify**.

How it works:

- Sign-in uses **Authorization Code with PKCE** (`src/services/spotifyAuth.ts`)
  and requests `streaming`, `user-read-playback-state`,
  `user-modify-playback-state`, `user-read-email`, `user-read-private` and
  `playlist-read-private` (for the user's playlists).
- Tokens are stored through a native secure-storage bridge
  (Capacitor `SecureStorage` → Keychain/Keystore) when present; the web build
  falls back to browser storage so login survives restarts. Tokens and keys are
  never logged. Access tokens refresh automatically; if refresh fails the
  Spotify screen asks the user to connect again. **Disconnect Spotify** clears
  the tokens.
- Web playback uses the **Spotify Web Playback SDK**; mobile/other devices are
  controlled through the Spotify Web API. Playback inside the app needs
  **Spotify Premium**. Free accounts can connect and see: "Music playback needs
  Spotify Premium. You can still use the app without music." The rest of Girma
  keeps working.
- The player bar stays mounted above the bottom navigation while moving between
  screens. Spotify playback pauses any devotional audio/`<audio>`/`<video>` in
  the page, and starting devotional media pauses Spotify
  (`src/lib/mediaFocus.ts`).
- Limits: Spotify streams the audio; Girma never downloads, records or
  re-broadcasts it. Streaming features are not for commercial use.

Checks for Spotify (need a real Client ID and account):

1. Connect with Premium and play a track in the app.
2. Pause, resume, skip, seek.
3. Open another devotion screen; music keeps playing.
4. Close and reopen; login is still there.
5. Disconnect; tokens are gone and Connect Spotify shows again.
6. Connect with Free; the Premium message shows and the rest of the app works.
