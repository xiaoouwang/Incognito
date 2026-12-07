# Albert CORS proxy (Cloudflare Worker) — optional fallback

**Production Pages use the EOSC VM proxy** (`../eosc-server/`, `https://albert-incognito.89.47.191.203.sslip.io/v1`).

This Cloudflare Worker remains as an optional fallback via `VITE_ALBERT_BASE_URL` / `ALBERT_CLOUDFLARE_PROXY_BASE_URL`.

Local Vite still uses `/albert-api` via `vite.config.js`.
