import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT || 3000);
const distDir = fileURLToPath(new URL("./dist", import.meta.url));
const backendTarget = "http://backend:8000";
const hopByHopHeaders = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function sendFile(res, filePath) {
  const type = contentTypes[extname(filePath)] || "application/octet-stream";
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
  createReadStream(filePath).pipe(res);
}

async function serveStatic(res, pathname) {
  const safePath = normalize(pathname)
    .replace(/^(\.\.(\/|\\|$))+/, "")
    .replace(/^\/+/, "");
  const filePath = join(distDir, safePath === "" ? "index.html" : safePath);

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isFile()) {
      sendFile(res, filePath);
      return;
    }
  } catch {
    // Fall back to SPA entry.
  }

  sendFile(res, join(distDir, "index.html"));
}

async function proxyApi(req, res) {
  const headers = Object.fromEntries(
    Object.entries(req.headers).filter(([key]) => !hopByHopHeaders.has(key.toLowerCase())),
  );
  const upstream = await fetch(`${backendTarget}${req.url}`, {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : req,
    duplex: "half",
  });

  const responseHeaders = Object.fromEntries(
    [...upstream.headers.entries()].filter(([key]) => !hopByHopHeaders.has(key.toLowerCase())),
  );
  res.writeHead(upstream.status, responseHeaders);
  if (upstream.body) {
    const reader = upstream.body.getReader();
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          res.end();
          return;
        }
        res.write(Buffer.from(value));
      }
    };
    await pump();
  } else {
    res.end();
  }
}

createServer((req, res) => {
  const url = req.url || "/";
  if (url.startsWith("/api/")) {
    proxyApi(req, res).catch((error) => {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ detail: `后端代理失败：${error.message}` }));
    });
    return;
  }

  const pathname = new URL(url, "http://localhost").pathname;
  serveStatic(res, pathname).catch((error) => {
    res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ detail: `静态资源加载失败：${error.message}` }));
  });
}).listen(port, "0.0.0.0", () => {
  console.log(`前端服务已启动，监听端口 ${port}`);
});
