# Kloudspot Crowd Management System — Live Backend Contract Verification

**Phase:** Milestone 1C (Complete Live Read-Only Verification)  
**Target Environment:** `https://hiring-dev.internal.kloudspot.com`  
**Verification Date:** 2026-12-15  

> **Status Legend:**  
> - **VERIFIED** — Directly observed from live staging API responses, Socket.IO wire frames, Swagger OpenAPI spec, Figma prototype, or `doc/crowd-management-problem-statement-1 (1).docx`.  
> - **UNVERIFIED** — Not directly observed or documented (e.g., Figma Comments behind login).

---

## Executive Summary

All core REST endpoints and Socket.IO real-time events have been **verified live** using the primary staging account (`test@test.com`) in read-only mode (no `/api/sim/start` or `/api/sim/stop` calls were made; the staging simulation was already active).

| Area | Status | Key Verified Finding |
|---|---|---|
| `POST /api/auth/login` | **VERIFIED** | HTTP `200`, returns `{ "token": "<JWT>" }`, no cookies, 1-hour (`3600s`) JWT TTL. |
| `GET /api/sites` & `/api/sites/{id}` | **VERIFIED** | Returns 5 global sites with UUID `siteId`, `timezone`, and 3 `zones` (`high`/`medium`/`low`). |
| `POST /api/analytics/footfall` | **VERIFIED** | Returns `{ siteId, fromUtc, toUtc, footfall }`. |
| `POST /api/analytics/dwell` | **VERIFIED** | Returns `{ siteId, fromUtc, toUtc, avgDwellMinutes, dwellRecords }`. |
| `POST /api/analytics/occupancy` | **VERIFIED** | Returns `{ siteId, fromUtc, toUtc, timezone, buckets: [{ utc, local, avg }] }`. |
| `POST /api/analytics/demographics` | **VERIFIED** | Returns `{ siteId, fromUtc, toUtc, timezone, buckets: [{ utc, local, male, female }] }`. |
| `POST /api/analytics/entry-exit` | **VERIFIED** | Paginated records **include** `gender` (`"male"` / `"female"`), nullable `exitUtc` / `exitLocal` / `dwellMinutes`. |
| Socket.IO Connection & Auth | **VERIFIED** | Engine.IO v4 at `/socket.io/`, default `/` namespace; requires `auth: { token }` (query `?token=` rejected). |
| Socket.IO Events | **VERIFIED** | Broadcasts `alert`, `live_occupancy` (with `siteOccupancy` + `genderCount`), and `sim:event` across all sites. |

---

## 1. Authentication Verification (`POST /api/auth/login`)

- **Primary Account (`test@test.com`):** **VERIFIED** — Succeeded on first attempt (backup account `dummy@example.com` was not needed).
- **HTTP Status:** `200 OK`
- **Sanitized Response Body:**
  ```json
  {
    "token": "<REDACTED_JWT>"
  }
  ```
- **User Information:** Not returned as a separate JSON property; embedded inside JWT claims:
  - Verified JWT claim keys: `sub`, `email`, `name`, `role`, `iat`, `exp`.
- **Token Expiration:** `exp - iat = 3600` seconds (**1 hour**). No refresh token endpoint exists.
- **Cookies:** `Set-Cookie` header is **absent** (`False`).
- **Relevant Response Headers:** `Access-Control-Allow-Origin`, `Strict-Transport-Security`, `Content-Type: application/json`, `Date`, `ETag`, `X-Served-By`, `X-Powered-By`.
- **Unauthenticated Error Shape (VERIFIED via `GET /api/health`):** HTTP `401` with `{"message":"Missing Authorization header"}`.

---

## 2. Sites API (`GET /api/sites`, `GET /api/sites/{id}`)

- **Status:** **VERIFIED** (`200 OK`, `Authorization: Bearer <token>`).
- **Returned Sites (5 total):**

| `siteId` | `name` | `city`, `country` | `timezone` | Zones |
|---|---|---|---|---|
| `8bd0d580-fdac-44a4-a6e4-367253099c4e` | Dubai Mall | Dubai, UAE | `Asia/Dubai` | HIGH, MEDIUM, LOW |
| `d72e36d3-ca6c-4051-8b16-170d220d8df9` | San Francisco International Airport | San Francisco, USA | `America/Los_Angeles` | HIGH, MEDIUM, LOW |
| `d29c089c-718d-4678-993b-dc264d3b06a2` | Phoenix Marketcity Bengaluru | Bengaluru, India | `Asia/Kolkata` | HIGH, MEDIUM, LOW |
| `b0fa4e2a-2159-42e7-b97b-2a9d481158f6` | Tokyo Station | Tokyo, Japan | `Asia/Tokyo` | HIGH, MEDIUM, LOW |
| `a25fcaa4-583a-481f-b45a-7c53f4b09245` | Marina Bay Sands | Singapore, Singapore | `Asia/Singapore` | HIGH, MEDIUM, LOW |

