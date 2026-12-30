import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../../api/client";
import {
  Button, ConfirmModal, EmptyState, ErrorBox, Input, Modal, Pagination, RefreshIndicator, Spinner, Toast,
} from "../../components/ui";
import { messageOf } from "./shared";

interface Lecturer {
  id: string;
  code: string;
  name: string;
}

function errorText(error: unknown, fallback: string): string {
  const message = messageOf(error, fallback);
  return message.includes("already exists") ? "Kode dosen sudah dipakai." : `${fallback} ${message}`;
}

export function LecturersTab() {
  const [items, setItems] = useState<Lecturer[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<Lecturer | "new" | null>(null);
  const [form, setForm] = useState({ code: "", name: "" });
  const [deleting, setDeleting] = useState<Lecturer | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ search: search.trim(), page: String(page), limit: "20" });
      apiRequest<{ data: Lecturer[]; meta: { totalPages: number } }>(`/admin/lecturers?${params.toString()}`)
        .then((response) => {
          if (!active) return;
          setItems(response.data);
          setTotalPages(response.meta.totalPages);
          setHasLoaded(true);
          setError("");
        })
        .catch((requestError: unknown) => {
          if (active) setError(messageOf(requestError, "Gagal memuat dosen."));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, page, reloadKey]);

  async function run(action: () => Promise<unknown>, message: string, fallback: string): Promise<void> {
    setBusy(true);
    setActionError("");
    try {
      await action();
      setEditing(null);
      setDeleting(null);
      setToast(message);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setActionError(errorText(requestError, fallback));
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent): void {
    event.preventDefault();
    if (!editing) return;
    const body = JSON.stringify({ code: form.code.trim(), name: form.name.trim() });
    void run(
      () => apiRequest(editing === "new" ? "/admin/lecturers" : `/admin/lecturers/${editing.id}`, {
        method: editing === "new" ? "POST" : "PATCH",
        body,
      }),
      `${form.code.trim()} berhasil disimpan.`,
      "Gagal menyimpan.",
    );
  }

  return (
    <section className="grid gap-4">
      {toast && <Toast message={toast} onDismiss={() => setToast("")} />}
      <RefreshIndicator active={loading && hasLoaded} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Input label="Cari kode atau nama dosen" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        <Button onClick={() => { setActionError(""); setForm({ code: "", name: "" }); setEditing("new"); }}>Tambah dosen</Button>
      </div>
      {error && <ErrorBox message={error} />}

      {loading && !hasLoaded ? (
        <Spinner label="Memuat dosen..." />
      ) : items.length === 0 ? (
        <EmptyState title="Tidak ada dosen" description="Ubah pencarian atau tambahkan dosen." />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <strong className="text-sm">{item.code} · {item.name}</strong>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => { setActionError(""); setForm(item); setEditing(item); }}>Ubah</Button>
                <Button variant="danger" onClick={() => { setActionError(""); setDeleting(item); }}>Hapus</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination label="Paginasi dosen" page={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal open={editing !== null} title={editing === "new" ? "Tambah dosen" : "Ubah dosen"} onClose={() => setEditing(null)}>
        <form className="grid gap-3" onSubmit={save}>
          <Input label="Kode" required value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} />
          <Input label="Nama" required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
          {editing && actionError && <ErrorBox message={actionError} />}
          <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</Button>
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        title="Hapus dosen?"
        confirmLabel="Hapus"
        busyLabel="Menghapus..."
        busy={busy}
        error={deleting ? actionError : ""}
        onConfirm={() => {
          if (!deleting) return;
          void run(
            () => apiRequest(`/admin/lecturers/${deleting.id}`, { method: "DELETE" }),
            `${deleting.code} berhasil dihapus.`,
            "Gagal menghapus.",
          );
        }}
        onClose={() => setDeleting(null)}
      >
        {deleting?.code} · {deleting?.name}. Dosen dilepas dari kelas periode aktif dan skema yang memuatnya ditandai.
        Riwayat kelas lama dan diskusi tetap ada.
      </ConfirmModal>
    </section>
  );
}
