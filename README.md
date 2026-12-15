# Kloudspot Crowd Management System

A responsive React + TypeScript frontend for monitoring real-time venue occupancy, historical footfall and dwell analytics, gender demographics, live Socket.IO alerts, and paginated visitor entry–exit logs across multi-timezone sites.

---

## Features

- **JWT Authentication & Session Lifecycle**
  - Email/password login (`POST /api/auth/login`) with password visibility toggle, inline validation, and `401` error handling.
  - Strictly in-memory JWT storage (no `localStorage`, `sessionStorage`, or cookies), automatic logout timer driven by the JWT `exp` claim, and guarded `401` handling without redirect loops.

- **Multi-Site & IANA Timezone Support**
  - Dynamic site loading (`GET /api/sites`) with site switching across global venues (`Dubai Mall`, `Tokyo Station`, `Marina Bay Sands`, `San Francisco International Airport`, `Phoenix Marketcity Bengaluru`).
  - UTC epoch-millisecond date-range calculation anchored to the selected site's IANA timezone (`Intl.DateTimeFormat`) rather than browser-local time.

- **Overview Analytics Dashboard**
  - **Live Occupancy** KPI powered exclusively by real-time Socket.IO `live_occupancy` events (never substituted with hourly averages).

  - **Today's Footfall** and **Avg Dwell Time** KPIs with equivalent previous-day percentage comparisons (`((today - yesterday) / yesterday) * 100`) and safe zero-baseline handling.

  - **Overall Occupancy** smooth area chart with a `LIVE` reference marker and **Demographics** donut + dual-series timeline (`Male` vs `Female`) built with Recharts.

- **Crowd Entries & Server-Side Pagination**
  - Paginated visitor log (`POST /api/analytics/entry-exit`) displaying `Name`, `Sex`, `Zone`, `Severity`, `Entry`, `Exit` (including active `-- (In progress)` visits), and formatted `Dwell Time`.
  - True server-side pagination (`pageNumber`, `pageSize`, `totalRecords`, `totalPages`) with `keepPreviousData` transitions and synchronous reset to page `1` on site or date change.

- **Real-Time Socket.IO Alerts Drawer**
  - Authenticated connection via `auth: { token }` on the default `/socket.io/` path.
  - Filters `live_occupancy` and `alert` events by `selectedSiteId`, deduplicates alerts by `eventId`, tracks unread counts, and supports `Mark read` and `Clear`.

- **Responsive Design & Accessibility**
  - Desktop collapsible sidebar, tablet/mobile slide-over navigation drawer, horizontally scrollable table card, and skeleton/error/retry/empty states.

---

## Tech Stack

- **Framework:** React 19, TypeScript 5.8, Vite 6
- **Styling & Icons:** Tailwind CSS v4, selective UI primitives, `lucide-react`
- **Routing:** `react-router-dom` v7 (with `React.lazy` route splitting for Overview and Crowd Entries)
- **Server State:** `@tanstack/react-query` v5
- **Charts:** `recharts`
- **Real-Time:** `socket.io-client`
- **Testing:** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`

---

## UI Flows

- **Login Screen:** Split hero + dark-teal header banner card, email/password inputs with visibility toggle, inline validation, and `401` error alert.

- **Overview Dashboard:** Real-time `Live Occupancy` KPI card (`LIVE` Socket.IO stream), `Today's Footfall` and `Avg Dwell Time` with yesterday comparisons, `Overall Occupancy` area chart with `LIVE` reference marker, `Chart of Demographics` donut, and `Demographics Analysis` time-series chart.

- **Alerts Drawer:** Right-hand slide-over panel filtered by selected site, showing timestamped `<Visitor> Entered/Exited` cards, zone name, severity badges, `Mark read`, and `Clear`.

- **Crowd Entries:** Server-paginated table (`Name`, `Sex`, `Zone`, `Severity`, `Entry`, `Exit`, `Dwell Time`) with active session indicators and responsive horizontal scroll.

---

## Local Setup

### Prerequisites
- Node.js `>= 20`
- npm `>= 10`

### Installation

```bash
npm install
cp .env.example .env
```

Edit `.env` if you need to override the default backend URLs (never commit `.env` or credentials).

### Environment Variables

| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Base origin for REST API requests | `https://hiring-dev.internal.kloudspot.com` |
| `VITE_SOCKET_URL` | Base origin for Socket.IO connection | `https://hiring-dev.internal.kloudspot.com` |

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Run strict TypeScript typecheck (`tsc --noEmit`) |
| `npm test` | Run Vitest unit & integration test suite (`vitest run`) |
| `npm run build` | Typecheck and build production assets to `dist/` |
| `npm run preview` | Preview the production build locally |

---

## API & Socket.IO Integration

Detailed live-verified contracts are documented in [docs/backend-verification.md](docs/backend-verification.md).

- **REST Endpoints (`Authorization: Bearer <token>`):**
  - `POST /api/auth/login` → `{ token }` (1-hour JWT)
  - `GET /api/sites` / `GET /api/sites/{id}` → sites with UUIDs, IANA `timezone`, and `zones`
  - `POST /api/analytics/footfall` → total `entry` count (`footfall`)
  - `POST /api/analytics/dwell` → `avgDwellMinutes` & `dwellRecords`
  - `POST /api/analytics/occupancy` → hourly average `buckets[]` (`{ utc, local, avg }`)
  - `POST /api/analytics/demographics` → hourly `buckets[]` (`{ utc, local, male, female }`)
  - `POST /api/analytics/entry-exit` → server-paginated visitor records with `gender`, `severity`, and nullable `exitUtc`/`exitLocal`/`dwellMinutes`
- **Socket.IO (`path: '/socket.io/'`, `auth: { token }`):**
  - `live_occupancy`: Updates the selected site's Live Occupancy KPI (`siteOccupancy`, `ts`, `siteId`).
  - `alert`: Filtered by `siteId`, deduplicated by `eventId`, and surfaced in the slide-over `Alerts` drawer.

---

## Deployment (Vercel / Static Hosting)

1. Push the repository to GitHub (ensure `.env` is ignored and not committed).
2. Import the repository in Vercel (or Netlify/Render) with:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Configure environment variables in the hosting dashboard:
   - `VITE_API_BASE_URL`
   - `VITE_SOCKET_URL`
4. Add SPA fallback rewrites if deploying to a host that does not automatically rewrite unknown paths to `index.html` (e.g., `vercel.json` rewrite `/(.*) -> /index.html` if needed).
