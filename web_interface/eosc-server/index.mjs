/**
 * EOSC proxy for Incognito generative Albert calls.
 *
 * Static Pages hosts cannot call Albert directly (no CORS). This process
 * binds to localhost; Caddy terminates TLS (see deploy/Caddyfile).
 *
 * GET|HEAD|POST /v1/*   — forwarded to Albert (models, chat/completions, …)
 * GET          /api/health — liveness, does not reveal a server key
 *
 * Same pattern as albert_ocr/web/server/index.mjs and albert-translate.
 */

import http from "node:http";

const PORT = Number(process.env.PORT) || 3004;
const HOST = process.env.HOST || "127.0.0.1";
const ALBERT_BASE = (
  process.env.ALBERT_BASE_URL || "https://albert.api.etalab.gouv.fr"
).replace(/\/$/, "");
const MAX_BYTES = 8 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = Number(process.env.ALBERT_TIMEOUT_MS) || 180_000;

function presentedKey(req) {
  const header = req.headers["x-albert-api-key"];
  if (typeof header === "string" && header.trim()) return "header";
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ") && auth.slice(7).trim()) return "bearer";
  return "";
}

function resolveApiKey(req) {
  const header = req.headers["x-albert-api-key"];
  if (typeof header === "string" && header.trim()) return header.trim();
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ") && auth.slice(7).trim()) {
    return auth.slice(7).trim();
  }
  return (process.env.ALBERT_API_KEY || "").trim();
}

function clientAddress(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "";
}

function requestModel(body) {
  if (!body?.length) return undefined;
  try {
    const data = JSON.parse(body.toString("utf8"));
    return typeof data.model === "string" ? data.model : undefined;
  } catch {
    return undefined;
  }
}

function responseSummary(payload) {
  try {
    const data = JSON.parse(payload.toString("utf8"));
    const content = data.choices?.[0]?.message?.content;
    const errorText =
      data.error?.message ||
      (typeof data.detail === "string" ? data.detail : "");
    const summary = {};
    if (typeof data.model === "string") summary.model = data.model;
    if (typeof data.id === "string") summary.id = data.id;
    if (Number.isFinite(data.usage?.prompt_tokens)) {
      summary.promptTokens = data.usage.prompt_tokens;
    }
    if (Number.isFinite(data.usage?.completion_tokens)) {
      summary.completionTokens = data.usage.completion_tokens;
    }
    if (typeof content === "string") summary.textChars = content.length;
    if (Array.isArray(data.data)) summary.modelCount = data.data.length;
    if (errorText) summary.error = String(errorText).slice(0, 200);
    return summary;
  } catch {
    return {};
  }
}

function logCall(entry) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), ...entry }));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    if (req.method === "GET" || req.method === "HEAD") {
      resolve(Buffer.alloc(0));
      return;
    }
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BYTES) {
        const error = new Error("Payload too large");
        error.status = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const path = url.pathname;
  const entry = {
    method: req.method,
    path,
    ip: clientAddress(req),
  };
  let status = 500;

  try {
    if (req.method === "GET" && (path === "/api/health" || path === "/health")) {
      status = 200;
      sendJson(res, status, {
        ok: true,
        hasServerKey: false,
        service: "albert-incognito",
        backend: process.env.BACKEND || "eosc-vm",
      });
      return;
    }

    if (!path.startsWith("/v1/")) {
      status = 404;
      sendJson(res, status, {
        detail: "Not found. Use /v1/… (Albert OpenAI-compatible API) or /api/health.",
      });
      return;
    }

    if (!["GET", "HEAD", "POST"].includes(req.method || "")) {
      status = 405;
      sendJson(res, status, { detail: `Method ${req.method} not allowed.` });
      return;
    }

    const apiKey = resolveApiKey(req);
    entry.key = presentedKey(req) || (apiKey ? "server" : "missing");
    if (!apiKey) {
      status = 401;
      sendJson(res, status, { detail: "Missing API key" });
      return;
    }

    let body;
    try {
      body = await readBody(req);
    } catch (error) {
      status = error.status || 400;
      entry.error = error.message || "Bad request";
      sendJson(res, status, { detail: entry.error });
      return;
    }
    entry.bytesIn = body.length;
    entry.model = requestModel(body);

    try {
      const upstreamUrl = `${ALBERT_BASE}${path}${url.search}`;
      const headers = {
        Authorization: `Bearer ${apiKey}`,
        Accept: req.headers.accept || "application/json",
      };
      if (body.length) {
        headers["Content-Type"] =
          req.headers["content-type"] || "application/json";
      }

      const upstream = await fetch(upstreamUrl, {
        method: req.method,
        headers,
        body: body.length ? body : undefined,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      const payload = Buffer.from(await upstream.arrayBuffer());
      status = upstream.status;
      entry.bytesOut = payload.length;
      Object.assign(entry, responseSummary(payload));
      res.writeHead(status, {
        "Content-Type":
          upstream.headers.get("content-type") || "application/json",
        "Content-Length": payload.length,
      });
      res.end(payload);
    } catch (error) {
      status = 502;
      entry.error = error?.name === "TimeoutError"
        ? "Upstream Albert request timed out"
        : "Upstream Albert request failed";
      sendJson(res, status, { detail: entry.error });
    }
  } finally {
    entry.status = status;
    entry.ms = Date.now() - started;
    logCall(entry);
  }
});

server.requestTimeout = 0;
server.headersTimeout = 0;
server.listen(PORT, HOST, () => {
  console.log(`Albert Incognito EOSC proxy listening on http://${HOST}:${PORT}`);
});
