# Albert CORS proxy (Cloudflare Worker) — legacy

**Production now uses the EOSC VM proxy** (`../eosc-server/`, hostname `albert-incognito.89.47.191.203.sslip.io`), same pattern as albert_ocr / albert-translate.

This Cloudflare Worker remains as a historical fallback. Prefer `ALBERT_EOSC_PROXY_BASE_URL` in `src/lib/albertConstants.js`.

Local Vite still uses `/albert-api` via `vite.config.js` and does not need either proxy.