- **Sanitized `GET /api/sites/{id}` Response (`Dubai Mall`):**
  ```json
  {
    "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e",
    "name": "Dubai Mall",
    "city": "Dubai",
    "country": "UAE",
    "timezone": "Asia/Dubai",
    "zones": [
      {
        "zoneId": "788ab32d-bc8f-4071-9dbc-0bf44ecdb6b1",
        "name": "Dubai Mall HIGH Zone",
        "securityLevel": "high"
      },
      {
        "zoneId": "2201d536-2b05-4e47-a971-aba2129a3bbf",
        "name": "Dubai Mall MEDIUM Zone",
        "securityLevel": "medium"
      },
      {
        "zoneId": "f100dd38-90f3-4e3e-a9f5-a3e40911c99c",
        "name": "Dubai Mall LOW Zone",
        "securityLevel": "low"
      }
    ]
  }
  ```
- **Default Site Selection:** No `isDefault` flag exists; select `sites[0]` (`Dubai Mall`) as the default site when initializing the dashboard.

---

## 3. Analytics Endpoints Verification

All 5 endpoints were tested live using `siteId: "8bd0d580-fdac-44a4-a6e4-367253099c4e"` (`Dubai Mall`) and a 24-hour UTC range (`1797245160000` to `1797331560000`).

### 3.1 `POST /api/analytics/footfall` — **VERIFIED**
- **Request:** `{ "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e", "fromUtc": 1797245160000, "toUtc": 1797331560000 }`
- **Response (`200`):**
  ```json
  {
    "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e",
    "fromUtc": 1797245160000,
    "toUtc": 1797331560000,
    "footfall": 1166
  }
  ```

### 3.2 `POST /api/analytics/dwell` — **VERIFIED**
- **Request:** `{ "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e", "fromUtc": 1797245160000, "toUtc": 1797331560000 }`
- **Response (`200`):**
  ```json
  {
    "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e",
    "fromUtc": 1797245160000,
    "toUtc": 1797331560000,
    "avgDwellMinutes": 20.62,
    "dwellRecords": 1052
  }
  ```

### 3.3 `POST /api/analytics/occupancy` — **VERIFIED**
- **Request:** `{ "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e", "fromUtc": 1797245160000, "toUtc": 1797331560000 }`
- **Response (`200`):** Returns `timezone` (`string`) and `buckets` (hourly array of `{ utc: number, local: string, avg: number }`):
  ```json
  {
    "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e",
    "fromUtc": 1797245160000,
    "toUtc": 1797331560000,
    "timezone": "Asia/Dubai",
    "buckets": [
      { "utc": 1797325200000, "local": "15/12/2026 13:00:00", "avg": 106.6 },
      { "utc": 1797328800000, "local": "15/12/2026 14:00:00", "avg": 118.6 }
    ]
  }
  ```
- **Note:** `avg` is a floating-point number (e.g., `106.6`); `local` format is `"DD/MM/YYYY HH:mm:ss"`.

### 3.4 `POST /api/analytics/demographics` — **VERIFIED**
- **Request:** `{ "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e", "fromUtc": 1797245160000, "toUtc": 1797331560000 }`
- **Response (`200`):** Returns `timezone` (`string`) and `buckets` (hourly array of `{ utc: number, local: string, male: number, female: number }`):
  ```json
  {
    "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e",
    "fromUtc": 1797245160000,
    "toUtc": 1797331560000,
    "timezone": "Asia/Dubai",
    "buckets": [
      { "utc": 1797325200000, "local": "15/12/2026 13:00:00", "male": 57.1, "female": 49.5 },
      { "utc": 1797328800000, "local": "15/12/2026 14:00:00", "male": 65.9, "female": 52.7 }
    ]
  }
  ```
- **Note:** `male` and `female` are floating-point hourly averages that sum to `occupancy.buckets[i].avg` (e.g., `57.1 + 49.5 = 106.6`).

### 3.5 `POST /api/analytics/entry-exit` — **VERIFIED**
- **Request:** `{ "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e", "fromUtc": 1797245160000, "toUtc": 1797331560000, "pageSize": 3, "pageNumber": 1 }`
- **Response (`200`):**
  ```json
  {
    "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e",
    "fromUtc": 1797245160000,
    "toUtc": 1797331560000,
    "pageSize": 3,
    "pageNumber": 1,
    "totalRecords": 1166,
    "totalPages": 389,
    "records": [
      {
        "personId": "a88db390-55fb-433f-88db-183c33139acc",
        "personName": "Sherman Daugherty",
        "gender": "male",
        "zoneId": "788ab32d-bc8f-4071-9dbc-0bf44ecdb6b1",
        "zoneName": "Dubai Mall HIGH Zone",
        "severity": "high",
        "entryUtc": 1797331555360,
        "entryLocal": "15/12/2026 10:45:55",
        "exitUtc": null,
        "exitLocal": null,
        "dwellMinutes": null
      },
      {
        "personId": "a4887667-06f1-4805-9a64-d1002329683f",
        "personName": "Lee Ryan",
        "gender": "male",
        "zoneId": "788ab32d-bc8f-4071-9dbc-0bf44ecdb6b1",
        "zoneName": "Dubai Mall HIGH Zone",
        "severity": "high",
        "entryUtc": 1797331038805,
        "entryLocal": "15/12/2026 10:37:18",
        "exitUtc": 1797331527331,
        "exitLocal": "15/12/2026 10:45:27",
        "dwellMinutes": 8.14
      }
    ]
  }
  ```
