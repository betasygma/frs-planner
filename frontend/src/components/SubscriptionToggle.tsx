import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { Button, ErrorBox } from "./ui";

export function SubscriptionToggle() {
  // null selama status belum diketahui.
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setError("");
    apiRequest<{ subscribed: boolean }>("/auth/me")
      .then((response) => {
        if (active) setSubscribed(response.subscribed);
      })
      .catch(() => {
        if (active) setError("Gagal memuat status langganan email.");
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function change(next: boolean): Promise<void> {
    setSaving(true);
    setError("");
    try {
      const response = await apiRequest<{ subscribed: boolean }>("/admin/subscription", {
        method: "PATCH",
        body: JSON.stringify({ subscribed: next }),
      });
      setSubscribed(response.subscribed);
    } catch {
      setError("Gagal menyimpan langganan email. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-slate-800">
        <input
          type="checkbox"
          className="h-5 w-5"
          checked={subscribed === true}
          disabled={subscribed === null || saving}
          onChange={(event) => void change(event.target.checked)}
        />
        Kirimi saya email untuk setiap perubahan jadwal
      </label>
      <p className="m-0 text-xs text-slate-600">
        Jika kelas di skema Anda berubah, email tetap dikirim walaupun pilihan ini mati.
      </p>
      <p role="status" className="sr-only">
        {saving ? "Menyimpan..." : subscribed === null ? "" : subscribed ? "Langganan aktif" : "Langganan mati"}
      </p>
      {error && <ErrorBox message={error} />}
      {error && subscribed === null && (
        <Button variant="secondary" className="w-fit" onClick={() => setReloadKey((key) => key + 1)}>
          Coba lagi
        </Button>
      )}
    </div>
  );
}
