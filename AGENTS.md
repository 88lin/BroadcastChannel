# Repository Guide for Coding Agents

## Sources

- Treat this file as the maintained repo guide; `CLAUDE.md` may lag behind it.
- No repo-local `opencode.json`, `.opencode/`, `.cursor/rules/`, `.cursorrules`, or `.github/copilot-instructions.md` is present.
- For any visible UI/design change, read `DESIGN.md` first; implementation tokens live in `src/styles/app.css` and `src/styles/content/**`.

## Stack and commands

- Runtime/tooling: Node `v22`, `pnpm@11.5.3`, Astro `^5.18.2` SSR, Tailwind CSS v4 via `@tailwindcss/vite`, ESLint `^10.4.1` with Antfu + Astro + formatter rules.
- Install/dev/build: `pnpm install`, `pnpm dev` or `pnpm start` (`astro dev`), `pnpm build`, `pnpm preview`.
- Lint/typecheck/test: `pnpm lint`, `pnpm typecheck`, and `pnpm test` for repo gates; `pnpm lint:fix` for auto-fix; `pnpm eslint <path>` for focused lint checks.
- Focused tests: `pnpm test -- <path>` or `pnpm test -- -t <name>`; keep new unit coverage focused.
- `postinstall` installs `simple-git-hooks` when `.git` exists; pre-commit runs `lint-staged` with `eslint --fix`.
- `ci.yml` checks locked installation, lint, typecheck, tests, the default build, and a Cloudflare build plus local workerd verification on `main`, `hub`, and `Notes` pushes/PRs. It runs independently of hosting deployments and `docker.yml`; `sync.yml` only syncs forks from upstream.

## Validation shortcuts

- Small code change: `pnpm eslint <changed-file>`, `pnpm typecheck`, and `pnpm test`; run `pnpm lint` if scope widened.
- UI or route change: `pnpm lint`, `pnpm build`, then preview/manual check.
- Feed/SEO/sitemap changes: manually verify `/rss.xml`, `/atom.xml`, `/rss.json`, `/sitemap.xml`, and relevant canonical/meta output in preview.
- Telegram parsing or proxy changes: verify home, one `/posts/[id]` page, RSS output, and a `/static/...` asset path.
- Build config or adapter changes must finish with `pnpm build`.

## Architecture notes

- `src/pages/` contains Astro pages and API-style routes; `src/pages/index.astro` is intentionally thin and calls `getTimelinePage(Astro)`.
- `src/layouts/base.astro` wires global CSS, `astro-seo`, top navigation, RSS links, `HEADER_INJECT`, and `FOOTER_INJECT`.
- `src/middleware.ts` sets `SITE_URL`/`RSS_URL` locals, handles legacy `#tag` search rewrites, and adds speculation/cache headers and `X-Content-Type-Options: nosniff`.
- Telegram fetching/parsing belongs in `src/lib/telegram/**`; raw HTML requests only coalesce in flight. Parsed source pages, posts and merged timelines share one bounded LRU (256 entries / estimated 8 MiB), with 5 min freshness and 24 hour stale-on-error retention. Values are deeply frozen; callers must not mutate them. Source pages do not serve stale data into fresh aggregate entries.
- Cloudflare uses `src/worker.ts` to cache public HTML/feed/sitemap responses via `caches.default` before Astro routing. Full URLs and a per-build namespace isolate entries; authenticated/cookie requests and private/error responses bypass storage. Keep the official adapter handler for cookie finalization. `pnpm verify:cloudflare` verifies a Cloudflare build in local workerd with fixture Telegram data; `pnpm bench:cpu` runs synthetic CPU benchmarks.
- Shared env helpers are in `src/lib/env.ts`; runtime bindings in `Astro.locals.runtime.env` take precedence, then process env, then build-time `import.meta.env`.
- Static proxy logic is shared in `src/lib/static-proxy.ts`; both Astro route `src/pages/static/[...url].ts` and Vercel Edge Function `api/static/index.ts` use it, with `/static/:path*` rewritten by `vercel.json`.
- Do not broaden the static proxy target whitelist unless the task explicitly changes the security model.
- Timeline navigation uses `ChannelInfo.timeline` and versioned base64url cursors from `timeline-cursor.ts`; sitemap cursors remain separate. New cursors are capped at 2048 characters and retain at most 8 previous pages, then link home.
- `src/lib/channels.ts` validates `?channel=` against configured sources. Timeline cursors and parsed caches include the selected channel; keep the full configured channel order for stable post IDs. Feeds and search pass an explicit selection to `getChannelInfo`; sitemap calls stay unfiltered. Preserve channel selection in navigation, tag/search links, and feed URLs.
- Keep shared domain interfaces in `src/types.ts`; there are no TS path aliases, so use relative imports.

## Env and deployment gotchas

- Preserve the branch-specific `site` in `astro.config.mjs` when syncing branches: `main` uses `https://clash.88lin.eu.org`, `hub` uses `https://hub.88lin.eu.org`, and remote `Notes` (local `notes`) uses `https://learn.88lin.eu.org`. Rebuild after changing it; `--site` can override it for local preview or another deployment.
- `CHANNEL` is required server-side; missing it throws during Telegram fetch.
- `TELEGRAM_HOST` defaults in code to `telegram.me`; `.env.example` uses `telegram.dog` as an override example.
- `STATIC_PROXY` defaults to `/static/` only when unset; set it to an empty string for direct Telegram asset URLs.
- `PODCAST` configures the optional podcast link; `PODCASRT` is a legacy fallback.
- `astro.config.mjs` selects adapters for Vercel, Cloudflare Pages, Netlify, Node standalone, and EdgeOne; `SERVER_ADAPTER` can override detection.
- EdgeOne detection depends on `HOME=/dev/shm/home` and `TMPDIR=/dev/shm/tmp`; `DOCKER=true` changes Vite SSR `noExternal` behavior.
- If env behavior changes, update `.env.example` and README docs together.

## Code and content conventions

- Server-rendered HTML is the default; keep browser JS small. Existing exceptions include Telegram comments, read-state tracking, back-to-top interaction, and lazy code highlighting in a browser Web Worker. Keep flourite/Prism execution out of server imports; preserve readable escaped code without JavaScript.
- API-style routes must return `Response`/`Response.json`, not Express-like objects.
- Follow ESLint formatting: 2 spaces, LF, UTF-8, single quotes, usually no semicolons; let `pnpm lint:fix` settle import order.
- Preserve local naming: Astro route filenames follow routing syntax, newer reusable components use `PascalCase.astro`, older `header.astro`/`item.astro` stay lowercase.
- External Telegram HTML must be sanitized via `src/lib/sanitize.ts` before `set:html`; config injections in `base.astro` are the only intentional raw HTML path.
- Design changes should keep the sepia, content-first system from `@DESIGN.md`: warm paper background, restrained burnt-orange accent, system sans fonts, subtle borders/shadows, and no card-heavy redesigns unless explicitly requested.
