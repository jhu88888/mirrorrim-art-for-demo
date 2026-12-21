import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useDemo, Notice } from "../App";
import Modal from "../Modal";
const date = (value) => new Date(value).toLocaleString("en-US");
export default function Profile() {
  const { user, packages, refresh } = useDemo();
  const [form, setForm] = useState({
    full_name: user.full_name,
    bio: user.bio,
  });
  const [logs, setLogs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [creations, setCreations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [payError, setPayError] = useState("");
  async function load() {
    const [l, p, c] = await Promise.all([
      api.list("CreditLog"),
      api.list("Payment"),
      api.list("SavedPrompt"),
    ]);
    setLogs(l.items);
    setPayments(p.items);
    setCreations(c.items);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.updateUser(form);
      await refresh();
      setMessage("Profile saved locally.");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }
  async function checkout(outcome) {
    setBusy(true);
    setPayError("");
    setMessage("");
    try {
      const { data } = await api.invoke("mockCheckout", {
        package_id: selected.id,
        outcome,
        idempotency_key: selected.requestId,
      });
      await Promise.all([refresh(), load()]);
      setSelected(null);
      setMessage(
        data.payment.status === "success"
          ? "Credits added. No money was charged."
          : data.payment.status === "cancel"
            ? "Payment canceled. Your balance is unchanged."
            : "Payment failed. Your balance is unchanged. Select a pack to try again.",
      );
    } catch (e) {
      setPayError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page profile">
      <div className="profile-heading">
        <div className="profile-avatar">
          <img src={user.avatar_url} alt="Demo profile picture" />
        </div>
        <div>
          <p className="eyebrow">YOUR LITTLE CORNER</p>
          <h1>{user.full_name}</h1>
          <p>
            {user.email} <span className="outline-pill">Demo account</span>
          </p>
        </div>
        <div className="credit-card">
          <span>Available credits</span>
          <strong>{user.credits.toLocaleString()}</strong>
          <small>For local use only</small>
        </div>
      </div>
      <Notice error>{error}</Notice>
      <Notice>{message}</Notice>
      <div className="profile-layout">
        <section className="panel">
          <p className="eyebrow">ABOUT YOU</p>
          <h2>Profile</h2>
          <form onSubmit={save}>
            <fieldset disabled={saving}>
              <div className="field">
                <label htmlFor="name">Display name</label>
                <input
                  id="name"
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({ ...form, full_name: e.target.value })
                  }
                  required
                  maxLength={80}
                />
              </div>
              <div className="field">
                <label htmlFor="bio">Bio</label>
                <textarea
                  id="bio"
                  rows={4}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  maxLength={500}
                />
              </div>
              <button className="button primary" type="submit">
                {saving ? "Saving…" : "Save profile"}
              </button>
            </fieldset>
          </form>
        </section>
        <section className="panel recharge">
          <p className="eyebrow">MORE ROOM TO CREATE</p>
          <h2>Get more credits</h2>
          <p className="muted">
            Try checkout without a card or a real charge.
          </p>
          <div className="packages">
            {packages.map((p, i) => (
              <div
                key={p.id}
                className={`package ${i === 1 ? "recommended" : ""}`}
              >
                <span>{p.name}</span>
                <strong>
                  {p.credits.toLocaleString()}
                  <small>credits</small>
                </strong>
                <p>
                  ¥{p.price}
                  <small>Demo price</small>
                </p>
                <button
                  className={`button ${i === 1 ? "primary" : "secondary"}`}
                  onClick={() => {
                    setPayError("");
                    setSelected({ ...p, requestId: crypto.randomUUID() });
                  }}
                >
                  Try checkout
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="panel collection">
        <div className="recent-title">
          <h2>
            My creations <span>{creations.length}</span>
          </h2>
          <Link to="/ArtRoom">Keep creating ↗</Link>
        </div>
        <div className="profile-gallery">
          {creations.slice(0, 8).map((c) => (
            <a
              key={c.id}
              href={c.image_url}
              download={`canvas-${c.id}.svg`}
              title="Download artwork"
            >
              <img src={c.image_url} alt={c.prompt} />
              <p>{c.prompt}</p>
            </a>
          ))}
        </div>
        {!creations.length && (
          <p className="muted">Create your first image in Art Room.</p>
        )}
      </section>
      <div className="profile-layout">
        <section className="panel">
          <h2>Credit history</h2>
          <div className="ledger">
            {logs.map((l) => (
              <div className="ledger-row" key={l.id}>
                <div>
                  <strong>{l.description}</strong>
                  <small>{date(l.created_date)}</small>
                </div>
                <span className={l.amount > 0 ? "positive" : ""}>
                  {l.amount > 0 ? "+" : ""}
                  {l.amount}
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h2>Demo payments</h2>
          {!payments.length ? (
            <p className="muted">Choose a pack to try a demo payment.</p>
          ) : (
            <div className="ledger">
              {payments.map((p) => (
                <div className="ledger-row" key={p.id}>
                  <div>
                    <strong>
                      ¥{p.amount} · {p.credits} credits
                    </strong>
                    <small>{date(p.created_date)}</small>
                  </div>
                  <span className={`payment-status ${p.status}`}>
                    {
                      {
                        success: "Succeeded",
                        cancel: "Canceled",
                        failure: "Failed",
                      }[p.status]
                    }
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      {selected && (
        <Modal title="Demo checkout" onClose={() => setSelected(null)} busy={busy}>
          <div className="checkout-summary">
            <p>{selected.name}</p>
            <strong>¥{selected.price}</strong>
            <span>{selected.credits} demo credits</span>
          </div>
          <Notice>This demo does not contact a payment provider or charge you.</Notice>
          <p>Choose an outcome to preview the payment flow.</p>
          <Notice error>{payError}</Notice>
          <div className="checkout-actions">
            <button
              className="button primary"
              disabled={busy}
              onClick={() => checkout("success")}
            >
              {busy ? "Processing…" : "Simulate success"}
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => checkout("failure")}
            >
              Simulate failure
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => checkout("cancel")}
            >
              Cancel payment
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
