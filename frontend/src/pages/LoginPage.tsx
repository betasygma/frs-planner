import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiRequestError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Button, Card, ErrorBox, Input } from "../components/ui";

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.statusCode === 401) {
    return "Email atau kata sandi tidak valid.";
  }
  if (error instanceof ApiRequestError && error.statusCode === 403) {
    return "Email belum diverifikasi. Buka tautan verifikasi dari email Anda.";
  }
  return error instanceof Error
    ? error.message
    : "Gagal masuk. Coba lagi.";
}

export function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      await login(email.trim(), password);
      const state = location.state as {
        from?: { pathname?: string; search?: string; hash?: string };
      } | null;
      const from = state?.from;
      const destination = from?.pathname?.startsWith("/")
        ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
        : "/grades";
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-[1100px] justify-center px-4 py-10">
      <Card className="h-fit w-full max-w-md">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">Masuk</h1>
        <p className="mb-6 text-sm text-slate-600">Masuk untuk melanjutkan perencanaan studimu.</p>
        {error && <div className="mb-4"><ErrorBox message={error} /></div>}
        <form className="grid gap-5" onSubmit={(event) => void handleSubmit(event)}>
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            label="Kata sandi"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Memproses..." : "Masuk"}
          </Button>
        </form>
        <p className="mt-6 text-sm text-slate-600">
          Belum memiliki akun? <Link className="font-semibold text-blue-700 hover:underline" to="/register">Daftar</Link>
        </p>
      </Card>
    </main>
  );
}
