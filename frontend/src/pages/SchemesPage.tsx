import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Input,
  RefreshIndicator,
  Modal,
  Pagination,
  Spinner,
  Toast,
  ConfirmModal,
} from "../components/ui";
import type { Paginated } from "../lib/pagination";
import { periodLabel } from "../lib/period";
import { schemeErrorMessage } from "../lib/schemeErrorMessage";

type SchemeStatus = "OK" | "CONFLICT" | "OUTDATED";

interface SchemeMeeting {
  day: string;
  startMin: number;
  endMin: number;
  room?: string;
}

interface SchemeItem {
  id: string;
  deleted: boolean;
  course: { code: string; name: string; sks: number };
  className: string;
  day: string;
  startMin: number;
  endMin: number;
  room: string;
  meetings: SchemeMeeting[];
  sks: number;
  advisorApproved: boolean;
  issue: string | null;
  shortName: string;
}

interface Scheme {
  id: string;
  name: string;
  status: SchemeStatus;
  reason: string | null;
  items: SchemeItem[];
  term: { id: string; year: number; type: "GASAL" | "GENAP"; isActive: boolean };
}

interface AcademicSummary {
  sksLimit: number;
}

interface PendingRemoval {
  scheme: Scheme;
  item: SchemeItem;
}

interface ScheduledSlot {
  item: SchemeItem;
  meeting: SchemeMeeting;
}

const WEEKDAYS = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT"] as const;
const DAY_LABELS: Record<string, string> = {
  SENIN: "Senin",
  SELASA: "Selasa",
  RABU: "Rabu",
  KAMIS: "Kamis",
  JUMAT: "Jumat",
  SABTU: "Sabtu",
};

function formatTime(minutes: number): string {
  return `${Math.floor(minutes / 60).toString().padStart(2, "0")}:${(minutes % 60).toString().padStart(2, "0")}`;
}

function meetingsFor(item: SchemeItem): SchemeMeeting[] {
  return item.meetings.length > 0
    ? item.meetings
    : [{ day: item.day, startMin: item.startMin, endMin: item.endMin, room: item.room }];
}

function statusLabel(status: SchemeStatus): string {
  if (status === "CONFLICT") return "Bentrok";
  if (status === "OUTDATED") return "Perlu ditinjau";
  return "Tidak bentrok";
}

function statusTone(status: SchemeStatus): "success" | "warning" | "danger" {
  if (status === "CONFLICT") return "danger";
  if (status === "OUTDATED") return "warning";
  return "success";
}

function ScheduleBlock({ slot }: { slot: ScheduledSlot }) {
  return (
    <div className="grid gap-1 rounded-md border border-slate-200 bg-white p-3 text-xs shadow-sm">
      <span className="font-semibold text-slate-700">
        {formatTime(slot.meeting.startMin)}–{formatTime(slot.meeting.endMin)}
      </span>
      <span className="font-semibold text-slate-900">
        {slot.item.shortName} · Kelas {slot.item.className}
      </span>
      <span className="text-slate-600">{slot.meeting.room || slot.item.room}</span>
      {slot.item.deleted && <Badge tone="danger">Kelas telah dihapus</Badge>}
    </div>
  );
}

