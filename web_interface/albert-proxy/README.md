# Albert CORS proxy (Cloudflare Worker)

GitHub Pages / Huma-Num Pages are static: the Vite `/albert-api` proxy only exists in `npm run dev`. Albert (`albert.api.etalab.gouv.fr`) does **not** send CORS headers for those origins, so Generative mode needs this Worker.

This Worker is a **fixed-upstream** reverse proxy:

- Browser → `https://incognito-albert-proxy.singerxo.workers.dev/v1/...`
- Worker → `https://albert.api.etalab.gouv.fr/v1/...`
- Forwards the user’s `Authorization: Bearer …` header; **no API key is stored on Cloudflare**

An EOSC VM proxy (`../eosc-server/`) is prepared for the same role once `albert-incognito.*.sslip.io` is live; until then Pages uses this Worker (`ALBERT_CLOUDFLARE_PROXY_BASE_URL`).

## Deploy

```bash
cd web_interface/albert-proxy
npm install
npx wrangler deploy
```

## Local

Local Vite still uses `/albert-api` via `vite.config.js`.
