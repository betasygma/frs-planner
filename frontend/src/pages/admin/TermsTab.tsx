import { useState, type FormEvent } from "react";
import { apiRequest } from "../../api/client";
import { Badge, Button, ConfirmModal, ErrorBox, Input, Modal, Select, Toast } from "../../components/ui";
import { messageOf, termLabel, type Term } from "./shared";

function errorText(error: unknown, fallback: string): string {
  const message = messageOf(error, fallback);
  return message.includes("already exists") ? "Term itu sudah ada." : `${fallback} ${message}`;
}

export function TermsTab({ terms, onChange }: { terms: Term[]; onChange: () => void }) {
  const [editing, setEditing] = useState<Term | "new" | null>(null);
  const [year, setYear] = useState("");
  const [type, setType] = useState("GASAL");
  const [confirm, setConfirm] = useState<{ term: Term; action: "activate" | "delete" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  function open(term: Term | "new"): void {
    setActionError("");
    setYear(term === "new" ? String(new Date().getFullYear()) : String(term.year));
    setType(term === "new" ? "GASAL" : term.type);
    setEditing(term);
  }

  async function run(action: () => Promise<string>, fallback: string): Promise<void> {
    setBusy(true);
    setActionError("");
    try {
      setToast(await action());
      setEditing(null);
      setConfirm(null);
      onChange();
    } catch (requestError) {
      setActionError(errorText(requestError, fallback));
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent): void {
    event.preventDefault();
    if (!editing) return;
    void run(async () => {
      await apiRequest(editing === "new" ? "/admin/terms" : `/admin/terms/${editing.id}`, {
        method: editing === "new" ? "POST" : "PATCH",
        body: JSON.stringify({ year: Number(year), type }),
      });
      return "Term berhasil disimpan.";
    }, "Gagal menyimpan.");
  }

  function proceed(): void {
    if (!confirm) return;
    const { term, action } = confirm;
    void run(async () => {
      if (action === "activate") {
        await apiRequest(`/admin/terms/${term.id}/activate`, { method: "POST" });
        return "Term aktif diganti.";
      }
      const { result } = await apiRequest<{ result: string }>(`/admin/terms/${term.id}`, { method: "DELETE" });
      return result === "ARCHIVED" ? "Term diarsipkan. Kelas dan skema lama tetap disimpan." : "Term dihapus.";
    }, action === "activate" ? "Gagal mengaktifkan." : "Gagal menghapus.");
  }

  return (
    <section className="grid gap-4">
      {toast && <Toast message={toast} onDismiss={() => setToast("")} />}
      <div><Button onClick={() => open("new")}>Tambah term</Button></div>
      <ul className="m-0 grid list-none gap-2 p-0">
        {terms.map((term) => (
          <li key={term.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <strong className="text-sm">{termLabel(term)}</strong>
            <div className="flex flex-wrap items-center gap-2">
              {term.isActive && <Badge tone="success">Aktif</Badge>}
              <Button variant="secondary" onClick={() => open(term)}>Ubah</Button>
              {!term.isActive && (
                <>
                  <Button variant="secondary" onClick={() => { setActionError(""); setConfirm({ term, action: "activate" }); }}>Aktifkan</Button>
                  <Button variant="danger" onClick={() => { setActionError(""); setConfirm({ term, action: "delete" }); }}>Hapus</Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Modal open={editing !== null} title={editing === "new" ? "Tambah term" : "Ubah term"} onClose={() => setEditing(null)}>
        <form className="grid gap-3" onSubmit={save}>
          <Input label="Tahun" type="number" min={2000} max={2100} required value={year} onChange={(event) => setYear(event.target.value)} />
          <Select label="Jenis" value={type} onChange={(event) => setType(event.target.value)}>
            <option value="GASAL">Gasal</option>
            <option value="GENAP">Genap</option>
          </Select>
          {editing && actionError && <ErrorBox message={actionError} />}
          <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</Button>
        </form>
      </Modal>

      <ConfirmModal
        open={confirm !== null}
        title={confirm?.action === "activate" ? "Ganti term aktif?" : "Hapus term?"}
        confirmLabel={confirm?.action === "activate" ? "Aktifkan" : "Hapus"}
        busyLabel="Memproses..."
        variant={confirm?.action === "activate" ? "primary" : "danger"}
        busy={busy}
        error={confirm ? actionError : ""}
        onConfirm={proceed}
        onClose={() => setConfirm(null)}
      >
        {confirm && termLabel(confirm.term)}.{" "}
        {confirm?.action === "activate"
          ? "Jadwal, kelayakan, dan batas SKS semua mahasiswa akan mengikuti term ini."
          : "Term yang sudah punya kelas atau skema hanya diarsipkan."}
      </ConfirmModal>
    </section>
  );
}