export function SchemesPage() {
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [sksLimit, setSksLimit] = useState(0);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [createError, setCreateError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [renameTarget, setRenameTarget] = useState<Scheme | null>(null);
  const [renameName, setRenameName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Scheme | null>(null);
  const [removalTarget, setRemovalTarget] = useState<PendingRemoval | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      apiRequest<Paginated<Scheme>>(`/schemes?page=${page}&limit=10`),
      apiRequest<AcademicSummary>("/academic/summary"),
    ])
      .then(([schemeResponse, summary]) => {
        if (!active) return;
        const lastPage = Math.max(schemeResponse.meta.totalPages, 1);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setSchemes(schemeResponse.data);
        setTotalPages(schemeResponse.meta.totalPages);
        setSksLimit(summary.sksLimit);
        setHasLoaded(true);
      })
      .catch((requestError: unknown) => {
        if (active) setError(schemeErrorMessage(requestError, "Gagal memuat skema."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, reloadKey]);

  function reload(): void {
    setReloadKey((key) => key + 1);
  }

  async function createScheme(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    setSaving(true);
    setCreateError("");
    try {
      await apiRequest<Scheme>("/schemes", {
        method: "POST",
        body: JSON.stringify({ name: trimmedName }),
      });
      setName("");
      setPage(1);
      setToast(`Skema ${trimmedName} berhasil dibuat.`);
      reload();
    } catch (requestError) {
      setCreateError(schemeErrorMessage(requestError, "Gagal membuat skema."));
    } finally {
      setSaving(false);
    }
  }

  async function renameScheme(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!renameTarget || !renameName.trim()) return;

    setSaving(true);
    setActionError("");
    try {
      await apiRequest<Scheme>(`/schemes/${renameTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: renameName.trim() }),
      });
      setToast(`Skema berhasil diubah menjadi ${renameName.trim()}.`);
      setRenameTarget(null);
      reload();
    } catch (requestError) {
      setActionError(schemeErrorMessage(requestError, "Gagal mengubah nama skema."));
    } finally {
      setSaving(false);
    }
  }

  async function duplicateScheme(scheme: Scheme): Promise<void> {
    setSaving(true);
    setActionError("");
    try {
      await apiRequest<Scheme>(`/schemes/${scheme.id}/duplicate`, { method: "POST" });
      setToast(`Skema ${scheme.name} berhasil diduplikasi.`);
      setPage(1);
      reload();
    } catch (requestError) {
      setActionError(schemeErrorMessage(requestError, "Gagal menduplikasi skema."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteScheme(): Promise<void> {
    if (!deleteTarget) return;
    setSaving(true);
    setActionError("");
    try {
      await apiRequest(`/schemes/${deleteTarget.id}`, { method: "DELETE" });
      setToast(`Skema ${deleteTarget.name} berhasil dihapus.`);
      setDeleteTarget(null);
      reload();
    } catch (requestError) {
      setActionError(schemeErrorMessage(requestError, "Gagal menghapus skema."));
    } finally {
      setSaving(false);
    }
  }

  async function removeClass(): Promise<void> {
    if (!removalTarget) return;
    const { scheme, item } = removalTarget;
    setSaving(true);
    setActionError("");
    try {
      await apiRequest(`/schemes/${scheme.id}/items/${item.id}`, { method: "DELETE" });
      setToast(`${item.course.code} · Kelas ${item.className} dihapus dari skema.`);
      setRemovalTarget(null);
      reload();
    } catch (requestError) {
      setActionError(schemeErrorMessage(requestError, "Gagal menghapus kelas dari skema."));
    } finally {
      setSaving(false);
    }
  }

  if (loading && !hasLoaded) {
    return <main className="page"><Spinner label="Memuat skema..." /></main>;
  }

  if (error && !hasLoaded) {
    return (
      <main className="page grid gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Skema Jadwal</h1>
        <ErrorBox message={error} />
        <Button className="w-fit" onClick={reload}>Coba lagi</Button>
      </main>
    );
  }

  return (
    <main className="page grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Skema Jadwal</h1>
        <p className="text-sm text-slate-600">Buat beberapa alternatif jadwal, bandingkan kelas per hari, dan pantau batas SKS.</p>
      </header>

      <RefreshIndicator active={loading} />
      {error && (
        <div className="grid justify-items-start gap-3">
          <ErrorBox message={error} />
          <Button variant="secondary" onClick={reload}>Coba lagi</Button>
        </div>
      )}
      {toast && <Toast message={toast} onDismiss={() => setToast("")} />}
      {actionError && <ErrorBox message={actionError} />}

      <Card className="grid gap-4">
        <h2 className="font-semibold text-slate-900">Buat skema baru</h2>
        <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={(event) => void createScheme(event)}>
          <Input
            label="Nama skema"
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Jadwal utama"
            required
            value={name}
          />
          <Button className="w-full sm:w-auto" disabled={saving || !name.trim()} type="submit">
            {saving ? "Menyimpan..." : "Buat skema"}
          </Button>
        </form>
        {createError && <ErrorBox message={createError} />}
      </Card>

      {schemes.length === 0 ? (
        <EmptyState
          title="Belum ada skema"
          description="Buat skema, lalu tambahkan kelas dari halaman Jadwal."
        >
          <Link className="font-semibold text-blue-700 underline" to="/schedule">Buka jadwal</Link>
        </EmptyState>
      ) : (
        <section aria-label="Daftar skema" className="grid gap-6">
          {schemes.map((scheme) => {
            const totalSks = scheme.items.reduce((sum, item) => sum + item.sks, 0);
            const slots = scheme.items.flatMap((item) =>
              meetingsFor(item).map((meeting) => ({ item, meeting })),
            );
            const saturdaySlots = slots
              .filter((slot) => slot.meeting.day === "SABTU")
              .sort((left, right) => left.meeting.startMin - right.meeting.startMin);

            return (
              <Card className="grid gap-5" key={scheme.id}>
                <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="grid gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{scheme.name}</h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm text-slate-600">{periodLabel(scheme.term.year, scheme.term.type)}</span>
                      <Badge tone={statusTone(scheme.status)}>{statusLabel(scheme.status)}</Badge>
                      {!scheme.term.isActive && <Badge>Hanya baca</Badge>}
                    </div>
                    {scheme.reason && <p className={`text-sm ${scheme.status === "CONFLICT" ? "text-red-700" : "text-amber-800"}`}>{scheme.reason}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {scheme.term.isActive && (
                      <>
                    <Button
                      disabled={saving}
                      onClick={() => {
                        setRenameTarget(scheme);
                        setRenameName(scheme.name);
                        setActionError("");
                      }}
                      variant="secondary"
                    >
                      Ubah nama
                    </Button>
                    <Button disabled={saving} onClick={() => void duplicateScheme(scheme)} variant="secondary">
                      Duplikasi
                    </Button>
                      </>
                    )}
                    <Button
                      disabled={saving}
                      onClick={() => {
                        setActionError("");
                        setDeleteTarget(scheme);
                      }}
                      variant="danger"
                    >
                      Hapus
                    </Button>
                  </div>
                </header>

                <section className="flex flex-wrap items-center gap-3" aria-label="Total SKS">
                  <strong className="text-sm text-slate-700">Total SKS</strong>
                  <Badge tone={scheme.term.isActive && totalSks > sksLimit ? "danger" : "neutral"}>
                    {scheme.term.isActive ? `${totalSks} / ${sksLimit} SKS` : `${totalSks} SKS`}
                  </Badge>
                </section>

                <section className="grid gap-3" aria-label="Jadwal mingguan">
                  <h3 className="font-semibold text-slate-900">Jadwal mingguan</h3>
                  {/* Di bawah 1024px hari disusun ke bawah dan hari kosong disembunyikan. */}
                  {slots.length === 0 && <p className="text-sm text-slate-600 lg:hidden">Belum ada kelas di jadwal.</p>}
                  <div className="grid gap-3 lg:grid-cols-5">
                      {WEEKDAYS.map((day) => {
                        const daySlots = slots
                          .filter((slot) => slot.meeting.day === day)
                          .sort((left, right) => left.meeting.startMin - right.meeting.startMin);
                        return (
                          <section className={`${daySlots.length > 0 ? "grid" : "hidden lg:grid"} min-w-0 content-start gap-2 rounded-lg bg-slate-50 p-3`} key={day}>
                            <h4 className="font-semibold text-slate-800">{DAY_LABELS[day]}</h4>
                            {daySlots.length > 0
                              ? daySlots.map((slot, index) => <ScheduleBlock key={`${slot.item.id}-${index}`} slot={slot} />)
                              : <p className="text-xs text-slate-500">Tidak ada kelas.</p>}
                          </section>
                        );
                      })}
                  </div>

                  {saturdaySlots.length > 0 && (
                    <section className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3" aria-label="Jadwal hari Sabtu">
                      <h4 className="font-semibold text-slate-800">Sabtu</h4>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {saturdaySlots.map((slot, index) => <ScheduleBlock key={`${slot.item.id}-${index}`} slot={slot} />)}
                      </div>
                    </section>
                  )}
                </section>

                <section className="grid gap-3" aria-label={`Kelas di skema ${scheme.name}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">Kelas dalam skema</h3>
                    {scheme.term.isActive && (
                      <Link className="text-sm font-semibold text-blue-700 underline" to="/schedule">Tambah dari jadwal</Link>
                    )}
                  </div>
                  {scheme.items.length === 0 ? (
                    <p className="text-sm text-slate-600">Belum ada kelas ditambahkan.</p>
                  ) : (
                    <ul className="grid gap-2">
                      {scheme.items.map((item) => (
                        <li className="flex flex-col justify-between gap-3 rounded-md border border-slate-200 p-3 sm:flex-row sm:items-center" key={item.id}>
                          <div className="grid gap-1">
                            <strong className="text-sm text-slate-900">{item.course.code} · {item.course.name}</strong>
                            <span className="text-xs text-slate-600">
                              Kelas {item.className} · {item.sks} SKS
                              {meetingsFor(item).map((meeting, index) => (
                                <span key={`${meeting.day}-${meeting.startMin}-${index}`}>
                                  {" · "}{DAY_LABELS[meeting.day] ?? meeting.day} {formatTime(meeting.startMin)}–{formatTime(meeting.endMin)}
                                </span>
                              ))}
                            </span>
                            {item.deleted && <Badge tone="danger">Kelas telah dihapus</Badge>}
                            {item.advisorApproved && <span className="justify-self-start"><Badge>Izin dosen wali</Badge></span>}
                            {item.issue && <p className="m-0 text-sm text-amber-800">{item.issue}</p>}
                          </div>
                          {scheme.term.isActive && (
                          <Button
                            disabled={saving}
                            onClick={() => {
                              setActionError("");
                              setRemovalTarget({ scheme, item });
                            }}
                            variant="danger"
                          >
                            Hapus kelas
                          </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </Card>
            );
          })}
        </section>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal open={renameTarget !== null} title="Ubah nama skema" onClose={() => setRenameTarget(null)}>
        <form className="grid gap-4" onSubmit={(event) => void renameScheme(event)}>
          <Input
            label="Nama skema"
            maxLength={100}
            onChange={(event) => setRenameName(event.target.value)}
            required
            value={renameName}
          />
          {actionError && <ErrorBox message={actionError} />}
          <Button disabled={saving || !renameName.trim()} type="submit">
            {saving ? "Menyimpan..." : "Simpan nama"}
          </Button>
        </form>
      </Modal>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Hapus skema"
        confirmLabel="Hapus skema"
        busyLabel="Menghapus..."
        busy={saving}
        error={actionError}
        onConfirm={() => void deleteScheme()}
        onClose={() => setDeleteTarget(null)}
      >
        Skema {deleteTarget?.name} dan seluruh kelas di dalamnya akan dihapus.
      </ConfirmModal>

      <ConfirmModal
        open={removalTarget !== null}
        title="Hapus kelas dari skema"
        confirmLabel="Hapus kelas"
        busyLabel="Menghapus..."
        busy={saving}
        error={actionError}
        onConfirm={() => void removeClass()}
        onClose={() => setRemovalTarget(null)}
      >
        Hapus {removalTarget?.item.course.code} · Kelas {removalTarget?.item.className} dari skema {removalTarget?.scheme.name}?
      </ConfirmModal>
    </main>
  );
}
