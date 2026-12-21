import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { GradesPage } from "./pages/GradesPage";
import { StudyMapPage } from "./pages/StudyMapPage";
import { SchedulePage } from "./pages/SchedulePage";
import { SchemesPage } from "./pages/SchemesPage";
import { DiscussionsPage } from "./pages/DiscussionsPage";
import { AdminPage } from "./pages/AdminPage";

export function App() {
  return (
    <BrowserRouter>
      <nav className="nav">
        <Link to="/">Beranda</Link>
        <Link to="/grades">Nilai</Link>
        <Link to="/academic/study-map">Peta Studi</Link>
        <Link to="/schedule">Jadwal</Link>
        <Link to="/schemes">Skema</Link>
        <Link to="/discussions">Diskusi</Link>
        <Link to="/admin">Admin</Link>
      </nav>
      <Routes>
        <Route path="/" element={<GradesPage />} />
        <Route path="/grades" element={<GradesPage />} />
        <Route path="/academic/study-map" element={<StudyMapPage />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/schemes" element={<SchemesPage />} />
        <Route path="/discussions" element={<DiscussionsPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </BrowserRouter>
  );
}
