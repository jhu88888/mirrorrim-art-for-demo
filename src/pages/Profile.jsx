import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useDemo, Notice } from "../App";
import Modal from "../Modal";
const date = (value) => new Date(value).toLocaleString("zh-CN");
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
      setMessage("个人资料已保存到本地。");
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
          ? "模拟支付成功，演示积分已到账。没有发生真实扣款。"
          : data.payment.status === "cancel"
            ? "模拟支付已取消，积分未改变。"
            : "模拟支付失败，积分未改变。可以重新选择套餐重试。",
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
          <img src={user.avatar_url} alt="演示用户头像" />
        </div>
        <div>
          <p className="eyebrow">YOUR LITTLE CORNER</p>
          <h1>{user.full_name}</h1>
          <p>
            {user.email} <span className="outline-pill">演示账号</span>
          </p>
        </div>
        <div className="credit-card">
          <span>可用演示积分</span>
          <strong>{user.credits.toLocaleString()}</strong>
          <small>仅供本地 demo 使用</small>
        </div>
      </div>
      <Notice error>{error}</Notice>
      <Notice>{message}</Notice>
      <div className="profile-layout">
        <section className="panel">
          <p className="eyebrow">ABOUT YOU</p>
          <h2>个人资料</h2>
          <form onSubmit={save}>
            <fieldset disabled={saving}>
              <div className="field">
                <label htmlFor="name">显示名称</label>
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
                <label htmlFor="bio">个人简介</label>
                <textarea
                  id="bio"
                  rows={4}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  maxLength={500}
                />
              </div>
              <button className="button primary" type="submit">
                {saving ? "保存中…" : "保存资料"}
              </button>
            </fieldset>
          </form>
        </section>
        <section className="panel recharge">
          <p className="eyebrow">MORE ROOM TO CREATE</p>
          <h2>为下一份灵感充电。</h2>
          <p className="muted">
            体验完整充值流程，不需要银行卡，不会产生费用。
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
                  <small>积分</small>
                </strong>
                <p>
                  ¥{p.price}
                  <small>模拟价格</small>
                </p>
                <button
                  className={`button ${i === 1 ? "primary" : "secondary"}`}
                  onClick={() => {
                    setPayError("");
                    setSelected({ ...p, requestId: crypto.randomUUID() });
                  }}
                >
                  模拟充值
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="panel collection">
        <div className="recent-title">
          <h2>
            我的作品 <span>{creations.length}</span>
          </h2>
          <Link to="/ArtRoom">继续创作 ↗</Link>
        </div>
        <div className="profile-gallery">
          {creations.slice(0, 8).map((c) => (
            <a
              key={c.id}
              href={c.image_url}
              download={`canvas-${c.id}.svg`}
              title="下载作品"
            >
              <img src={c.image_url} alt={c.prompt} />
              <p>{c.prompt}</p>
            </a>
          ))}
        </div>
        {!creations.length && (
          <p className="muted">还没有作品，去 Art Room 留下第一份灵感吧。</p>
        )}
      </section>
      <div className="profile-layout">
        <section className="panel">
          <h2>积分记录</h2>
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
          <h2>模拟支付记录</h2>
          {!payments.length ? (
            <p className="muted">暂无记录，选择套餐即可体验模拟支付。</p>
          ) : (
            <div className="ledger">
              {payments.map((p) => (
                <div className="ledger-row" key={p.id}>
                  <div>
                    <strong>
                      ¥{p.amount} · {p.credits} 积分
                    </strong>
                    <small>{date(p.created_date)}</small>
                  </div>
                  <span className={`payment-status ${p.status}`}>
                    {
                      {
                        success: "模拟成功",
                        cancel: "已取消",
                        failure: "模拟失败",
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
        <Modal title="模拟支付" onClose={() => setSelected(null)} busy={busy}>
          <div className="checkout-summary">
            <p>{selected.name}</p>
            <strong>¥{selected.price}</strong>
            <span>{selected.credits} 演示积分</span>
          </div>
          <Notice>这是本地演示，不会连接支付平台或产生真实扣款。</Notice>
          <p>选择一个结果，体验对应的支付流程。</p>
          <Notice error>{payError}</Notice>
          <div className="checkout-actions">
            <button
              className="button primary"
              disabled={busy}
              onClick={() => checkout("success")}
            >
              {busy ? "处理中…" : "模拟支付成功"}
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => checkout("failure")}
            >
              模拟失败
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => checkout("cancel")}
            >
              取消支付
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
