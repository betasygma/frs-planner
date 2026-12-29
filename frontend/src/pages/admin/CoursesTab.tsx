import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../../api/client";
import {
  Badge, Button, ConfirmModal, EmptyState, ErrorBox, Input, Modal, Pagination,
  RefreshIndicator, Select, Spinner, Toast,
} from "../../components/ui";
import { messageOf } from "./shared";

interface Course {
  id: string;
  code: string;
  name: string;
  sks: number;
  semester: number;
  type: "CORE" | "ELECTIVE";
  isDepartmental: boolean;
  religion: string | null;
  prerequisiteCodes: string[];
  aliases: { alias: string; program: string }[];
  archived: boolean;
  hasGrades: boolean;
}

const EMPTY = {
  code: "", name: "", sks: "3", semester: "1", type: "CORE", isDepartmental: true,
  religion: "", prerequisites: "", aliases: "",
};

const RELIGIONS = ["ISLAM", "KRISTEN", "KATOLIK", "HINDU", "BUDDHA", "KHONGHUCU"];

const split = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);

function errorText(error: unknown, fallback: string): string {
  const message = messageOf(error, fallback);
  if (message.startsWith("Course is a prerequisite of: ")) {
    return `Masih menjadi prasyarat ${message.split(": ")[1]}. Hapus prasyarat itu lebih dulu.`;
  }
  if (message.startsWith("Unknown course code: ")) return `Kode prasyarat tidak dikenal: ${message.split(": ")[1]}.`;
  if (message.includes("already exists")) return "Kode mata kuliah atau alias sudah dipakai.";
  if (message.includes("cycle")) return "Prasyarat membentuk lingkaran.";
  if (message.includes("eligibility rules")) return "Nama ini dipakai aturan kelayakan dan tidak boleh diubah.";
  return `${fallback} ${message}`;
}

