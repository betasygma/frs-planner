import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { GradesPage } from "./pages/GradesPage";
import { StudyMapPage } from "./pages/StudyMapPage";

export function App() {
  return (
    <BrowserRouter>
      <nav className="nav">
        <Link to="/">Beranda</Link>
        <Link to="/grades">Nilai</Link>
        <Link to="/academic/study-map">Peta Studi</Link>
      </nav>
      <Routes>
        <Route path="/" element={<GradesPage />} />
        <Route path="/grades" element={<GradesPage />} />
        <Route path="/academic/study-map" element={<StudyMapPage />} />
      </Routes>
    </BrowserRouter>
  );
}
