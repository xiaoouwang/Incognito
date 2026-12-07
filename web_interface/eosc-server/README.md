# Albert Incognito EOSC proxy

Same layout as `albert_ocr` / `albert-translate`: static Pages call this VM; the VM calls Albert.

- Public URL: `https://albert-incognito.89.47.191.203.sslip.io`
- Local bind: `127.0.0.1:3004`
- Routes: `GET|POST /v1/*` → Albert, `GET /api/health`

The browser keeps the Albert API key (`Authorization: Bearer …`). Optional server fallback key via `/home/ubuntu/albert-incognito/.env` (`ALBERT_API_KEY=…`) — not committed.

## Deploy (SSH host `eosc`)

```bash
# from the Incognito repo
rsync -av --delete \
  web_interface/eosc-server/ \
  eosc:/home/ubuntu/albert-incognito/

scp web_interface/deploy/albert-incognito.service \
  eosc:/tmp/albert-incognito.service

ssh eosc 'sudo mv /tmp/albert-incognito.service /etc/systemd/system/albert-incognito.service
  sudo systemctl daemon-reload
  sudo systemctl enable --now albert-incognito
  sudo systemctl restart albert-incognito'
```

Then merge `deploy/Caddyfile.snippet` into `/etc/caddy/Caddyfile` (also kept in `albert_ocr/web/deploy/Caddyfile`) and:

```bash
ssh eosc 'sudo systemctl reload caddy'
curl -sS https://albert-incognito.89.47.191.203.sslip.io/api/health
```

## Local

```bash
cd web_interface/eosc-server
PORT=3004 node index.mjs
```

Vite (`npm run dev`) still uses `/albert-api` and does not need this process.
