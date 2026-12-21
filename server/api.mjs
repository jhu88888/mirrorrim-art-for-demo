import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createStore, root } from "./store.mjs";

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
const now = () => new Date().toISOString();
const escapeXml = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
const sizes = { "1:1": [1024, 1024], "4:5": [1024, 1280], "16:9": [1280, 720] };
const styles = ["dream", "warm", "mono"];

async function body(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024)
      throw fail("Choose an image under 5 MB.", 413);
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    if (!value || Array.isArray(value) || typeof value !== "object")
      throw new Error();
    return value;
  } catch {
    throw fail("Expected a JSON object.");
  }
}

function requiredText(value, field, max = 2000) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw fail(`${field} is required and must be at most ${max}  characters.`);
  return value.trim();
}

function normalizeArticle(input, existing = {}) {
  const row = { ...existing, ...input };
  const slug = requiredText(row.slug, "Slug", 120);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    throw fail("Use lowercase letters, numbers and hyphens only.");
  if (!["draft", "published"].includes(row.status))
    throw fail("Invalid post status.");
  const date = row.published_date || now();
  if (!Number.isFinite(Date.parse(date))) throw fail("Invalid publication date.");
  const cover = row.cover_image || "/art/01.svg";
  if (!/^\/art\/0[1-6]\.svg$/.test(cover)) throw fail("Choose a local cover image.");
  return {
    id: existing.id || randomUUID(),
    title: requiredText(row.title, "Title", 160),
    slug,
    subtitle: String(row.subtitle || "").slice(0, 300),
    body: requiredText(row.body, "Body", 50000),
    cover_image: cover,
    author: String(row.author || "Canvas Journal").slice(0, 80),
    status: row.status,
    tags: Array.isArray(row.tags)
      ? row.tags
          .filter((t) => typeof t === "string")
          .slice(0, 8)
          .map((t) => t.slice(0, 40))
      : [],
    published_date: date,
    default_locale: "en",
    translations: [],
    cta_path: "/ArtRoom",
  };
}

