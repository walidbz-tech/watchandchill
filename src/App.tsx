import { useEffect } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./lib/auth";
import { refreshTrendingIfStale } from "./lib/trendingRefresh";
import Calendar from "./pages/Calendar";
import Compare from "./pages/Compare";
import Detail from "./pages/Detail";
import Feed from "./pages/Feed";
import Friends from "./pages/Friends";
import Home from "./pages/Home";
import Invite, { PENDING_INVITE_KEY } from "./pages/Invite";
import Library from "./pages/Library";
import Login from "./pages/Login";
import Stats from "./pages/Stats";
import Trending from "./pages/Trending";

export default function App() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Page Trending : si la dernière mise à jour date de plus de 7 jours, on la relance en arrière-plan
  useEffect(() => {
    void refreshTrendingIfStale();
  }, []);

  // Un ami a ouvert un lien d'invitation avant de se connecter : une fois connecté, on l'y ramène
  useEffect(() => {
    if (!session || location.pathname.startsWith("/invite/")) return;
    let code: string | null = null;
    try {
      code = localStorage.getItem(PENDING_INVITE_KEY);
    } catch {
      /* stockage indisponible */
    }
    if (code) navigate(`/invite/${code}`, { replace: true });
  }, [session, location.pathname, navigate]);

  return (
    <>
      <header className="topbar">
        <Link to="/" className="logo">watchAndChill</Link>
        <nav className="tabs" aria-label="Main">
          <NavLink to="/trending">Trending</NavLink>
          {session ? (
            <>
              <NavLink to="/library">My list</NavLink>
              <NavLink to="/calendar">Calendar</NavLink>
              <NavLink to="/feed">Activity</NavLink>
              <NavLink to="/friends">Friends</NavLink>
              <NavLink to="/stats">Stats</NavLink>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </nav>
        {session && (
          <button className="link signout" onClick={signOut}>Sign out</button>
        )}
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/library" element={<Library />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/trending" element={<Trending />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/friends/:id" element={<Compare />} />
          <Route path="/invite/:code" element={<Invite />} />
          <Route path="/:kind/:id" element={<Detail />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
