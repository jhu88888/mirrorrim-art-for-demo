import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import { api } from "../api/client";
import { Loading, Notice } from "../App";
import Modal from "../Modal";
const date = (value) =>
  new Date(value).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
const blankArticle = {
  title: "",
  subtitle: "",
  slug: "",
  body: "",
  cover_image: "/art/01.svg",
  status: "published",
  author: "Canvas Journal",
  tags: ["视觉手记"],
};
function ArticleEditor({ article, onClose, onSaved }) {
  const [form, setForm] = useState(article || blankArticle);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.invoke("journalApi", {
        action: article ? "update" : "create",
        id: article?.id,
        data: form,
      });
      await onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={article ? "编辑手记" : "写一篇手记"}
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="editor-fields">
          <div className="field">
            <label htmlFor="article-title">标题</label>
            <input
              id="article-title"
              value={form.title}
              onChange={(e) => field("title", e.target.value)}
              required
              maxLength={160}
            />
          </div>
          <div className="field">
            <label htmlFor="article-slug">文章路径（英文或数字）</label>
            <input
              id="article-slug"
              value={form.slug}
              onChange={(e) => field("slug", e.target.value)}
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              placeholder="my-visual-notes"
            />
          </div>
          <div className="field">
            <label htmlFor="article-subtitle">摘要</label>
            <input
              id="article-subtitle"
              value={form.subtitle}
              onChange={(e) => field("subtitle", e.target.value)}
              maxLength={300}
            />
          </div>
          <div className="form-columns">
            <div className="field">
              <label htmlFor="cover">封面</label>
              <select
                id="cover"
                value={form.cover_image}
                onChange={(e) => field("cover_image", e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={`/art/0${n}.svg`}>
                    视觉习作 0{n}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="article-status">状态</label>
              <select
                id="article-status"
                value={form.status}
                onChange={(e) => field("status", e.target.value)}
              >
                <option value="published">已发布</option>
                <option value="draft">草稿</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="article-body">正文（Markdown）</label>
            <textarea
              id="article-body"
              rows={10}
              value={form.body}
              onChange={(e) => field("body", e.target.value)}
              required
              maxLength={50000}
            />
          </div>
          <Notice error>{error}</Notice>
          <button className="button primary" type="submit">
            {busy ? "保存中…" : "保存到本地"}
          </button>
        </fieldset>
      </form>
    </Modal>
  );
}
export function Journal() {
  const [articles, setArticles] = useState(null);
  const [editing, setEditing] = useState(undefined);
  const [manage, setManage] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState("");
  async function load() {
    const { items } = await api.list("Article", { all: true });
    setArticles(items);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function remove(article) {
    if (!window.confirm(`删除「${article.title}」？`)) return;
    setDeleting(article.id);
    setError("");
    try {
      await api.invoke("journalApi", { action: "delete", id: article.id });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setDeleting("");
    }
  }
  return (
    <main className="page journal">
      <div className="journal-header">
        <div>
          <p className="eyebrow">THE CANVAS JOURNAL</p>
          <h1>
            视觉<em>手记。</em>
          </h1>
          <p className="subtitle">关于图像、想象与创作的持续探索。</p>
        </div>
        <div className="journal-tools">
          <button
            className="button secondary"
            onClick={() => setManage(!manage)}
          >
            {manage ? "返回阅读" : "管理本地文章"}
          </button>
          {manage && (
            <button className="button primary" onClick={() => setEditing(null)}>
              ＋ 写手记
            </button>
          )}
        </div>
      </div>
      <Notice error>{error}</Notice>
      {!articles && !error ? (
        <Loading />
      ) : (
        <div className="journal-grid">
          {articles
            ?.filter((a) => manage || a.status === "published")
            .map((article, i) => (
              <article
                key={article.id}
                className={`journal-card ${i === 0 ? "featured" : ""}`}
              >
                <Link to={`/journal/${article.slug}`}>
                  <div className="journal-cover">
                    <img src={article.cover_image} alt={article.title} />
                    <span className="image-arrow">↗</span>
                  </div>
                  <div className="journal-copy">
                    <p className="eyebrow">
                      {article.tags?.join(" / ")}
                      {article.status === "draft" ? " · 草稿" : ""}
                    </p>
                    <h2>{article.title}</h2>
                    <p>{article.subtitle}</p>
                    <small>
                      {date(article.published_date)} · {article.author}
                    </small>
                  </div>
                </Link>
                {manage && (
                  <div className="article-actions">
                    <button onClick={() => setEditing(article)}>编辑</button>
                    <button
                      disabled={Boolean(deleting)}
                      onClick={() => remove(article)}
                    >
                      {deleting === article.id ? "删除中…" : "删除"}
                    </button>
                  </div>
                )}
              </article>
            ))}
        </div>
      )}
      {articles &&
        !articles.filter((a) => manage || a.status === "published").length && (
          <div className="empty">
            <h2>留白，也是新的开始。</h2>
            <p>还没有已发布的手记，可以在「管理本地文章」里添加。</p>
          </div>
        )}
      {editing !== undefined && (
        <ArticleEditor
          article={editing}
          onClose={() => setEditing(undefined)}
          onSaved={async () => {
            await load();
            setEditing(undefined);
          }}
        />
      )}
    </main>
  );
}
export function JournalArticle() {
  const { slug } = useParams();
  const [article, setArticle] = useState(undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    setArticle(undefined);
    setError("");
    api
      .list("Article", { slug, all: true })
      .then(({ items }) => {
        if (alive) setArticle(items[0] || null);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [slug]);
  if (error)
    return (
      <main className="page">
        <Notice error>{error}</Notice>
      </main>
    );
  if (article === undefined) return <Loading />;
  if (!article)
    return (
      <main className="page empty">
        <h1>这篇手记还未写下。</h1>
        <Link className="button secondary" to="/journal">
          返回 Journal
        </Link>
      </main>
    );
  return (
    <main className="article page">
      <Link className="back-link" to="/journal">
        ← 返回 Journal
      </Link>
      <header className="article-header">
        <p className="eyebrow">
          VISUAL NOTES {article.status === "draft" ? "· 本地草稿预览" : ""}
        </p>
        <h1>{article.title}</h1>
        <p>{article.subtitle}</p>
        <small>
          {article.author} · {date(article.published_date)}
        </small>
      </header>
      <img
        className="article-hero"
        src={article.cover_image}
        alt={article.title}
      />
      <div className="prose">
        <Markdown
          components={{
            img: ({ alt }) => <span className="muted">[图片：{alt}]</span>,
            a: ({ children, href }) =>
              href?.startsWith("/") && !href.startsWith("//") ? (
                <Link to={href}>{children}</Link>
              ) : (
                <span>{children}</span>
              ),
          }}
        >
          {article.body}
        </Markdown>
      </div>
      <section className="article-cta">
        <span className="eyebrow">TAKE AN IDEA WITH YOU</span>
        <h2>把灵感带回创作。</h2>
        <Link className="button primary" to="/ArtRoom">
          在 Art Room 里试试 ↗
        </Link>
      </section>
    </main>
  );
}
