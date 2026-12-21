import React, { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { api } from "../api/client";
import { Notice, useDemo } from "../App";
const styleNames = { dream: "Soft dream", warm: "Warm film", mono: "Monochrome" };
const readFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read the image."));
    reader.readAsDataURL(file);
  });
export default function ArtRoom() {
  const [params] = useSearchParams();
  const { user, refresh } = useDemo();
  const [mode, setMode] = useState("text-to-image");
  const [prompt, setPrompt] = useState(
    params.get("prompt") ||
      "Quiet architecture in warm afternoon light, with open space and soft shadows",
  );
  const [ratio, setRatio] = useState("4:5");
  const [style, setStyle] = useState("dream");
  const [source, setSource] = useState("");
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    api
      .list("SavedPrompt")
      .then(({ items }) => {
        if (alive) {
          setHistory(items);
          setSelected(items[0] || null);
        }
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
        throw new Error("Choose a PNG, JPEG or WebP image.");
      if (file.size > 5 * 1024 * 1024) throw new Error("Images must be 5 MB or smaller.");
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      const result = await api.upload(await readFile(file));
      setSource(result.file_url);
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }
  async function generate(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.invoke(
        mode === "text-to-image" ? "generate_image" : "edit_image",
        {
          prompt,
          aspect_ratio: ratio,
          style,
          ...(mode === "image-to-image" ? { image_url: source } : {}),
        },
      );
      setSelected(data.creation);
      setHistory((rows) => [data.creation, ...rows]);
      setMessage("Image saved to local history.");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!selected || !window.confirm("Delete this creation from your local history?")) return;
    setDeleting(true);
    setError("");
    try {
      await api.invoke("deleteSavedPrompt", { id: selected.id });
      const next = history.filter((r) => r.id !== selected.id);
      setHistory(next);
      setSelected(next[0] || null);
      setMessage("Creation deleted.");
    } catch (e) {
      setError(e.message);
    } finally {
      setDeleting(false);
    }
  }
  return (
    <main className="studio">
      <aside className="studio-controls">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR CREATIVE SPACE</p>
            <h1>
              Art Room
              <span className="small-dot" />
            </h1>
          </div>
          <span className="outline-pill">IMAGE</span>
        </div>
        <div className="segmented" aria-label="Creation mode">
          <button
            className={mode === "text-to-image" ? "active" : ""}
            disabled={busy}
            onClick={() => setMode("text-to-image")}
          >
            ✧ Text to image
          </button>
          <button
            className={mode === "image-to-image" ? "active" : ""}
            disabled={busy}
            onClick={() => setMode("image-to-image")}
          >
            ▧ Image to image
          </button>
        </div>
        <form onSubmit={generate}>
          <fieldset disabled={busy || uploading}>
            {mode === "image-to-image" && (
              <div className="field">
                <label htmlFor="reference">Reference image</label>
                <label className="upload-zone" htmlFor="reference">
                  {source ? (
                    <img src={source} alt="Uploaded reference image" />
                  ) : (
                    <>
                      <span className="upload-icon">＋</span>
                      <strong>Choose a reference image</strong>
                      <small>PNG / JPEG / WebP · 5 MB max</small>
                    </>
                  )}
                  <input
                    id="reference"
                    aria-label="Upload reference image"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={upload}
                  />
                </label>
                {source && <small>Click the image to replace it</small>}
              </div>
            )}
            <div className="field">
              <label htmlFor="prompt">
                {mode === "text-to-image" ? "Describe your image" : "Describe your changes"}
                <span>{prompt.length}/2000</span>
              </label>
              <textarea
                id="prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={2000}
                rows={6}
                required
                placeholder="Describe the light, colors and mood…"
              />
              <small>Try adding details about texture or lighting.</small>
            </div>
            <div className="field">
              <label htmlFor="style">Visual style</label>
              <select
                id="style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
              >
                {Object.entries(styleNames).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Aspect ratio</label>
              <div className="ratios">
                {["1:1", "4:5", "16:9"].map((r) => (
                  <button
                    key={r}
                    className={ratio === r ? "active" : ""}
                    type="button"
                    aria-pressed={ratio === r}
                    onClick={() => setRatio(r)}
                  >
                    <span style={{ aspectRatio: r.replace(":", "/") }} />
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="model-note">
              <span className="status-dot" />
              <div>
                <strong>Local Studio</strong>
                <small>
                  {mode === "text-to-image"
                    ? "Local samples · No AI calls"
                    : "Color filters only, no AI edits"}
                </small>
              </div>
              <span>MOCK</span>
            </div>
            <button
              className="button primary generate"
              type="submit"
              disabled={
                !prompt.trim() || (mode === "image-to-image" && !source)
              }
            >
              {busy ? "Creating…" : "Generate"} <span>✧ 5 credits</span>
            </button>
          </fieldset>
        </form>
        <div className="balance">
          Available credits <strong>{user.credits}</strong>
          <Link to="/Profile">Add credits ↗</Link>
        </div>
        {uploading && <Notice>Uploading image…</Notice>}
        <Notice error>{error}</Notice>
        <Notice>{message}</Notice>
      </aside>
      <section className="studio-canvas">
        <div className="canvas-top">
          <span className="eyebrow">THE CANVAS</span>
          <span className="muted">Your image preview</span>
        </div>
        <div className={`preview ${busy ? "is-busy" : ""}`}>
          {selected ? (
            <img src={selected.image_url} alt={selected.prompt} />
          ) : (
            <div className="empty">
              <span className="empty-symbol">✳</span>
              <h2>Your next creation</h2>
              <p>Enter a prompt to create your first image.</p>
            </div>
          )}
          {busy && (
            <div className="working">
              <span className="spinner" />
              Preparing image preview
            </div>
          )}
        </div>
        {selected && (
          <div className="preview-info">
            <div>
              <span className="eyebrow">
                {selected.mode === "image-to-image"
                  ? "IMAGE TO IMAGE"
                  : "TEXT TO IMAGE"}{" "}
                · MOCK
              </span>
              <p>{selected.prompt}</p>
            </div>
            <div className="preview-actions">
              <a
                className="button secondary"
                href={selected.image_url}
                download={`canvas-${selected.id}.svg`}
              >
                Download ↓
              </a>
              <button
                className="icon-button"
                disabled={busy || deleting}
                onClick={remove}
                aria-label="Delete current image"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        )}
        <section className="recent">
          <div className="recent-title">
            <h2>
              Recent creations <span>{history.length}</span>
            </h2>
            <small>Saved on this device</small>
          </div>
          <div className="recent-grid">
            {history.map((item) => (
              <button
                key={item.id}
                aria-label={`View creation: ${item.prompt}`}
                aria-pressed={selected?.id === item.id}
                className={selected?.id === item.id ? "selected" : ""}
                onClick={() => setSelected(item)}
              >
                <img src={item.thumbnail_url} alt={item.prompt} />
              </button>
            ))}
            {!history.length && (
              <p className="muted">No images yet. Start with a prompt.</p>
            )}
          </div>
        </section>
      </section>
    </main>
  );
}
