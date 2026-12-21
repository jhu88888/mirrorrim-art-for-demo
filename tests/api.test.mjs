import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApi } from "../server/api.mjs";

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "canvas-test-"));
  const options = {
    dbFile: join(dir, "db.json"),
    mediaDir: join(dir, "media"),
  };
  const api = await createApi(options);
  const server = createServer((req, res) =>
    api(req, res, () => {
      res.writeHead(404);
      res.end();
    }),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  const request = async (path, data, method = "POST", headers = {}) => {
    const response = await fetch(
      base + path,
      data === undefined
        ? {}
        : {
            method,
            headers: { "Content-Type": "application/json", ...headers },
            body: JSON.stringify(data),
          },
    );
    return { status: response.status, data: await response.json() };
  };
  return { request, base, options };
}

test("anonymous bootstrap, published journal, no cloud endpoints", async (t) => {
  const { request } = await fixture(t);
  const { data } = await request("/api/bootstrap");
  assert.equal(data.user.id, "demo-user");
  assert.equal(data.gallery.length, 6);
  assert.equal((await request("/api/entities/Article")).data.items.length, 3);
  assert.equal(
    (await request("/api/functions/createCheckoutSession", {})).status,
    404,
  );
  assert.equal(
    (await request("/api/functions/generate_video", {})).status,
    404,
  );
  assert.equal((await request("/api/entities/Workspace")).status, 404);
});

test("profile persistence and credits cannot be changed via profile updates", async (t) => {
  const { request, options } = await fixture(t);
  const result = await request(
    "/api/user",
    { full_name: "Local Creator", bio: "Saved locally", credits: 999999 },
    "PATCH",
  );
  assert.equal(result.data.full_name, "Local Creator");
  assert.equal(result.data.credits, 500);
  await createApi(options); // A new server instance uses the same persisted database.
  const saved = JSON.parse(await readFile(options.dbFile, "utf8"));
  assert.equal(saved.user.bio, "Saved locally");
  assert.equal(
    (await request("/api/user", { full_name: "" }, "PATCH")).status,
    400,
  );
});

test("generation contract, escaped SVG, history, credit deduction, deletion", async (t) => {
  const { request, base } = await fixture(t);
  const result = await request("/api/functions/generate_image", {
    prompt: '<script>test & "art"</script>',
    aspect_ratio: "16:9",
    style: "mono",
  });
  assert.equal(result.status, 200);
  assert.equal(result.data.success, true);
  assert.equal(result.data.allImages[0], result.data.imageData);
  const image = await fetch(base + result.data.imageData).then((r) => r.text());
  assert.match(image, /width="1280" height="720"/);
  assert.match(image, /&lt;script&gt;/);
  assert.doesNotMatch(image, /<script>/);
  assert.equal((await request("/api/user")).data.credits, 495);
  assert.equal(
    (await request("/api/entities/SavedPrompt")).data.items[0].id,
    result.data.creation.id,
  );
  await request("/api/functions/deleteSavedPrompt", {
    id: result.data.creation.id,
  });
  assert.equal(
    (await request("/api/entities/SavedPrompt")).data.items.length,
    3,
  );
  assert.equal(
    (await request("/api/functions/generate_image", { prompt: " " })).status,
    400,
  );
  assert.equal(
    (
      await request("/api/functions/generate_image", {
        prompt: "art",
        aspect_ratio: "99:1",
      })
    ).status,
    400,
  );
});

