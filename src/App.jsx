import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  BrowserRouter,
  NavLink,
  Link,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { api } from "./api/client";
import Home from "./pages/Home";
import ArtRoom from "./pages/ArtRoom";
import { Journal, JournalArticle } from "./pages/Journal";
import Profile from "./pages/Profile";

const DemoContext = createContext(null);
export const useDemo = () => useContext(DemoContext);
export function Notice({ children, error = false }) {
  return children ? (
    <div
      className={`notice ${error ? "error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {children}
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <span className="spinner" />
      正在准备你的创作空间…
    </div>
  );
}
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function Shell() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setData(await api.bootstrap());
      setError("");
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }, []);
  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);
  return (
    <DemoContext.Provider value={{ ...data, refresh }}>
      <ScrollReset />
      <header className="header">
        <Link to="/" className="wordmark" aria-label="Canvas Journal 首页">
          Canvas<span>journal</span>
        </Link>
        <nav aria-label="主导航">
          <NavLink to="/" end>
            首页
          </NavLink>
          <NavLink to="/ArtRoom">Art Room</NavLink>
          <NavLink to="/journal">Journal</NavLink>
        </nav>
        <div className="header-right">
          <span className="demo-pill">
            <i />
            LOCAL DEMO
          </span>
          <NavLink className="account" to="/Profile">
            <span className="avatar">C</span>
            <span>{data?.user.credits ?? "—"} 积分</span>
          </NavLink>
        </div>
      </header>
      {error ? (
        <main className="page">
          <Notice error>{error}。请确认本地服务正在运行。</Notice>
          <button onClick={() => refresh().catch(() => {})}>重试</button>
        </main>
      ) : !data ? (
        <Loading />
      ) : (
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/Home" element={<Home />} />
          <Route path="/ArtRoom" element={<ArtRoom />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/journal/:slug" element={<JournalArticle />} />
          <Route path="/Profile" element={<Profile />} />
          <Route
            path="*"
            element={
              <main className="page empty">
                <p className="eyebrow">A LITTLE LESS, A LITTLE BETTER</p>
                <h1>这个空间暂未开放</h1>
                <p>当前 demo 保留 Art Room、Journal 和个人页面。</p>
                <Link className="button primary" to="/ArtRoom">
                  前往 Art Room ↗
                </Link>
              </main>
            }
          />
        </Routes>
      )}
      <footer>
        <span>Canvas Journal © 2026</span>
        <span>色彩 · 图像 · 手记</span>
        <span>本地演示 · 无真实生成或扣款</span>
      </footer>
    </DemoContext.Provider>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
