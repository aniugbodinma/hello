/**
 * Local preview of the site plus a pretend survey endpoint.
 * It does not call OpenAI and it does not write to Google.
 * Run from the project folder: node dev/server.mjs
 * Then open http://127.0.0.1:4173/jobsearch
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleRequest } from "../worker/src/index.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 4173);
const rows = [];

const env = {
  OPENAI_API_KEY: "sk-local-preview-not-real",
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/LOCAL/exec",
  APPS_SCRIPT_SECRET: "local-preview-secret-123",
  ALLOWED_ORIGINS: `http://127.0.0.1:${port},http://localhost:${port}`,
  RATE_LIMIT: "1000",
  fetchImpl: async (input, init = {}) => {
    const url = String(input);
    if (url.includes("api.openai.com")) {
      return new Response(JSON.stringify({
        text: "This is a local preview transcript, not a real transcription.",
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.includes("script.google.com") || url.includes("googleusercontent.com")) {
      const body = JSON.parse(init.body);
      delete body.secret;
      rows.push(body);
      console.log("Preview saved a row (" + (body.email || "no email") + ")");
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    throw new Error("Unexpected outbound call to " + url);
  },
};

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".otf": "font/otf",
  ".json": "application/json; charset=utf-8",
  ".gs": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".toml": "text/plain; charset=utf-8",
};

function fileFor(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname.split("?")[0]);
  } catch {
    return null;
  }
  const rel = decoded.replace(/^\/+/, "");
  if (rel.split(/[/\\]/).includes(".git")) return null;
  const full = normalize(join(root, rel));
  if (full !== root && !full.startsWith(root + sep)) return null;
  return full;
}

function resolveFile(pathname) {
  const full = fileFor(pathname);
  if (!full) return null;
  if (existsSync(full) && statSync(full).isDirectory()) {
    const index = join(full, "index.html");
    return existsSync(index) ? index : null;
  }
  if (existsSync(full) && statSync(full).isFile()) return full;
  const asIndex = fileFor(pathname.replace(/\/?$/, "") + "/index.html");
  if (asIndex && existsSync(asIndex)) return asIndex;
  return null;
}

function headerMap(req) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  return headers;
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (req.method === "GET" && url.pathname === "/api/submissions") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify(rows));
      return;
    }
    if (url.pathname === "/api/survey" && (req.method === "POST" || req.method === "OPTIONS")) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      const request = new Request(url, {
        method: req.method,
        headers: headerMap(req),
        body: body.length ? body : undefined,
      });
      const response = await handleRequest(request, env);
      const bytes = Buffer.from(await response.arrayBuffer());
      const headers = {};
      response.headers.forEach((value, key) => { headers[key] = value; });
      res.writeHead(response.status, headers);
      res.end(bytes);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "content-type": "text/plain; charset=utf-8" });
      res.end("Method not allowed");
      return;
    }
    const file = resolveFile(url.pathname);
    if (!file) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const type = types[extname(file)] || "application/octet-stream";
    res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(file).pipe(res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Preview server error");
  }
}).listen(port, "127.0.0.1", () => {
  console.log("Preview at http://127.0.0.1:" + port + "/jobsearch");
  console.log("Homepage at http://127.0.0.1:" + port + "/");
});