export function CoursesTab() {
  const [items, setItems] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<Course | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [deleting, setDeleting] = useState<Course | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ search: search.trim(), page: String(page), limit: "20" });
      apiRequest<{ data: Course[]; meta: { totalPages: number } }>(`/admin/courses?${params.toString()}`)
        .then((response) => {
          if (!active) return;
          setItems(response.data);
          setTotalPages(response.meta.totalPages);
          setHasLoaded(true);
          setError("");
        })
        .catch((requestError: unknown) => {
          if (active) setError(messageOf(requestError, "Gagal memuat mata kuliah."));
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

  function open(course: Course | "new"): void {
    setActionError("");
    setEditing(course);
    setForm(course === "new" ? EMPTY : {
      code: course.code,
      name: course.name,
      sks: String(course.sks),
      semester: String(course.semester),
      type: course.type,
      isDepartmental: course.isDepartmental,
      religion: course.religion ?? "",
      prerequisites: course.prerequisiteCodes.join(", "),
      aliases: course.aliases.map((item) => `${item.alias}:${item.program}`).join(", "),
    });
  }

  function finish(message: string): void {
    setEditing(null);
    setDeleting(null);
    setToast(message);
    setReloadKey((key) => key + 1);
  }

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setActionError("");
    const body = {
      code: form.code.trim(),
      name: form.name.trim(),
      sks: Number(form.sks),
      semester: Number(form.semester),
      type: form.type,
      isDepartmental: form.isDepartmental,
      religion: form.religion || null,
      prerequisiteCodes: split(form.prerequisites),
      aliases: split(form.aliases).map((item) => {
        const [alias, program] = item.split(":");
        return { alias: alias.trim(), program: program?.trim().toUpperCase() || "IF" };
      }),
    };
    try {
      await apiRequest(editing === "new" ? "/admin/courses" : `/admin/courses/${editing.id}`, {
        method: editing === "new" ? "POST" : "PATCH",
        body: JSON.stringify(body),
      });
      finish(`${body.code} berhasil disimpan.`);
    } catch (requestError) {
      setActionError(errorText(requestError, "Gagal menyimpan."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(): Promise<void> {
    if (!deleting) return;
    setBusy(true);
    setActionError("");
    try {
      const { result } = await apiRequest<{ result: string }>(`/admin/courses/${deleting.id}`, { method: "DELETE" });
      finish(result === "ARCHIVED_HAS_GRADES"
        ? `${deleting.code} diarsipkan. Riwayat nilai tetap disimpan.`
        : `${deleting.code} berhasil dihapus.`);
    } catch (requestError) {
      setActionError(errorText(requestError, "Gagal menghapus."));
    } finally {
      setBusy(false);
    }
  }

  const set = (field: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  return (
    <section className="grid gap-4">
      {toast && <Toast message={toast} onDismiss={() => setToast("")} />}
      <RefreshIndicator active={loading && hasLoaded} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Input label="Cari kode atau nama" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        <Button onClick={() => open("new")}>Tambah mata kuliah</Button>
      </div>
      {error && <ErrorBox message={error} />}

      {loading && !hasLoaded ? (
        <Spinner label="Memuat mata kuliah..." />
      ) : items.length === 0 ? (
        <EmptyState title="Tidak ada mata kuliah" description="Ubah pencarian atau tambahkan mata kuliah." />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {items.map((course) => (
            <li key={course.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="grid gap-1">
                <strong className="text-sm">{course.code} · {course.name}</strong>
                <span className="text-sm text-slate-600">
                  Semester {course.semester} · {course.sks} SKS
                  {course.prerequisiteCodes.length > 0 && ` · Prasyarat: ${course.prerequisiteCodes.join(", ")}`}
                </span>
              </div>
              {course.archived ? (
                <Badge tone="neutral">Diarsipkan (ada riwayat nilai)</Badge>
              ) : (
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => open(course)}>Ubah</Button>
                  <Button variant="danger" onClick={() => { setActionError(""); setDeleting(course); }}>Hapus</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination label="Paginasi mata kuliah" page={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal open={editing !== null} title={editing === "new" ? "Tambah mata kuliah" : "Ubah mata kuliah"} onClose={() => setEditing(null)}>
        <form className="grid gap-3" onSubmit={(event) => void save(event)}>
          <Input label="Kode" required value={form.code} onChange={set("code")} />
          <Input label="Nama" required value={form.name} onChange={set("name")} />
          <Input label="SKS" type="number" min={1} max={12} required value={form.sks} onChange={set("sks")} />
          <Input label="Semester" type="number" min={1} max={8} required value={form.semester} onChange={set("semester")} />
          <Select label="Jenis" value={form.type} onChange={set("type")}>
            <option value="CORE">Wajib</option>
            <option value="ELECTIVE">Pilihan</option>
          </Select>
          <Select label="Khusus agama" value={form.religion} onChange={set("religion")}>
            <option value="">Bukan mata kuliah agama</option>
            {RELIGIONS.map((item) => <option key={item} value={item}>{item.charAt(0) + item.slice(1).toLowerCase()}</option>)}
          </Select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isDepartmental}
              onChange={(event) => setForm((current) => ({ ...current, isDepartmental: event.target.checked }))}
            />
            Dihitung dalam SKS keminatan
          </label>
          <Input label="Kode prasyarat (pisahkan dengan koma)" value={form.prerequisites} onChange={set("prerequisites")} />
          <Input label="Alias, format NAMA:PROGRAM (IF, RPL, RKA, ALL)" value={form.aliases} onChange={set("aliases")} />
          {actionError && <ErrorBox message={actionError} />}
          <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</Button>
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        title="Hapus mata kuliah?"
        confirmLabel="Hapus"
        busyLabel="Menghapus..."
        busy={busy}
        error={deleting ? actionError : ""}
        onConfirm={() => void remove()}
        onClose={() => setDeleting(null)}
      >
        {deleting?.code} · {deleting?.name}. Semua kelasnya dihapus dan skema yang memuatnya ditandai.
        {deleting?.hasGrades && " Mata kuliah ini punya riwayat nilai, sehingga hanya diarsipkan."}
      </ConfirmModal>
    </section>
  );
}
