import { useState, type FormEvent } from "react";
import { apiRequest } from "../../api/client";
import { Badge, Button, ConfirmModal, ErrorBox, Input, Modal, Select, Toast } from "../../components/ui";
import { periodLabel } from "../../lib/period";
import { messageOf, termLabel, type Term } from "./shared";

function errorText(error: unknown, fallback: string): string {
  return `${fallback} ${messageOf(error, "")}`.trim();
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
      return "Periode berhasil disimpan.";
    }, "Gagal menyimpan.");
  }

  function proceed(): void {
    if (!confirm) return;
    const { term, action } = confirm;
    void run(async () => {
      if (action === "activate") {
        await apiRequest(`/admin/terms/${term.id}/activate`, { method: "POST" });
        return "Periode aktif diganti.";
      }
      const { result } = await apiRequest<{ result: string }>(`/admin/terms/${term.id}`, { method: "DELETE" });
      return result === "ARCHIVED" ? "Periode diarsipkan. Kelas dan skema lama tetap disimpan." : "Periode dihapus.";
    }, action === "activate" ? "Gagal mengaktifkan." : "Gagal menghapus.");
  }

  return (
    <section className="grid gap-4">
      {toast && <Toast message={toast} onDismiss={() => setToast("")} />}
      <div><Button onClick={() => open("new")}>Tambah periode</Button></div>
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

      <Modal open={editing !== null} title={editing === "new" ? "Tambah periode" : "Ubah periode"} onClose={() => setEditing(null)}>
        <form className="grid gap-3" onSubmit={save}>
          <Input label="Tahun awal akademik" type="number" min={2000} max={2100} required value={year} onChange={(event) => setYear(event.target.value)} />
          <p className="m-0 text-sm text-slate-600">{periodLabel(Number(year), type === "GENAP" ? "GENAP" : "GASAL")}</p>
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
        title={confirm?.action === "activate" ? "Ganti periode aktif?" : "Hapus periode?"}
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
          ? "Jadwal, kelayakan, dan batas SKS semua mahasiswa akan mengikuti periode ini."
          : "Periode yang sudah punya kelas atau skema hanya diarsipkan."}
      </ConfirmModal>
    </section>
  );
}
