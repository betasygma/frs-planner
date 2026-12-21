import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiRequestError, apiRequest } from "../api/client";
import { Button, Card, ErrorBox, Input, Select } from "../components/ui";

const studentEmailPattern = /^(5025|5053|5054)\d{2}[12]\d{3}@student\.its\.ac\.id$/;
const religions = [
  ["ISLAM", "Islam"],
  ["KRISTEN", "Kristen"],
  ["KATOLIK", "Katolik"],
  ["HINDU", "Hindu"],
  ["BUDDHA", "Buddha"],
  ["KHONGHUCU", "Khonghucu"],
] as const;

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
  religion?: string;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.statusCode === 409) {
    return "Email tersebut sudah terdaftar.";
  }
  return error instanceof Error
    ? error.message
    : "Pendaftaran gagal. Coba lagi.";
}

export function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [religion, setReligion] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const nextErrors: FieldErrors = {};
    if (!name.trim() || name.trim().length > 100) {
      nextErrors.name = "Masukkan nama lengkap (maksimal 100 karakter).";
    }
    if (!studentEmailPattern.test(email.trim())) {
      nextErrors.email = "Gunakan email mahasiswa ITS yang valid.";
    }
    if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      nextErrors.password = "Kata sandi harus 8–72 karakter dan memuat huruf serta angka.";
    }
    if (!religions.some(([value]) => value === religion)) {
      nextErrors.religion = "Pilih agama.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSaving(true);
    try {
      await apiRequest<{ message: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          religion,
        }),
      });
      setSuccess("Pendaftaran berhasil. Periksa email Anda untuk tautan verifikasi.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-[1100px] justify-center px-4 py-10">
      <Card className="h-fit w-full max-w-lg">
        <h1 className="mb-2 text-2xl font-bold text-slate-900">Daftar</h1>
        <p className="mb-6 text-sm text-slate-600">Buat akun FRS Planner dengan email mahasiswa ITS.</p>
        {error && <div className="mb-4"><ErrorBox message={error} /></div>}
        {success && <p role="status" className="mb-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">{success}</p>}
        <form className="grid gap-5" onSubmit={(event) => void handleSubmit(event)} noValidate>
          <Input
            label="Nama lengkap"
            name="name"
            autoComplete="name"
            maxLength={100}
            required
            value={name}
            error={fieldErrors.name}
            onChange={(event) => setName(event.target.value)}
          />
          <Input
            label="Email mahasiswa ITS"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            error={fieldErrors.email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            label="Kata sandi"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            value={password}
            error={fieldErrors.password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Select
            label="Agama"
            name="religion"
            required
            value={religion}
            error={fieldErrors.religion}
            onChange={(event) => setReligion(event.target.value)}
          >
            <option value="">Pilih agama</option>
            {religions.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Mendaftarkan..." : "Buat akun"}
          </Button>
        </form>
        <p className="mt-6 text-sm text-slate-600">
          Sudah memiliki akun? <Link className="font-semibold text-blue-700 hover:underline" to="/login">Masuk</Link>
        </p>
      </Card>
    </main>
  );
}