- **Key Findings:**
  - `gender` (`"male"` | `"female"`) **IS present** in the live response (even though Swagger omitted it).
  - Active visitors have `exitUtc: null`, `exitLocal: null`, `dwellMinutes: null`.
  - Pagination is 1-indexed (`pageNumber: 1`, `totalRecords`, `totalPages`).

---

## 4. Socket.IO Verification

- **Server URL & Path (VERIFIED):** `https://hiring-dev.internal.kloudspot.com`, default Engine.IO v4 path `/socket.io/`, WebSocket upgrade enabled (`pingInterval: 25000`, `pingTimeout: 20000`).
- **Authentication Behavior (VERIFIED via live handshake tests):**
  - No auth (`40`): **Rejected** (`44{"message":"Authentication error"}`).
  - Query param (`?token=<jwt>`): **Rejected** (`44{"message":"Authentication error"}`).
  - `auth` payload (`io(url, { auth: { token } })`, wire `40{"token":"..."}`): **Accepted** (`40{"sid":"..."}`).
  - `Authorization: Bearer <token>` header: **Accepted** (for non-browser clients; browsers should use `auth: { token }`).
- **Namespace & Room / Site Subscription (VERIFIED):**
  - Default namespace `/` is used.
  - Without joining any room, the server **broadcasts events for all sites** (`Dubai Mall`, `Marina Bay Sands`, `Tokyo Station`, etc.). The frontend must filter events by `siteId === selectedSiteId` (for dashboard live metrics) and optionally show/filter `alert` notifications by `siteId`.
- **Verified Live Event Payloads:**
  - **`alert`:**
    ```json
    {
      "ts": 1797331616440,
      "eventId": "87b7088f-656e-46d5-a766-23de58175037",
      "direction": "entry",
      "personName": "Jennie Blanda",
      "severity": "high",
      "zoneName": "Dubai Mall HIGH Zone",
      "zoneId": "788ab32d-bc8f-4071-9dbc-0bf44ecdb6b1",
      "siteName": "Dubai Mall",
      "siteId": "8bd0d580-fdac-44a4-a6e4-367253099c4e",
      "personId": "164b1593-be6e-4152-8231-e25e8036adb8"
    }
    ```
  - **`live_occupancy`:**
    ```json
    {
      "ts": 1797331615441,
      "siteId": "a25fcaa4-583a-481f-b45a-7c53f4b09245",
      "siteOccupancy": 108,
      "zoneId": "0d758c5e-eb13-4169-92dd-f17941a16734",
      "zoneOccupancy": 30,
      "genderCount": {
        "male": 51,
        "female": 57
      }
    }
    ```
  - **`sim:event`:** Also emitted alongside `alert` with identical fields plus `"type": "entry" | "exit"`.

---

## 5. Remaining Unknowns & Figma Discrepancies

1. **Figma Comments:** Still **UNVERIFIED** (gated behind Figma login), though all REST/Socket.IO contracts are now directly verified from the live backend.
2. **Yesterday Comparison Deltas:** `footfall` and `dwell` endpoints do not return yesterday comparison percentages; the frontend should issue parallel queries for `[yesterdayStartUtc, yesterdayEndUtc]` to compute `% More/Less than yesterday` accurately.
3. **Figma Login Label vs. API:** Figma labels the field `Log In *` (`Parking_solutions`), while `POST /api/auth/login` expects `email`. Use an `email` input with clear validation.
4. **Figma `En` / `ع` Language Toggle:** **UNVERIFIED** whether Arabic/RTL localization is required by assessment grading or cosmetic.

---

## 6. Recommended Implementation Decisions

1. **Token Storage & Expiry:** Since `POST /api/auth/login` returns a 1-hour JWT in the JSON body (`{ token }`) with no `Set-Cookie` and no refresh endpoint, store the JWT in **in-memory React state** (or `sessionStorage` if reload persistence is desired, never `localStorage` if avoidable, and never log it). Decode `exp` client-side to proactively log out / redirect on expiry, and handle `401` globally in `apiClient`.
2. **Socket.IO Client Setup:** Connect with `io(VITE_SOCKET_URL, { auth: { token }, autoConnect: false, reconnection: true })` and filter `live_occupancy` and `alert` events by `selectedSiteId`. Use `live_occupancy.siteOccupancy` for the `Live Occupancy` KPI card and `live_occupancy.genderCount` for live demographic updates.
3. **Date/Time Handling:** Compute `fromUtc`/`toUtc` in UTC epoch-millis aligned with the selected site's `timezone` (from `GET /api/sites`), and format chart/table timestamps cleanly using `Intl.DateTimeFormat`.
4. **Yesterday Delta Calculation:** Query `footfall` and `dwell` for both the selected date range and the previous 24h/day range in parallel via TanStack Query to render the Figma `% More/Less than yesterday` trend indicators.
