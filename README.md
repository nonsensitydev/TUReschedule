# TUReschedule
A lightweight, static, zero-API remake of TUCMC's schedule website.

## Quick start

Development:

```bash
npm run dev
```

Visit:
- `http://localhost:3000`
- `http://localhost:3000/app`

Production build & start:

```bash
npm run build
npm run start
```

> **Zero-server static hosting:** Because all routes are statically prerendered and there are no API routes, you can also uncomment `output: "export"` in `next.config.ts` and deploy the generated `out/` folder directly to any static CDN (Cloudflare Pages, GitHub Pages, Nginx, S3, etc.).

## Assets

All assets live in `public/` and are indexed automatically at build time (`lib/assets.ts`) — no API calls required:

- **Timetable foreground overlays:** `public/img/<room>.png` (2388 × 1768px, transparent PNG or WebP)
- **Timetable backgrounds:** `public/bg/<name>.png` (2388 × 1768px; default must be named `default.png`)
- **Exam schedules:** `public/exam/<grade>/<device>/<track>.png`
  - `<grade>`: `M4`, `M5`, `M6`
  - `<device>`: `ipad`, `iphoneX`, `iphone8`, `huawei`
  - `<track>`: `sci-math`, `arts-math`, `arts-lang` (and optionally `arts-math-sci`)

> Whenever you add, rename, or remove files in `public/`, run `npm run build` to refresh the build-time asset manifest.
