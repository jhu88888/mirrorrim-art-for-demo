import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { root } from "./store.mjs";
import { createApi } from "./api.mjs";
const dist = resolve(root, "dist");
try {
  await stat(resolve(dist, "index.html"));
} catch {
  console.error("Run npm run build first.");
  process.exit(1);
}
const api = await createApi();
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
};
const server = createServer((req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'self'",
  );
  api(req, res, async () => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405);
        return res.end();
      }
      const path = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      let file = resolve(dist, "." + path);
      if (!file.startsWith(dist + sep) && file !== dist) {
        res.writeHead(403);
        return res.end();
      }
      try {
        if (!(await stat(file)).isFile()) throw new Error();
      } catch {
        if (extname(path)) {
          res.writeHead(404);
          return res.end("Not found");
        }
        file = resolve(dist, "index.html");
      }
      const content = await readFile(file);
      res.writeHead(200, {
        "Content-Type": types[extname(file)] || "application/octet-stream",
      });
      res.end(req.method === "HEAD" ? undefined : content);
    } catch {
      res.writeHead(500);
      res.end("Local server error");
    }
  });
});
server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () =>
  console.log(`Canvas Journal demo: http://127.0.0.1:${server.address().port}`),
);
