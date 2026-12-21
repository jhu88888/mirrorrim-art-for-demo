import React, { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { api } from "../api/client";
import { Notice, useDemo } from "../App";
const styleNames = { dream: "柔和梦境", warm: "暖色胶片", mono: "黑白光影" };
const readFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("无法读取图片"));
    reader.readAsDataURL(file);
  });
export default function ArtRoom() {
  const [params] = useSearchParams();
  const { user, refresh } = useDemo();
  const [mode, setMode] = useState("text-to-image");
  const [prompt, setPrompt] = useState(
    params.get("prompt") ||
      "午后阳光下的静谧建筑，柔和的暖色调，留白与自然的光影",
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
        throw new Error("请选择 PNG、JPEG 或 WebP 图片");
      if (file.size > 5 * 1024 * 1024) throw new Error("图片不能超过 5 MB");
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
      setMessage("模拟作品已保存到本地创作记录。");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!selected || !window.confirm("删除这条本地创作记录？")) return;
    setDeleting(true);
    setError("");
    try {
      await api.invoke("deleteSavedPrompt", { id: selected.id });
      const next = history.filter((r) => r.id !== selected.id);
      setHistory(next);
      setSelected(next[0] || null);
      setMessage("创作记录已删除。");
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
        <div className="segmented" aria-label="创作模式">
          <button
            className={mode === "text-to-image" ? "active" : ""}
            disabled={busy}
            onClick={() => setMode("text-to-image")}
          >
            ✧ 文生图
          </button>
          <button
            className={mode === "image-to-image" ? "active" : ""}
            disabled={busy}
            onClick={() => setMode("image-to-image")}
          >
            ▧ 图生图
          </button>
        </div>
        <form onSubmit={generate}>
          <fieldset disabled={busy || uploading}>
            {mode === "image-to-image" && (
              <div className="field">
                <label htmlFor="reference">参考图片</label>
                <label className="upload-zone" htmlFor="reference">
                  {source ? (
                    <img src={source} alt="上传的参考图片" />
                  ) : (
                    <>
                      <span className="upload-icon">＋</span>
                      <strong>选择一张参考图</strong>
                      <small>PNG / JPEG / WebP · 最大 5 MB</small>
                    </>
                  )}
                  <input
                    id="reference"
                    aria-label="上传参考图片"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={upload}
                  />
                </label>
                {source && <small>点击图片可重新上传</small>}
              </div>
            )}
            <div className="field">
              <label htmlFor="prompt">
                {mode === "text-to-image" ? "描述你的想象" : "描述你想做的改变"}
                <span>{prompt.length}/2000</span>
              </label>
              <textarea
                id="prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={2000}
                rows={6}
                required
                placeholder="光线、色彩、情绪…让想法自然流动。"
              />
              <small>尽管大胆想象，让细节带来不同。</small>
            </div>
            <div className="field">
              <label htmlFor="style">视觉风格</label>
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
              <label>画幅比例</label>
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
                    ? "本地示例作品 · 不调用 AI 服务"
                    : "参考图色调预览 · 不做语义重绘"}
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
              {busy ? "正在创作…" : "生成作品"} <span>✧ 5 积分</span>
            </button>
          </fieldset>
        </form>
        <div className="balance">
          可用演示积分 <strong>{user.credits}</strong>
          <Link to="/Profile">模拟充值 ↗</Link>
        </div>
        {uploading && <Notice>正在上传图片…</Notice>}
        <Notice error>{error}</Notice>
        <Notice>{message}</Notice>
      </aside>
      <section className="studio-canvas">
        <div className="canvas-top">
          <span className="eyebrow">THE CANVAS</span>
          <span className="muted">想法，在这里变得可见。</span>
        </div>
        <div className={`preview ${busy ? "is-busy" : ""}`}>
          {selected ? (
            <img src={selected.image_url} alt={selected.prompt} />
          ) : (
            <div className="empty">
              <span className="empty-symbol">✳</span>
              <h2>你的下一份灵感</h2>
              <p>写下一段描述，开始第一次创作。</p>
            </div>
          )}
          {busy && (
            <div className="working">
              <span className="spinner" />
              正在准备模拟作品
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
                下载 ↓
              </a>
              <button
                className="icon-button"
                disabled={busy || deleting}
                onClick={remove}
                aria-label="删除当前作品"
              >
                {deleting ? "删除中…" : "删除"}
              </button>
            </div>
          </div>
        )}
        <section className="recent">
          <div className="recent-title">
            <h2>
              最近创作 <span>{history.length}</span>
            </h2>
            <small>保存在本地，随时回来看看</small>
          </div>
          <div className="recent-grid">
            {history.map((item) => (
              <button
                key={item.id}
                aria-label={`查看作品：${item.prompt}`}
                aria-pressed={selected?.id === item.id}
                className={selected?.id === item.id ? "selected" : ""}
                onClick={() => setSelected(item)}
              >
                <img src={item.thumbnail_url} alt={item.prompt} />
              </button>
            ))}
            {!history.length && (
              <p className="muted">还没有作品，从一个想法开始吧。</p>
            )}
          </div>
        </section>
      </section>
    </main>
  );
}
