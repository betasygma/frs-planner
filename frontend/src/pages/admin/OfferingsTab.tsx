import { useEffect, useState, type FormEvent, } from "react";
import { apiRequest } from "../../api/client";
import {
  Button,
  EmptyState,
  ErrorBox,
  Input,
  Modal,
  Pagination,
  RefreshIndicator,
  Select,
  Spinner,
  Table,
  Toast,
  ConfirmModal,
} from "../../components/ui";
import { DAYS, formatTime, messageOf } from "./shared";
import { useDebouncedValue } from "../../lib/useDebouncedValue";

interface Offering {
  id: string;
  course: { code: string; name: string };
  className: string;
  day: string;
  startMin: number;
  endMin: number;
  room: string;
  language: string;
  lecturers: { code: string }[];
}

interface OfferingResponse {
  data: Offering[];
  meta: { total: number; totalPages: number };
}

const emptyForm = {
  courseCode: "",
  className: "",
  day: "SENIN",
  startTime: "",
  endTime: "",
  room: "",
  language: "ID",
  lecturerCodes: "",
};

type Form = typeof emptyForm;

const SLOTS = ["07:00-09:30", "09:40-12:10", "12:30-15:00", "15:30-18:00"];

export function OfferingsTab({ termId }: { termId: string }) {
  const [items, setItems] = useState<Offering[]>([]);
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search.trim(), () => setPage(1));
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState("");

  // "new" untuk tambah, Offering untuk edit, null jika form tertutup.
  const [editing, setEditing] = useState<Offering | "new" | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [removing, setRemoving] = useState<Offering | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ term: termId, page: String(page), limit: "20" });
    if (query) params.set("search", query);

    setLoading(true);
    setError("");
    apiRequest<OfferingResponse>(`/offerings?${params.toString()}`)
      .then((response) => {
        if (!active) return;
        // Halaman terakhir bisa kosong setelah kelas dihapus.
        if (response.data.length === 0 && page > 1) {
          setPage(page - 1);
          return;
        }
        setItems(response.data);
        setTotal(response.meta.total);
        setTotalPages(response.meta.totalPages);
        setHasLoaded(true);
      })
      .catch((requestError: unknown) => {
        if (active) setError(messageOf(requestError, "Gagal memuat kelas."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [termId, page, query, reloadKey]);

  function openForm(offering: Offering | "new"): void {
    setFormError("");
    setEditing(offering);
    setForm(
      offering === "new"
        ? emptyForm
        : {
            courseCode: offering.course.code,
            className: offering.className,
            day: offering.day,
            startTime: formatTime(offering.startMin),
            endTime: formatTime(offering.endMin),
            room: offering.room,
            language: offering.language,
            lecturerCodes: offering.lecturers.map((lecturer) => lecturer.code).join("; "),
          },
    );
  }

  function setField(field: keyof Form, value: string): void {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function finish(message: string): void {
    setEditing(null);
    setRemoving(null);
    setNotice(message);
    setReloadKey((key) => key + 1);
  }

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!editing) return;
    const { courseCode, lecturerCodes, ...fields } = form;
    const body = {
      ...fields,
      className: fields.className.trim(),
      room: fields.room.trim(),
      language: fields.language.trim(),
      lecturerCodes: [...new Set(lecturerCodes.split(";").map((code) => code.trim()).filter(Boolean))],
    };

    setSaving(true);
    setFormError("");
    try {
      if (editing === "new") {
        await apiRequest("/admin/offerings", {
          method: "POST",
          body: JSON.stringify({ ...body, termId, courseCode: courseCode.trim() }),
        });
        finish("Kelas ditambahkan.");
      } else {
        await apiRequest(`/admin/offerings/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        finish("Perubahan kelas disimpan.");
      }
    } catch (requestError) {
      setFormError(messageOf(requestError, "Gagal menyimpan kelas."));
    } finally {
      setSaving(false);
    }
  }

  async function remove(): Promise<void> {
    if (!removing) return;
    setSaving(true);
    setFormError("");
    try {
      await apiRequest(`/admin/offerings/${removing.id}`, { method: "DELETE" });
      finish("Kelas dihapus.");
    } catch (requestError) {
      setFormError(messageOf(requestError, "Gagal menghapus kelas."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4">
      {notice && <Toast message={notice} onDismiss={() => setNotice("")} />}
      <div className="flex flex-wrap gap-2">
        <div className="w-full sm:w-80">
          <Input
            label="Cari kelas"
            type="search"
            placeholder="Mata kuliah atau dosen"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Button onClick={() => openForm("new")}>Tambah kelas</Button>
      </div>

      <RefreshIndicator active={loading && hasLoaded} />
      {error && hasLoaded && <ErrorBox message={error} />}

      {loading && !hasLoaded ? (
        <Spinner label="Memuat kelas..." />
      ) : error && !hasLoaded ? (
        <div className="grid justify-items-start gap-3">
          <ErrorBox message={error} />
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada kelas"
          description={search ? "Tidak ada kelas yang cocok dengan pencarian." : "Tambahkan kelas atau impor CSV."}
        />
      ) : (
        <>
          <p className="m-0 text-sm text-slate-600">{total} kelas</p>
          <Table>
            <thead>
              <tr>
                <th>Mata kuliah</th>
                <th>Kelas</th>
                <th>Jadwal</th>
                <th>Ruang</th>
                <th>Dosen</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.course.code} {item.course.name}</td>
                  <td>{item.className}</td>
                  <td className="whitespace-nowrap">
                    {item.day} {formatTime(item.startMin)}-{formatTime(item.endMin)}
                  </td>
                  <td>{item.room}</td>
                  <td>{item.lecturers.map((lecturer) => lecturer.code).join(", ") || "-"}</td>
                  <td>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        aria-label={`Ubah ${item.course.code} ${item.className}`}
                        onClick={() => openForm(item)}
                      >
                        Ubah
                      </Button>
                      <Button
                        variant="danger"
                        aria-label={`Hapus ${item.course.code} ${item.className}`}
                        onClick={() => {
                          setFormError("");
                          setRemoving(item);
                        }}
                      >
                        Hapus
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      <Modal
        open={editing !== null}
        title={editing === "new" ? "Tambah kelas" : "Ubah kelas"}
        onClose={() => !saving && setEditing(null)}
      >
        <form className="grid gap-4" onSubmit={(event) => void save(event)}>
          {formError && <ErrorBox message={formError} />}
          <Input
            label="Kode mata kuliah"
            required
            disabled={editing !== "new"}
            value={form.courseCode}
            onChange={(event) => setField("courseCode", event.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nama kelas" required maxLength={10} value={form.className}
              onChange={(event) => setField("className", event.target.value)} />
            <Select label="Hari" value={form.day} onChange={(event) => setField("day", event.target.value)}>
              {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
            </Select>
            <Select
              label="Slot standar"
              value={SLOTS.includes(`${form.startTime}-${form.endTime}`) ? `${form.startTime}-${form.endTime}` : ""}
              onChange={(event) => {
                const [start, end] = event.target.value.split("-");
                if (!end) return;
                setField("startTime", start);
                setField("endTime", end);
              }}
            >
              <option value="">Jam lain</option>
              {SLOTS.map((slot) => <option key={slot} value={slot}>{slot.replace("-", "–")}</option>)}
            </Select>
            <Input label="Jam mulai" type="time" required value={form.startTime}
              onChange={(event) => setField("startTime", event.target.value)} />
            <Input label="Jam selesai" type="time" required value={form.endTime}
              onChange={(event) => setField("endTime", event.target.value)} />
            <Input label="Ruang" required maxLength={50} value={form.room}
              onChange={(event) => setField("room", event.target.value)} />
            <Input label="Bahasa" required maxLength={10} value={form.language}
              onChange={(event) => setField("language", event.target.value)} />
          </div>
          <Input
            label="Kode dosen (pisahkan dengan ;)"
            value={form.lecturerCodes}
            onChange={(event) => setField("lecturerCodes", event.target.value)}
          />
          <Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
        </form>
      </Modal>

      <ConfirmModal
        open={removing !== null}
        title="Hapus kelas"
        confirmLabel="Hapus kelas"
        busyLabel="Menghapus..."
        busy={saving}
        error={formError}
        onConfirm={() => void remove()}
        onClose={() => setRemoving(null)}
      >
        Hapus {removing?.course.code} kelas {removing?.className}? Skema mahasiswa yang memuatnya akan ditandai.
      </ConfirmModal>
    </div>
  );
}
