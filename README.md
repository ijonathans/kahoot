# Quiz! — Kahoot-style live multiplayer quiz

Host builds a quiz, friends join from their phones with a 6-character code, every question runs 10 seconds, faster correct answers score more (500–1000 pts), final podium crowns the winner.

No database. Game state lives in **Upstash Redis** (free tier, pure cache with 2-hour TTL). Phones poll every second — no WebSockets needed, so everything runs on **Vercel**.

## Setup

1. Create a free Redis database at [console.upstash.com](https://console.upstash.com)
2. Copy `.env.example` to `.env.local` and paste `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` from the Upstash console ("REST API" section)
3. ```bash
   npm install
   npm run dev
   ```
4. Open http://localhost:3000 → "Host a game" → build quiz → share the code

## Deploy to Vercel

1. Push this repo to GitHub
2. Import it at [vercel.com/new](https://vercel.com/new)
3. Add the two `UPSTASH_REDIS_REST_*` environment variables in project settings (or install the Upstash integration from the Vercel Marketplace, which sets them automatically)
4. Deploy — friends open the URL on their phones, enter code + name, play

## How it works

- **State**: one Redis JSON blob per game (`game:CODE`) + hashes for players, scores, and per-question answers. Atomic `HSETNX`/`HINCRBY` prevent double answers and score races. Everything expires after 2 hours.
- **Timing**: server stores `questionStartedAt`; answers are scored server-side against it, so clients can't cheat the clock. Late answers (>10s + 1.5s network grace) are rejected.
- **Sync**: clients poll `/api/game/state` every 1s. The correct answer is stripped from player responses until the reveal phase.
- **Host control**: a `hostToken` (kept in the host browser's sessionStorage) gates start/advance. The host screen auto-advances when the timer expires or everyone has answered.

## Routes

| Route | Purpose |
|---|---|
| `/` | Join with code + name |
| `/host/create` | Quiz builder |
| `/host/[code]` | Host screen: lobby → questions → leaderboard → podium |
| `/play/[code]` | Player screen (phone) |
| `/api/game/*` | create, join, start, advance, answer, state |
