import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { user } = useAuth();
  return user?.role === "ADMIN" ? <Outlet /> : <Navigate to="/grades" replace />;
}

export function GuestOnly() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Outlet />;

  // Berjalan segera setelah login, jadi tujuan asal ditentukan di sini.
  const from = (location.state as {
    from?: { pathname?: string; search?: string; hash?: string };
  } | null)?.from;
  const destination = from?.pathname?.startsWith("/")
    ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
    : "/grades";
  return <Navigate to={destination} replace />;
}
