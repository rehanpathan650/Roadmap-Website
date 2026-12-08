# My Roadmaps

A private, single-owner tracker for two roadmaps, **AI Engineering** (including AI research) and **Competitive Programming**, with live stats from your coding accounts and a rating coach.

## What's in it

- **Two deep roadmaps** (`src/content/ai.ts`, `src/content/cp.ts`): stages → topics → curated resources (docs, books, courses, YouTube videos and playlists). Mark each topic as not started, in progress or done.
- **AI research track**: where to find papers, how to read them, seminal papers, reproducing results, compute, communities, writing and publishing.
- **Your own links on any topic**: paste a YouTube video or playlist (the title is fetched automatically) or any URL. YouTube links get an inline **Watch** player (privacy-enhanced youtube-nocookie embeds).
- **Guides**: your own nested mini roadmaps / notes with markdown, resources, files and sub-guides.
- **Coding accounts** (`/accounts`): Codeforces, LeetCode, AtCoder, GitHub and Hugging Face stats from their public APIs (refreshed every 15 min or on demand). CodeChef and Kaggle are link-only (no public API).
- **Dashboard analytics + rating coach**:
  - Codeforces rating chart (hover and table view), solved count by problem rating, tags, recent solves
  - target practice band, points to the next rank, contest frequency, rating trend, share of solves above your rating
  - weak tags (how often a tag appears near your rating vs. how much of your solving it is), linked to the matching roadmap topic
  - **today's problems**: unsolved Codeforces problems in warm-up / target / stretch bands, weighted toward weak tags, changing daily
  - upsolve list (attempted but never accepted)
  - LeetCode plan (difficulty mix, contest targets, least practised topics, lists) and AtCoder goals
- **Contest alerts**: upcoming Codeforces, LeetCode and CodeChef contests with countdowns. **Notify me** sends browser notifications 1 h and 10 min before each contest while the site is open in a tab. The calendar button downloads an `.ics` with the same reminders, which work when the site is closed.

## Login

There's exactly one account: yours. No sign-up page exists. Set or change the password with:

```powershell
npm run set-password
```

It stores only a scrypt hash (`OWNER_PASSWORD_HASH`) and a random `SESSION_SECRET` in `.env`. Logging in keeps you signed in for a year. Changing the password logs out every browser. Every page, server action and API route checks the session; only `/login` and `/api/health` are public. Login attempts are rate-limited.

## Run locally (dev)

```powershell
npm install
npm run db:up            # Postgres + Redis in Docker (localhost only)
npx prisma migrate deploy
npm run db:seed          # a few starter guides
npm run set-password
npm run dev              # http://127.0.0.1:3000
```

## Run with Docker (production build)

```powershell
npm run set-password     # once, writes the hash into .env
docker compose up -d --build
```

Open http://localhost:8080. nginx listens on 127.0.0.1 only. To use it from your phone on the same network, change the nginx port in `docker-compose.yml` to `"${HTTP_PORT:-8080}:80"` (it's still behind your password; set `COOKIE_SECURE=true` once it's served over HTTPS).

After changing the password, run `docker compose up -d` again so the app picks it up.

## Stack

Next.js 16 (App Router, Server Actions, `proxy.ts`), React 19, TypeScript, Tailwind v4, GSAP, Motion, Prisma + PostgreSQL, Redis (rate limits), Docker (multi-stage image, nginx, read-only non-root app container). There's a strict nonce-based CSP, uploads are type-checked by magic bytes, and markdown never renders raw HTML.
