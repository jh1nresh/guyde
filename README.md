# Guyde

**Open-source interactive product demos without the $42/seat tax.**

**Live Demo:** [https://guyde.jeezlabs.io](https://guyde.jeezlabs.io) · **Studio:** [https://guyde.jeezlabs.io/studio](https://guyde.jeezlabs.io/studio) · **Standalone Player:** [https://guyde.jeezlabs.io/d/demo](https://guyde.jeezlabs.io/d/demo)

![Guyde Landing & Interactive Demo](./docs/landing-unslop.png)

![Guyde Visual Hotspot Studio](./docs/studio-unslop.png)

Guyde is a self-hosted alternative to **Supademo**, **Arcade.software**, and **Navattic**. Capture live browser clicks with our Manifest V3 Chrome extension, craft smooth pan-and-zoom hotspot walkthroughs in a visual studio, embed anywhere with one snippet, and own 100% of your step-by-step funnel analytics in SQLite or PostgreSQL.

---

## Why Guyde?

Interactive product demos convert far better than walls of screenshots or 4-minute Looms — yet SaaS demo builders charge punishing per-seat pricing:

| Capability | Guyde OSS (Self-Hosted) | Guyde Cloud Pro | Supademo | Arcade | Navattic |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Pricing** | **$0 / forever** (AGPL-3.0) | **$25 / mo flat** | $36 / seat / mo | $42 / seat / mo | $500 / mo+ |
| **5-Seat Team Annual Cost** | **$0 / yr** | **$300 / yr** | $2,160 / yr | $2,520 / yr | $6,000+ / yr |
| **Visual Hotspot & Zoom Studio** | Yes | Yes | Yes | Yes | Yes |
| **Manifest V3 Chrome Capture** | Yes | Yes | Yes | Yes | Yes |
| **Self-Host (SQLite / Postgres)** | Yes | Yes | No | No | No |
| **Own Raw Step-Funnel Analytics** | Yes | Yes | No | No | No |
| **Remove Watermark & Custom Domains** | `ee/` license | Yes | Paid tier | Paid tier | Yes |

---

## Core Features

- **Interactive Walkthrough Player (`/d/[slug]`, `/embed/[slug]`, `/embed.js`)**: Breathing/pulsing hotspot pins at exact `(x%, y%)` coordinates, clamped GPU-smooth pan & zoom (`1.0x–3.0x`) with unscaled razor-sharp tooltips, auto-positioning callouts, keyboard navigation (`←` `→` `Space` `Esc`), progress bar, and customizable end-card CTAs.
- **Visual Hotspot Studio (`/studio` & `/studio/[id]`)**: Upload PNG/JPEG/WebP screenshots or use built-in high-res sample slides, click or drag directly on any slide to place hotspots, adjust zoom and tooltip placement, reorder/add/delete steps, and preview live.
- **Real Step Funnel Analytics**: Records unique views, per-step retention, drop-off %, completions, and CTA click-through rates via `/api/analytics/event` — persisted directly in your own database.
- **Manifest V3 Chrome Extension (`/extension`)**: Records click `(x%, y%)` coordinates, element labels, and visible tab screenshots (`chrome.tabs.captureVisibleTab`), then uploads straight to `/api/demos/import-capture` with Bearer token auth.
- **Zero-Config Instant Boot**: Runs locally with SQLite (`better-sqlite3`) and ships with a pre-seeded 5-step interactive SaaS walkthrough on `/d/demo` plus PostgreSQL schema (`db/schema.postgres.sql`) and Docker Compose for 1-minute self-hosting.

---

## Quickstart (Local — 30 Seconds)

Requires **Node.js 22+**.

```bash
git clone https://github.com/jh1nresh/guyde.git
cd guyde
npm install
npm run dev
```

Open:
- **Landing Page + Live Demo**: `http://localhost:3103`
- **Visual Hotspot Studio**: `http://localhost:3103/studio`
- **Standalone Interactive Player**: `http://localhost:3103/d/demo`

---

## 1-Minute Docker Self-Hosting

```bash
cp .env.example .env
# Edit GUYDE_API_TOKEN and GUYDE_SESSION_SECRET in .env
docker compose up -d
```

To also boot a PostgreSQL 16 instance initialized with `db/schema.postgres.sql`:

```bash
docker compose --profile postgres up -d
```

---

## Chrome Extension Capture Setup

The Manifest V3 extension lives in `/extension`:

1. Open Chrome and go to `chrome://extensions`.
2. Toggle **Developer mode** ON (top-right).
3. Click **Load unpacked** and select the `/extension` directory from this repository.
4. Open **Guyde Studio** → **Embed** tab → click **Mint Token** (or use `GUYDE_API_TOKEN` from `.env`).
5. Click the **Guyde Capture** icon in Chrome, enter your Server URL (e.g., `http://localhost:3103`) and API Token, then click **Start Recording**.
6. Click through your web app — every click captures a screenshot + exact `(x%, y%)` hotspot + element label.
7. Click **Upload to Guyde Studio** to import directly via `POST /api/demos/import-capture` and open the editable studio!

---

## Embed Anywhere

### Option 1: Lightweight Auto-Resizing Script (`/embed.js`)

```html
<div data-guyde-demo="demo" data-guyde-height="620"></div>
<script src="https://demos.yourdomain.com/embed.js" async></script>
```

Or launch as an interactive modal from any button:

```js
window.Guyde.openModal("demo");
```

### Option 2: Responsive Iframe

```html
<iframe
  src="https://demos.yourdomain.com/embed/demo"
  title="Interactive Product Demo"
  width="100%"
  height="620"
  style="border:0;border-radius:14px;overflow:hidden;"
  allow="clipboard-write; fullscreen"
  loading="lazy"
></iframe>
```

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3103` | HTTP port for Next.js server |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3103` | Public origin used in embed snippets & links |
| `GUYDE_DB_PATH` | `./data/guyde.db` (`/tmp/guyde/guyde.db` on Vercel) | Path to SQLite database file |
| `GUYDE_UPLOAD_DIR` | `./data/uploads` (`/tmp/guyde/uploads` on Vercel) | Local directory for validated screenshot uploads |
| `GUYDE_API_TOKEN` | — | Static Bearer token for Chrome Extension & API mutations |
| `GUYDE_SESSION_SECRET` | — | HMAC signing secret for Studio session cookies |
| `GUYDE_STUDIO_PASSWORD` | _(empty)_ | Optional password gate for `/studio` |
| `GUYDE_MAX_UPLOAD_BYTES` | `8388608` (8MB) | Max upload byte limit per screenshot |
| `GUYDE_LICENSE_KEY` | _(empty)_ | Commercial Cloud Pro / Enterprise key (`ee/`) |

---

## Open-Core Architecture (`ee/`)

Guyde Core (`src/`, `extension/`, `db/`) is licensed under **AGPL-3.0**.
Commercial Cloud Pro ($25/mo flat workspace) and Enterprise features live behind a clean entitlement boundary in `ee/`:

- Remove `Made with Guyde` viral player badge
- Custom domains (`demos.yourdomain.com`)
- AI voiceover narration hooks (`ee/voiceover.ts`)
- Lead-capture email gate before step N (`ee/lead-gate.ts`)
- Team workspaces & RBAC

---

## Development & Tests

```bash
npm run typecheck   # tsc --noEmit
npm test            # Vitest unit, security, invariant & API integration tests
npm run build       # Production Next.js standalone build
```

## License

Licensed under the [GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE).
