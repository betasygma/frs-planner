import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { GuestOnly, RequireAdmin, RequireAuth } from "./auth/RouteGuards";
import { Navigation } from "./components/Navigation";
import { ErrorBox, Spinner } from "./components/ui";
import { GradesPage } from "./pages/GradesPage";
import { StudyMapPage } from "./pages/StudyMapPage";
import { SchedulePage } from "./pages/SchedulePage";
import { SchemesPage } from "./pages/SchemesPage";
import { DiscussionsPage } from "./pages/DiscussionsPage";
import { DiscussionThreadPage } from "./pages/DiscussionThreadPage";
import { AdminPage } from "./pages/AdminPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { VerifyPage } from "./pages/VerifyPage";

function AppRoutes() {
  const { isReady, restoreError } = useAuth();

  return (
    <>
      <Navigation />
      {!isReady ? (
        <main className="page"><Spinner label="Memulihkan sesi..." /></main>
      ) : restoreError ? (
        <main className="page grid gap-3">
          <h1 className="text-xl font-bold">Sesi belum dapat dipulihkan</h1>
          <ErrorBox message={restoreError} />
          <p className="text-sm text-slate-600">Muat ulang halaman untuk mencoba kembali.</p>
        </main>
      ) : (
        <Routes>
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route path="/verify" element={<VerifyPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/" element={<Navigate to="/grades" replace />} />
            <Route path="/grades" element={<GradesPage />} />
            <Route path="/academic/study-map" element={<StudyMapPage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/schemes" element={<SchemesPage />} />
            <Route path="/discussions/:threadId" element={<DiscussionThreadPage />} />
            <Route path="/discussions" element={<DiscussionsPage />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
