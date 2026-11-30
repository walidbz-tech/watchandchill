import { Link, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import Calendar from "./pages/Calendar";
import Detail from "./pages/Detail";
import Home from "./pages/Home";
import Library from "./pages/Library";
import Login from "./pages/Login";
import Stats from "./pages/Stats";

export default function App() {
  const { session, signOut } = useAuth();
  return (
    <>
      <header className="topbar">
        <Link to="/" className="logo">watchAndChill</Link>
        <nav>
          {session ? (
            <>
              <Link to="/library">My list</Link>
              <Link to="/calendar">Calendar</Link>
              <Link to="/stats">Stats</Link>
              <button className="link" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </nav>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/library" element={<Library />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/:kind/:id" element={<Detail />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
