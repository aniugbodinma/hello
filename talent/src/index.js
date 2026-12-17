// Serves the talent site from the SITE KV namespace.
// Each file is stored under its path, e.g. "index.html" or "images/me-square.png".
const TYPES = {
  html: "text/html; charset=utf-8", css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8", png: "image/png", webp: "image/webp",
  ico: "image/x-icon", mp4: "video/mp4", svg: "image/svg+xml", json: "application/json",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    if (path === "" || path.endsWith("/")) path += "index.html";

    let body = await env.SITE.get(path, "arrayBuffer");
    if (body === null && !path.includes(".")) {
      path += ".html";
      body = await env.SITE.get(path, "arrayBuffer");
    }
    if (body === null) return new Response("Not found", { status: 404 });

    const ext = path.split(".").pop().toLowerCase();
    const headers = {
      "content-type": TYPES[ext] || "application/octet-stream",
      "cache-control": ext === "html" ? "public, max-age=300" : "public, max-age=86400",
      "accept-ranges": "bytes",
    };

    // Videos need range requests to play in Safari.
    const range = request.headers.get("range");
    const m = range && /bytes=(\d*)-(\d*)/.exec(range);
    if (m) {
      const size = body.byteLength;
      let start = m[1] === "" ? size - Number(m[2]) : Number(m[1]);
      let end = m[1] !== "" && m[2] !== "" ? Number(m[2]) : size - 1;
      end = Math.min(end, size - 1);
      if (start >= size || start > end) {
        return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
      }
      return new Response(body.slice(start, end + 1), {
        status: 206,
        headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}` },
      });
    }
    return new Response(request.method === "HEAD" ? null : body, { headers });
  },
};
