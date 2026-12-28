# APEXLINE — 台灣旗艦汽車美容・改色包膜互動網站範本

參考 `ascentastudio.com/blackline/` 單視窗固定舞台（Single-Viewport Canvas Scrollytelling）架構打造的台灣專屬範本，使用 **Google Flow（Nano Banana 3 + Omni 1.2 Flash）** 生成原創雙車（Porsche 911 GT3 + Ducati Panigale V4）視覺與 6 支轉場／360° 影片，透過 FFmpeg 拆成桌面／手機雙解析度 WebP 影格序列，實現電腦與手機皆鎖定 60/120fps 的零卡頓流暢體驗。

## 快速修改文字與聯絡資訊

打開 [`config.js`](./config.js)，直接修改以下欄位即可套用到全站（免改 HTML/CSS）：

- `brand`：左上角品牌名稱與載入畫面字標
- `contact.lineUrl`：你的 LINE 官方帳號連結（例如 `https://line.me/ti/p/@yourid`）
- `contact.lineId`：畫面顯示與「一鍵複製 LINE ID」用的帳號
- `contact.phoneDisplay` / `contact.phoneHref`：顯示電話與手機點擊直撥號碼
- `contact.address` / `contact.hours`：門市地址與營業時間
- `cues.*`：8 段捲動劇本標題與內文
- `bay.swatches`：4 組互動改色包膜名稱與色票

## 本地預覽方式

```powershell
node server.mjs
```

接著在瀏覽器開啟 `http://127.0.0.1:4173`。

## 替換自己的車圖或 Google Flow 影片

- 改色包膜靜態圖位於 `media/stills/`（`car_0_blue`..`car_3_red`、`bike_0_blue`..`bike_3_red`，含桌面 `.webp` 與手機 `_m.webp`）。
- 6 支原始 Google Flow 影片保留在 `flow_videos/`。日後若替換新車型的 5–6 支 MP4，執行：
  ```powershell
  .\build_frames.ps1
  ```
  即可自動重新拆幀並更新 `media/manifest.json`。

## 上線部署

本專案為純靜態網站（無任何第三方前端套件或建置步驟），可直接整包上傳至 Cloudflare Pages、Vercel、Netlify 或任意靜態主機。