export async function createApi({
  dbFile,
  mediaDir = resolve(root, "data/media"),
} = {}) {
  const store = await createStore(dbFile);
  await mkdir(mediaDir, { recursive: true });
  return async function api(req, res, next) {
    const url = new URL(req.url, "http://localhost");
    const path = url.pathname;
    if (!path.startsWith("/api/") && !path.startsWith("/media/")) return next();
    const send = (data, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      // Local demo API: reject cross-origin mutations, bind the server to loopback.
      if (!["GET", "HEAD"].includes(req.method)) {
        const origin = req.headers.origin;
        if (origin && new URL(origin).host !== req.headers.host)
          throw fail("Only same-origin requests are allowed.", 403);
        if (!req.headers["content-type"]?.startsWith("application/json"))
          throw fail("Use application/json for Content-Type.", 415);
      }
      if (path.startsWith("/media/") && ["GET", "HEAD"].includes(req.method)) {
        const name = path.slice(7);
        if (!/^[a-f0-9-]+\.(svg|png|jpg|webp)$/.test(name))
          throw fail("Image not found.", 404);
        let bytes;
        try {
          bytes = await readFile(resolve(mediaDir, name));
        } catch (e) {
          if (e.code === "ENOENT") throw fail("Image not found.", 404);
          throw e;
        }
        const types = {
          svg: "image/svg+xml",
          png: "image/png",
          jpg: "image/jpeg",
          webp: "image/webp",
        };
        res.writeHead(200, {
          "Content-Type": types[name.split(".").at(-1)],
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy":
            "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
        });
        return res.end(req.method === "HEAD" ? undefined : bytes);
      }
      if (req.method === "GET" && path === "/api/health")
        return send({ ok: true, mode: "local-mock" });
      if (req.method === "GET" && path === "/api/user")
        return send((await store.read()).user);
      if (req.method === "PATCH" && path === "/api/user") {
        const input = await body(req);
        return send(
          await store.mutate((db) => {
            db.user.full_name = requiredText(input.full_name, "Name", 80);
            db.user.bio = String(input.bio || "").slice(0, 500);
            return db.user;
          }),
        );
      }
      if (req.method === "GET" && path === "/api/bootstrap") {
        const db = await store.read();
        return send({
          user: db.user,
          gallery: db.gallery,
          packages: db.packages,
        });
      }
      if (req.method === "GET" && path.startsWith("/api/entities/")) {
        const entity = path.slice("/api/entities/".length);
        const db = await store.read();
        const tables = {
          Article: "articles",
          SavedPrompt: "creations",
          CreditLog: "creditLogs",
          Payment: "payments",
        };
        if (!tables[entity]) throw fail("This feature is unavailable in the demo.", 404);
        let rows = db[tables[entity]];
        if (entity === "Article") {
          if (url.searchParams.has("slug"))
            rows = rows.filter((r) => r.slug === url.searchParams.get("slug"));
          if (url.searchParams.get("all") !== "true")
            rows = rows.filter((r) => r.status === "published");
          rows = [...rows].sort((a, b) =>
            b.published_date.localeCompare(a.published_date),
          );
        }
        return send({ items: rows });
      }
      if (req.method === "POST" && path === "/api/upload") {
        const input = await body(req);
        const match =
          /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
            input.data || "",
          );
        if (!match) throw fail("Only PNG, JPEG and WebP are supported.");
        const bytes = Buffer.from(match[2], "base64");
        if (bytes.length > 5 * 1024 * 1024)
          throw fail("Images must be 5 MB or smaller.", 413);
        const valid =
          match[1] === "png"
            ? bytes
                .subarray(0, 8)
                .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            : match[1] === "jpeg"
              ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
              : bytes.toString("ascii", 0, 4) === "RIFF" &&
                bytes.toString("ascii", 8, 12) === "WEBP";
        if (!valid) throw fail("Image content does not match the file type.");
        const name = `${randomUUID()}.${match[1] === "jpeg" ? "jpg" : match[1]}`;
        await writeFile(resolve(mediaDir, name), bytes);
        return send({ file_url: `/media/${name}` });
      }
      if (req.method === "POST" && path.startsWith("/api/functions/")) {
        const name = path.slice("/api/functions/".length);
        const input = await body(req);
        if (["generate_image", "edit_image"].includes(name)) {
          const prompt = requiredText(input.prompt, "Prompt");
          const ratio = input.aspect_ratio || "1:1";
          if (!sizes[ratio]) throw fail("Unsupported aspect ratio.");
          const style = input.style || "dream";
          if (!styles.includes(style)) throw fail("Unsupported style.");
          const [width, height] = sizes[ratio];
          let source;
          if (name === "edit_image") {
            const imageUrl = input.image_url;
            if (
              typeof imageUrl !== "string" ||
              !/^\/media\/[a-f0-9-]+\.(png|jpg|webp)$/.test(imageUrl)
            )
              throw fail("Upload a reference image first.");
            let bytes;
            try {
              bytes = await readFile(resolve(mediaDir, imageUrl.slice(7)));
            } catch {
              throw fail("Reference image missing. Upload it again.");
            }
            const type = imageUrl.endsWith(".jpg")
              ? "jpeg"
              : imageUrl.split(".").at(-1);
            source = `data:image/${type};base64,${bytes.toString("base64")}`;
          } else {
            let hash = 0;
            for (const ch of prompt)
              hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
            source = `data:image/svg+xml;base64,${(await readFile(resolve(root, `public/art/0${(hash % 6) + 1}.svg`))).toString("base64")}`;
          }
          const filter =
            style === "mono"
              ? '<feColorMatrix type="saturate" values="0"/>'
              : style === "warm"
                ? '<feColorMatrix type="matrix" values="1.1 0 0 0 .05 0 .9 0 0 .02 0 0 .75 0 0 0 0 0 1 0"/>'
                : '<feColorMatrix type="saturate" values="1.3"/>';
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>${escapeXml(prompt)}</title><defs><filter id="tone">${filter}</filter></defs><rect width="100%" height="100%" fill="#ede8e0"/><image href="${source}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" filter="url(#tone)"/><rect y="${height - 70}" width="100%" height="70" fill="#15171a" fill-opacity=".8"/><text x="32" y="${height - 28}" font-family="sans-serif" font-size="18" fill="white">CANVAS · LOCAL MOCK / ${name === "edit_image" ? "IMAGE STUDY" : "VISUAL STUDY"}</text></svg>`;
          const id = randomUUID();
          const imageUrl = `/media/${id}.svg`;
          await writeFile(resolve(mediaDir, `${id}.svg`), svg);
          const creation = await store.mutate((db) => {
            if (db.user.credits < 5)
              throw fail("Insufficient credits. Add demo credits on your profile page.", 402);
            const item = {
              id,
              user_id: db.user.id,
              prompt,
              image_url: imageUrl,
              thumbnail_url: imageUrl,
              image_size: ratio,
              media_type: "image",
              model_used: "Local mock",
              mode: name === "edit_image" ? "image-to-image" : "text-to-image",
              style,
              source_image: input.image_url || null,
              created_date: now(),
            };
            db.creations.unshift(item);
            db.user.credits -= 5;
            db.creditLogs.unshift({
              id: randomUUID(),
              amount: -5,
              description: name === "edit_image" ? "Image to image preview" : "Text to image preview",
              created_date: now(),
            });
            return item;
          });
          return send({
            success: true,
            imageData: imageUrl,
            allImages: [imageUrl],
            creation,
            mock: true,
          });
        }
        if (name === "deleteSavedPrompt") {
          return send(
            await store.mutate((db) => {
              if (!db.creations.some((r) => r.id === input.id))
                throw fail("Creation not found.", 404);
              db.creations = db.creations.filter((r) => r.id !== input.id);
              return { success: true };
            }),
          );
        }
        if (name === "journalApi") {
          if (input.action === "list")
            return send({ items: (await store.read()).articles });
          return send(
            await store.mutate((db) => {
              const existing = db.articles.find((r) =>
                input.id ? r.id === input.id : r.slug === input.slug,
              );
              if (input.action === "delete") {
                if (!existing) throw fail("Article not found.", 404);
                db.articles = db.articles.filter((r) => r.id !== existing.id);
                return { success: true, deleted_id: existing.id };
              }
              if (!["create", "update"].includes(input.action))
                throw fail("Unsupported article action.");
              if (input.action === "update" && !existing)
                throw fail("Article not found.", 404);
              const row = normalizeArticle(
                input.data || {},
                input.action === "update" ? existing : {},
              );
              if (
                db.articles.some((r) => r.slug === row.slug && r.id !== row.id)
              )
                throw fail("Slug already taken.", 409);
              if (input.action === "create") db.articles.unshift(row);
              else
                db.articles = db.articles.map((r) =>
                  r.id === row.id ? row : r,
                );
              return { success: true, article: row };
            }),
          );
        }
        if (name === "mockCheckout") {
          const key = requiredText(input.idempotency_key, "Request ID", 100);
          return send(
            await store.mutate((db) => {
              const previous = db.payments.find(
                (p) => p.idempotency_key === key,
              );
              if (previous)
                return {
                  success: true,
                  payment: previous,
                  user: db.user,
                  mock: true,
                };
              const pack = db.packages.find((p) => p.id === input.package_id);
              if (!pack) throw fail("Choose a valid credit pack.");
              if (!["success", "cancel", "failure"].includes(input.outcome))
                throw fail("Choose a payment outcome.");
              const payment = {
                id: randomUUID(),
                idempotency_key: key,
                package_id: pack.id,
                amount: pack.price,
                credits: pack.credits,
                status: input.outcome,
                created_date: now(),
                mock: true,
              };
              db.payments.unshift(payment);
              if (input.outcome === "success") {
                db.user.credits += pack.credits;
                db.user.is_paid = true;
                db.creditLogs.unshift({
                  id: randomUUID(),
                  amount: pack.credits,
                  description: `Demo top-up · ${pack.name}`,
                  created_date: now(),
                });
              }
              return { success: true, payment, user: db.user, mock: true };
            }),
          );
        }
        throw fail("This feature is unavailable in the demo.", 404);
      }
      throw fail("Unknown endpoint or unsupported method.", 404);
    } catch (error) {
      if (!error.status) console.error(error);
      send(
        {
          error: error.status
            ? error.message
            : "Local server error. Check the terminal.",
        },
        error.status || 500,
      );
    }
  };
}
