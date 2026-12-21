import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import { api } from "../api/client";
import { Loading, Notice } from "../App";
import Modal from "../Modal";
const date = (value) =>
  new Date(value).toLocaleDateString("en-US", {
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
  tags: ["Visual Notes"],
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
      title={article ? "Edit post" : "New post"}
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="editor-fields">
          <div className="field">
            <label htmlFor="article-title">Title</label>
            <input
              id="article-title"
              value={form.title}
              onChange={(e) => field("title", e.target.value)}
              required
              maxLength={160}
            />
          </div>
          <div className="field">
            <label htmlFor="article-slug">URL slug</label>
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
            <label htmlFor="article-subtitle">Summary</label>
            <input
              id="article-subtitle"
              value={form.subtitle}
              onChange={(e) => field("subtitle", e.target.value)}
              maxLength={300}
            />
          </div>
          <div className="form-columns">
            <div className="field">
              <label htmlFor="cover">Cover</label>
              <select
                id="cover"
                value={form.cover_image}
                onChange={(e) => field("cover_image", e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={`/art/0${n}.svg`}>
                    Study 0{n}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="article-status">Status</label>
              <select
                id="article-status"
                value={form.status}
                onChange={(e) => field("status", e.target.value)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="article-body">Body (Markdown)</label>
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
            {busy ? "Saving…" : "Save locally"}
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
    if (!window.confirm(`Delete “${article.title}”?`)) return;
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
            Visual <em>Notes</em>
          </h1>
          <p className="subtitle">Notes on images, imagination and the creative process.</p>
        </div>
        <div className="journal-tools">
          <button
            className="button secondary"
            onClick={() => setManage(!manage)}
          >
            {manage ? "Back to reading" : "Manage posts"}
          </button>
          {manage && (
            <button className="button primary" onClick={() => setEditing(null)}>
              ＋ New post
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
                      {article.status === "draft" ? " · Draft" : ""}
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
                    <button onClick={() => setEditing(article)}>Edit</button>
                    <button
                      disabled={Boolean(deleting)}
                      onClick={() => remove(article)}
                    >
                      {deleting === article.id ? "Deleting…" : "Delete"}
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
            <h2>A blank page awaits.</h2>
            <p>No published posts yet. Open Manage posts to add one.</p>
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
        <h1>Post not found.</h1>
        <Link className="button secondary" to="/journal">
          Back to Journal
        </Link>
      </main>
    );
  return (
    <main className="article page">
      <Link className="back-link" to="/journal">
        ← Back to Journal
      </Link>
      <header className="article-header">
        <p className="eyebrow">
          VISUAL NOTES {article.status === "draft" ? "· Draft preview" : ""}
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
            img: ({ alt }) => <span className="muted">[Image: {alt}]</span>,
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
        <h2>Take this idea into the studio.</h2>
        <Link className="button primary" to="/ArtRoom">
          Try it in Art Room ↗
        </Link>
      </section>
    </main>
  );
}
