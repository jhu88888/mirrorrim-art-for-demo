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
      Preparing your studio…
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
        <Link to="/" className="wordmark" aria-label="Canvas Journal home">
          Canvas<span>journal</span>
        </Link>
        <nav aria-label="Main navigation">
          <NavLink to="/" end>
            Home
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
            <span>{data?.user.credits ?? "—"} credits</span>
          </NavLink>
        </div>
      </header>
      {error ? (
        <main className="page">
          <Notice error>{error} Check that the local server is running.</Notice>
          <button onClick={() => refresh().catch(() => {})}>Retry</button>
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
                <h1>Page unavailable</h1>
                <p>Explore Art Room, Journal or your profile.</p>
                <Link className="button primary" to="/ArtRoom">
                  Open Art Room ↗
                </Link>
              </main>
            }
          />
        </Routes>
      )}
      <footer>
        <span>Canvas Journal © 2026</span>
        <span>Color · Images · Notes</span>
        <span>Local demo · No AI calls or real charges</span>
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
