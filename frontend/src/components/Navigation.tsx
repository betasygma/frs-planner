import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Button } from "./ui";

const links = [
  { to: "/grades", label: "Nilai" },
  { to: "/academic/study-map", label: "Peta Studi" },
  { to: "/schedule", label: "Jadwal" },
  { to: "/schemes", label: "Skema" },
  { to: "/discussions", label: "Diskusi" },
];

export function Navigation() {
  const { user, isReady, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  async function handleLogout(): Promise<void> {
    setLogoutError(null);
    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Gagal keluar dari akun.",
      );
    }
    navigate("/login", { replace: true });
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-sm font-medium ${isActive ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100"}`;

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link
            to={user ? "/grades" : "/"}
            className="text-lg font-bold tracking-tight text-blue-800"
          >
            FRS Planner
          </Link>
          <button
            type="button"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 md:hidden"
            aria-label={menuOpen ? "Tutup navigasi" : "Buka navigasi"}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Tutup" : "Menu"}
          </button>
          <div
            id="primary-navigation"
            className={`${menuOpen ? "flex" : "hidden"} w-full flex-col gap-1 md:flex md:w-auto md:flex-row md:items-center md:gap-1`}
          >
            {isReady && user && (
              <>
                {links.map((link) => (
                  <NavLink key={link.to} to={link.to} className={navLinkClass}>
                    {link.label}
                  </NavLink>
                ))}
                {user.role === "ADMIN" && (
                  <NavLink to="/admin" className={navLinkClass}>Admin</NavLink>
                )}
                <span className="px-3 py-2 text-sm text-slate-600">{user.name}</span>
                <Button variant="secondary" onClick={() => void handleLogout()}>
                  Keluar
                </Button>
              </>
            )}
            {isReady && !user && (
              <>
                <NavLink to="/login" className={navLinkClass}>Masuk</NavLink>
                <NavLink to="/register" className={navLinkClass}>Daftar</NavLink>
              </>
            )}
          </div>
        </div>
      </header>
      {logoutError && (
        <div className="mx-auto mt-3 max-w-[1100px] px-4">
          <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">
            Sesi lokal telah dihapus, tetapi server melaporkan: {logoutError}
          </p>
        </div>
      )}
    </>
  );
}
