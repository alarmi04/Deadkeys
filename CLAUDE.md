@AGENTS.md

# Deadlock

Web app (Next.js App Router + TypeScript + Tailwind) that shows data from the Deadlock API: https://deadlock-api.com/

## Deploy (Cloudflare Workers)

The app is deployed on Cloudflare Workers via OpenNext. Read the rules below before touching caching, `next.config.ts`, `wrangler.jsonc` or Deadlock API fetches (no Cache Components / `"use cache"`; use `cached()` from `@/lib/cache`; every API fetch needs a `User-Agent`).

@CLOUDFLARE.md

## Design

For any UI or design work (new pages, components, redesigns, reviews), use the `impeccable` skill installed at `.claude/skills/impeccable` (`/impeccable <command> [target]`). Follow its Setup steps before editing UI.

## Novedades (what's new)

Whenever you add a feature or a substantial user-facing improvement, update the "Novedades" in [src/lib/news.ts](src/lib/news.ts) as part of the same task, without being asked. Not for bug fixes, typos, refactors, performance work or small visual tweaks.

- Each entry has an `icon`, a unique `href` and a title plus one short sentence in `es` and `en`, written for players (no technical details). If the page already has an entry, edit it.
- If the current release has not been deployed yet (its changes in `news.ts` are not in `develop` on the remote), add to it. Otherwise replace `items` with only what is new.
- Set `date` to today. Change `id` for every new release: it is what reopens the modal. Do not change it for typo fixes.
