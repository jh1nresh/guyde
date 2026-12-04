# Guyde Launch Copy

Ready-to-post launch assets for X (Twitter), Hacker News (Show HN), and `r/selfhosted`.

---

## 1. X / Twitter Launch Thread

**Tweet 1 (Hook)**
Stop paying $42/seat/mo for Arcade & Supademo just to put clickable screenshots on your homepage.

I built **Guyde** — an open-source, self-hosted interactive product demo builder (AGPL-3.0).

• Click-to-place hotspot + smooth zoom Studio
• Manifest V3 Chrome extension recorder
• 1-line `/embed.js` player
• Built-in step drop-off funnel analytics

Demo + repo below 👇

**Tweet 2 (The Problem)**
A 5-person product/DevRel team pays:
- Supademo: $2,160/yr ($36/seat/mo)
- Arcade: $2,520/yr ($42/seat/mo)
- Navattic: $6,000+/yr ($500/mo)

All to host a handful of annotated UI slides with pulsing click targets.
Your interactive demos shouldn't be locked behind a per-seat SaaS tax.

**Tweet 3 (How Guyde Works)**
1. Load the included `/extension` in Chrome and click through your app.
2. It captures visible screenshots + exact `(x%, y%)` click coordinates + button labels.
3. Upload straight into Guyde Studio via API token.
4. Fine-tune zoom (1.0x–3.0x), tooltip placement, and end-card CTA.
5. Embed anywhere with `<script src="/embed.js">` or `<iframe>`.

**Tweet 4 (Tech & Privacy)**
Zero external services needed to start:
- Next.js + TypeScript + Tailwind
- SQLite out of the box (plus Postgres schema + `docker compose up -d`)
- Every view, step drop-off, completion, and CTA click stays in *your* database
- Hardened uploads (magic-byte verification, path traversal rejection) & XSS-safe CTA URLs

**Tweet 5 (Open-Core Model & CTA)**
100% open-source under AGPL-3.0 ($0 forever to self-host).
For teams that want managed hosting + white-label (remove watermark, custom domains, AI voiceover hooks, lead gate): flat $25/mo Cloud Pro — never per seat.

Try the live demo & star the repo:
Live demo: https://guyde.jeezlabs.io
GitHub: https://github.com/jh1nresh/guyde

---

## 2. Show HN Post

**Title:**
Show HN: Guyde – Open-source Supademo/Arcade alternative with Chrome capture

**Body:**
Hi HN,

I built Guyde (https://guyde.jeezlabs.io | https://github.com/jh1nresh/guyde), an open-source (AGPL-3.0) interactive product demo builder you can self-host in a minute with SQLite or PostgreSQL.

Most SaaS interactive demo tools (Supademo at $36/seat/mo, Arcade at $42/seat/mo, Navattic at $500/mo) charge steep per-seat subscriptions for what is fundamentally a great screenshot sequence, smooth pan-and-zoom camera math, crisp tooltips, and step funnel analytics.

What's working today in Guyde:
- **Visual Hotspot Studio (`/studio`)**: Upload PNG/JPG/WebP screenshots, click or drag directly on the slide to position `(x%, y%)` hotspots, configure zoom-on-hotspot (1.0x–3.0x), reorder steps, and set end-card CTAs.
- **Interactive Player (`/d/[slug]`, `/embed/[slug]`, `/embed.js`)**: Clamped pan-and-zoom transform math that keeps tooltips unscaled and auto-positioned inside the viewport, keyboard nav (Left/Right/Space/Esc), and real-time step-by-step analytics.
- **Manifest V3 Chrome Extension (`/extension`)**: Records real click coordinates, element labels, and `chrome.tabs.captureVisibleTab` screenshots, then uploads them to `/api/demos/import-capture` with Bearer token auth.
- **Step Funnel Analytics**: Unique views, per-step retention, step drop-off %, completion rate, and CTA clicks stored locally in SQLite (with a Postgres schema + Docker Compose ready for production).

Security details I cared about: magic-byte verification on uploads (not just file extensions), strict path-traversal rejection on asset serving, `javascript:`/`data:` URL rejection on CTA links, and Bearer token / signed HttpOnly cookie boundaries on all mutation routes.

Runs locally with `npm install && npm run dev` (boots with a seeded 5-step interactive demo immediately) or `docker compose up -d`.

Would love feedback on the player feel, Chrome capture ergonomics, and what you'd want before switching off Arcade/Supademo!

---

## 3. `r/selfhosted` Post

**Title:**
I built Guyde: an open-source, self-hosted alternative to Supademo & Arcade for interactive clickable product demos (Docker + SQLite/Postgres + Chrome Extension)

**Body:**
Hey `r/selfhosted`!

If you've ever wanted interactive clickable product tours on your docs or landing page (like Supademo or Arcade.software), you've probably run into their $36–$42/seat/month pricing and SaaS-only hosting.

I just open-sourced **Guyde** (AGPL-3.0) so you can host unlimited interactive product walkthroughs on your own box:

- **1-command Docker Compose**: Boots with zero external DB required using SQLite (`better-sqlite3`), plus an optional `--profile postgres` setup if you want PostgreSQL.
- **Visual Studio**: Upload screenshots (PNG/JPG/WebP), click/drag to pin breathing hotspots, toggle smooth pan/zoom around the hotspot, customize accent colors & end-card CTAs.
- **Chrome Extension (`/extension`)**: Load unpacked in Chrome, point it at your self-hosted URL + API token, click through any app, and upload the whole captured walkthrough straight to your instance.
- **Embeddable Player**: Drop in an `<iframe>` or `<script src="https://your-host/embed.js">` anywhere — zero third-party trackers, all step drop-off funnel analytics stay in your own database.

Live Demo: https://guyde.jeezlabs.io
GitHub: https://github.com/jh1nresh/guyde

Happy to answer any self-hosting, Docker, or architecture questions!