test("image upload and reference-based local edit; reject remote references and fake uploads", async (t) => {
  const { request, base } = await fixture(t);
  const png =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWZkAAAAASUVORK5CYII=";
  const upload = await request("/api/upload", {
    data: `data:image/png;base64,${png}`,
  });
  assert.equal(upload.status, 200);
  const edited = await request("/api/functions/edit_image", {
    prompt: "warm colors",
    image_url: upload.data.file_url,
    style: "warm",
  });
  assert.equal(edited.data.success, true);
  const svg = await fetch(base + edited.data.imageData).then((r) => r.text());
  assert.ok(svg.includes(png));
  assert.ok(svg.includes("IMAGE STUDY"));
  assert.equal(
    (
      await request("/api/functions/edit_image", {
        prompt: "edit",
        image_url: "https://example.com/image.png",
      })
    ).status,
    400,
  );
  assert.equal(
    (await request("/api/upload", { data: "data:image/png;base64,SGVsbG8=" }))
      .status,
    400,
  );
  assert.equal(
    (
      await request("/api/upload", {
        data: "data:image/svg+xml;base64,PHN2Zz4=",
      })
    ).status,
    400,
  );
});

test("journal create/update/delete, published visibility, slug conflicts", async (t) => {
  const { request } = await fixture(t);
  const article = {
    title: "Test article",
    slug: "test-article",
    body: "## Hello\nWorld",
    status: "draft",
  };
  const created = await request("/api/functions/journalApi", {
    action: "create",
    data: article,
  });
  assert.equal(created.data.success, true);
  assert.equal(
    (await request("/api/entities/Article?slug=test-article")).data.items
      .length,
    0,
  );
  assert.equal(
    (await request("/api/entities/Article?all=true&slug=test-article")).data
      .items.length,
    1,
  );
  assert.equal(
    (
      await request("/api/functions/journalApi", {
        action: "create",
        data: article,
      })
    ).status,
    409,
  );
  await request("/api/functions/journalApi", {
    action: "update",
    id: created.data.article.id,
    data: { status: "published" },
  });
  assert.equal(
    (await request("/api/entities/Article?slug=test-article")).data.items
      .length,
    1,
  );
  assert.equal(
    (
      await request("/api/functions/journalApi", {
        action: "update",
        id: created.data.article.id,
        data: { cover_image: "https://example.com/a.png" },
      })
    ).status,
    400,
  );
  await request("/api/functions/journalApi", {
    action: "delete",
    id: created.data.article.id,
  });
  assert.equal(
    (await request("/api/entities/Article?all=true")).data.items.length,
    3,
  );
});

test("mock checkout success/cancel/failure, idempotency and concurrent writes", async (t) => {
  const { request } = await fixture(t);
  await request("/api/functions/mockCheckout", {
    package_id: "starter",
    outcome: "cancel",
    idempotency_key: "cancel-1",
  });
  await request("/api/functions/mockCheckout", {
    package_id: "starter",
    outcome: "failure",
    idempotency_key: "fail-1",
  });
  assert.equal((await request("/api/user")).data.credits, 500);
  await Promise.all(
    Array.from({ length: 5 }, () =>
      request("/api/functions/mockCheckout", {
        package_id: "studio",
        outcome: "success",
        idempotency_key: "same-request",
      }),
    ),
  );
  assert.equal((await request("/api/user")).data.credits, 2000);
  assert.equal((await request("/api/entities/Payment")).data.items.length, 3);
  await Promise.all(
    Array.from({ length: 5 }, (_, i) =>
      request("/api/functions/generate_image", { prompt: `image ${i}` }),
    ),
  );
  assert.equal((await request("/api/user")).data.credits, 1975);
  assert.equal(
    (await request("/api/entities/SavedPrompt")).data.items.length,
    8,
  );
});

test("insufficient credits do not create a history item; same-origin mutations only", async (t) => {
  const { request, options } = await fixture(t);
  const db = JSON.parse(await readFile(options.dbFile, "utf8"));
  db.user.credits = 0;
  await writeFile(options.dbFile, JSON.stringify(db));
  assert.equal(
    (await request("/api/functions/generate_image", { prompt: "test" })).status,
    402,
  );
  assert.equal(
    (await request("/api/entities/SavedPrompt")).data.items.length,
    3,
  );
  assert.equal(
    (
      await request(
        "/api/functions/mockCheckout",
        {
          package_id: "starter",
          outcome: "success",
          idempotency_key: "cross-site",
        },
        "POST",
        { Origin: "https://example.com" },
      )
    ).status,
    403,
  );
});
