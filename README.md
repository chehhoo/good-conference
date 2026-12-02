# good-conference

Attendee portal for the Good Camp conference platform — React + Vite + TypeScript.
大會參與者入口網站 — 供已報名的參與者查看大會程序、報名場次、查看餐食狀態、掃描 QR 徽章及管理個人議程。

**Production / 生產環境：** https://gfc2026.goodvessel.org

---

## Ecosystem / 系統架構

```
good-api/           ← Spring Boot backend + Admin UI  (platform core / 平台核心)
good-conference/    ← THIS REPO  (attendee portal / 參與者入口)
good-register/      ← Public registration page  (planned / 計劃中)
good-scan/          ← Volunteer scan app  (in progress / 開發中)
```

The `good-api` backend is the single source of truth. This repo has no database or server-side logic.
`good-api` 後端是唯一的資料來源，本專案不含資料庫或伺服器邏輯。

---

## Local development / 本地開發

```powershell
# Install dependencies / 安裝依賴
npm install

# Start dev server (proxies /api → localhost:8090)
# 啟動開發伺服器（將 /api 代理至 localhost:8090）
npm run dev        # → http://localhost:5173
```

The `good-api` backend must be running for API calls to work.
API 請求需要 `good-api` 後端同時運行：

```powershell
# In the good-api directory / 在 good-api 目錄下執行
docker compose up -d
```

### Phone testing / 手機測試（穿透通道）

```powershell
# PowerShell — starts Vite + Cloudflare tunnel, updates good-api CORS automatically
# 啟動 Vite + Cloudflare 通道，自動更新 good-api CORS
.\dev-phone.ps1
```

```bash
# bash
./dev-phone.sh
```

---

## Testing with mock date / 使用模擬日期測試

The app shows time-sensitive UI (self check-in banner, "Next Up" countdown, meal slots) based on the current date. Use `?mockDate=` to simulate any point during the conference without changing your system clock.
本應用依據當前時間顯示限時介面（自助報到橫幅、「即將開始」倒數、餐食時段）。使用 `?mockDate=` 可模擬大會任意時間點，無需更改系統時間。

The param persists across navigation within the tab (stored in `sessionStorage`) and clears when the tab is closed.
此參數在同一分頁內跨頁面導航時保持生效（儲存於 `sessionStorage`），關閉分頁後自動清除。

```
# Day 1, 10 am — morning sessions / 第 1 天上午 10 點 — 上午場次
http://localhost:5173/?mockDate=2026-12-26T10:00:00

# Day 2, 2:30 pm — during afternoon workshops / 第 2 天下午 2 點半 — 下午工作坊進行中
http://localhost:5173/?mockDate=2026-12-27T14:30:00

# Day 1, 6:50 am — during Devotion (session shows as LIVE NOW) / 第 1 天早上 6:50 — 靈修場次進行中
http://localhost:5173/?mockDate=2026-12-26T06:50:00
```

Works in production builds too — useful for a final walkthrough before the conference.
也適用於生產環境，可在大會前進行最終確認：

```
https://gfc2026.goodvessel.org/?mockDate=2026-12-26T10:00:00
```

---

## Other commands / 其他指令

```powershell
# Production build / 生產環境建置
npm run build

# Preview production build locally / 本地預覽生產環境建置
npm run preview

# Run E2E tests (starts dev server automatically) / 執行 E2E 測試（自動啟動開發伺服器）
npm run test:e2e

# Run E2E tests with Playwright UI / 使用 Playwright UI 執行 E2E 測試
npm run test:e2e:ui
```

---

## Architecture / 架構

```
Browser (localhost:5173)
  → Vite dev proxy /api → localhost:8090 (Spring Boot)
  → MariaDB
```

In production the app is built to static files served from CloudFront. The `/api` prefix routes to `good-api` via nginx reverse proxy.
生產環境中，應用程式編譯為靜態檔案並透過 CloudFront 提供服務。`/api` 前綴透過 nginx 反向代理導向 `good-api`。

See [CLAUDE.md](CLAUDE.md) for the full project structure, design system tokens, and feature status.
詳細的專案結構、設計系統 Token 及功能狀態請參閱 [CLAUDE.md](CLAUDE.md)。
