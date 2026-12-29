import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { SubscriptionToggle } from "../components/SubscriptionToggle";
import { schemeErrorMessage } from "../lib/schemeErrorMessage";
import {
  Badge,
  Button,
  ConfirmModal,
  EmptyState,
  ErrorBox,
  Input,
  Modal,
  Pagination,
  Select,
  Spinner,
  Toast,
} from "../components/ui";

interface Meeting {
  day: string;
  startMin: number;
  endMin: number;
  room: string;
}

interface Offering {
  id: string;
  course: { id: string; code: string; name: string; sks: number };
  term: { id: string; year: number; type: "GASAL" | "GENAP" };
  className: string;
  day: string;
  startMin: number;
  endMin: number;
  room: string;
  language: string;
  meetings: Meeting[];
  lecturers: { id: string; code: string; name: string }[];
}

interface Scheme {
  id: string;
  name: string;
  term: { id: string; year: number; type: "GASAL" | "GENAP" };
}

interface OfferingResponse {
  data: Offering[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

const PAGE_SIZE = 12;
const DAYS = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"] as const;
const DAY_LABELS: Record<(typeof DAYS)[number], string> = {
  SENIN: "Senin",
  SELASA: "Selasa",
  RABU: "Rabu",
  KAMIS: "Kamis",
  JUMAT: "Jumat",
  SABTU: "Sabtu",
};

function time(minutes: number): string {
  return `${Math.floor(minutes / 60).toString().padStart(2, "0")}:${(minutes % 60).toString().padStart(2, "0")}`;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function SchedulePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<Offering[]>([]);
  const [search, setSearch] = useState("");
  const [day, setDay] = useState("");
  const [semester, setSemester] = useState("");
  const [type, setType] = useState("");
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedOffering, setSelectedOffering] = useState<Offering | null>(null);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [loadingSchemes, setLoadingSchemes] = useState(false);
  const [schemeError, setSchemeError] = useState("");
  const [addingSchemeId, setAddingSchemeId] = useState("");
  const [openingDiscussionId, setOpeningDiscussionId] = useState("");
  const [discussionError, setDiscussionError] = useState("");
  const [newThreadOffering, setNewThreadOffering] = useState<Offering | null>(null);
  const [creatingThread, setCreatingThread] = useState(false);
  const [createThreadError, setCreateThreadError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (search.trim()) params.set("search", search.trim());
    if (day) params.set("day", day);
    if (semester) params.set("semester", semester);
    if (type) params.set("type", type);
    if (onlyEligible) params.set("onlyEligible", "true");

    setLoading(true);
    setError("");
    apiRequest<OfferingResponse>(`/offerings?${params.toString()}`)
      .then((response) => {
        if (!active) return;
        setItems(response.data);
        setTotal(response.meta.total);
        setTotalPages(response.meta.totalPages);
      })
      .catch((requestError: unknown) => {
        if (active) setError(messageOf(requestError, "Gagal memuat jadwal."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [day, onlyEligible, page, reloadKey, search, semester, type]);

  async function chooseScheme(offering: Offering): Promise<void> {
    setSelectedOffering(offering);
    setSchemes([]);
    setSchemeError("");
    setLoadingSchemes(true);
    try {
      const allSchemes = await apiRequest<Scheme[]>("/schemes");
      setSchemes(allSchemes.filter((scheme) => scheme.term.id === offering.term.id));
    } catch (requestError) {
      setSchemeError(schemeErrorMessage(requestError, "Gagal memuat skema."));
    } finally {
      setLoadingSchemes(false);
    }
  }

  async function addToScheme(scheme: Scheme): Promise<void> {
    if (!selectedOffering) return;
    setAddingSchemeId(scheme.id);
    setSchemeError("");
    try {
      await apiRequest(`/schemes/${scheme.id}/items/${selectedOffering.id}`, { method: "POST" });
      setNotice(`${selectedOffering.course.code} berhasil ditambahkan ke ${scheme.name}.`);
      setSelectedOffering(null);
    } catch (requestError) {
      setSchemeError(schemeErrorMessage(requestError, "Gagal menambahkan kelas ke skema."));
    } finally {
      setAddingSchemeId("");
    }
  }

  async function openDiscussion(offering: Offering): Promise<void> {
    setOpeningDiscussionId(offering.id);
    setDiscussionError("");
    try {
      const params = new URLSearchParams({
        courseId: offering.course.id,
        lecturerIds: offering.lecturers.map((lecturer) => lecturer.id).join(","),
      });
      const found = await apiRequest<{ id: string | null }>(`/threads/lookup?${params.toString()}`);
      if (found.id) navigate(`/discussions/${found.id}`);
      else setNewThreadOffering(offering);
    } catch (requestError) {
      setDiscussionError(messageOf(requestError, "Gagal membuka diskusi."));
    } finally {
      setOpeningDiscussionId("");
    }
  }

  async function createDiscussion(): Promise<void> {
    if (!newThreadOffering) return;
    setCreatingThread(true);
    setCreateThreadError("");
    try {
      const thread = await apiRequest<{ id: string }>("/threads", {
        method: "POST",
        body: JSON.stringify({
          courseId: newThreadOffering.course.id,
          lecturerIds: newThreadOffering.lecturers.map((lecturer) => lecturer.id),
        }),
      });
      navigate(`/discussions/${thread.id}`);
    } catch (requestError) {
      setCreateThreadError(messageOf(requestError, "Gagal membuat diskusi."));
      setCreatingThread(false);
    }
  }

  function resetPage(): void {
    setPage(1);
  }

  const matchingSchemes = schemes;

  return (
    <main className="page grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Jadwal Perkuliahan</h1>
        <p className="text-sm text-slate-600">Cari kelas pada semester aktif, lalu tambahkan ke skema atau buka diskusinya.</p>
      </header>

      {notice && <Toast message={notice} onDismiss={() => setNotice("")} />}
      {discussionError && <ErrorBox message={discussionError} />}
      {user?.role === "STUDENT" && <SubscriptionToggle />}
      
      <section aria-label="Filter jadwal" className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Cari mata kuliah atau dosen"
          placeholder="Nama, kode, alias, atau dosen"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            resetPage();
          }}
        />
        <Select label="Hari" value={day} onChange={(event) => {
          setDay(event.target.value);
          resetPage();
        }}>
          <option value="">Semua hari</option>
          {DAYS.map((value) => <option key={value} value={value}>{DAY_LABELS[value]}</option>)}
        </Select>
        <Select label="Semester kurikulum" value={semester} onChange={(event) => {
          setSemester(event.target.value);
          resetPage();
        }}>
          <option value="">Semua semester</option>
          {Array.from({ length: 8 }, (_, index) => index + 1)
            .map((value) => <option key={value} value={value}>Semester {value}</option>)}
        </Select>
        <Select label="Jenis mata kuliah" value={type} onChange={(event) => {
          setType(event.target.value);
          resetPage();
        }}>
          <option value="">Wajib dan pilihan</option>
          <option value="CORE">Wajib</option>
          <option value="ELECTIVE">Pilihan</option>
        </Select>
        <label className="flex items-center gap-3 text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-4">
          <input
            checked={onlyEligible}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            onChange={(event) => {
              setOnlyEligible(event.target.checked);
              resetPage();
            }}
            type="checkbox"
          />
          Hanya tampilkan mata kuliah yang dapat diambil
        </label>
      </section>

      {loading ? (
        <Spinner label="Memuat jadwal..." />
      ) : error ? (
        <section className="grid justify-items-start gap-3">
          <ErrorBox message={error} />
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
        </section>
      ) : items.length === 0 ? (
        <EmptyState title="Tidak ada kelas" description="Coba ubah pencarian atau filter jadwal." />
      ) : (
        <>
          <p className="text-sm text-slate-600">Menampilkan {items.length} dari {total} kelas.</p>
          <section aria-label="Daftar kelas" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((offering) => {
              const meetings = offering.meetings.length > 0
                ? offering.meetings
                : [{ day: offering.day, startMin: offering.startMin, endMin: offering.endMin, room: offering.room }];
              const discussionUnavailable = offering.lecturers.length === 0;

              return (
                <article className="grid content-start gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" key={offering.id}>
                  <header className="grid gap-1">
                    <h2 className="font-semibold text-slate-900">{offering.course.code} · {offering.course.name}</h2>
                    <p className="text-sm text-slate-600">
                      Kelas {offering.className} · {offering.course.sks} SKS · {offering.term.year} {offering.term.type}
                    </p>
                  </header>
                  <div className="grid gap-2 text-sm text-slate-700">
                    {meetings.map((meeting, index) => (
                      <p key={`${meeting.day}-${meeting.startMin}-${index}`}>
                        <strong>{DAY_LABELS[meeting.day as (typeof DAYS)[number]] ?? meeting.day}</strong>
                        {" · "}{time(meeting.startMin)}–{time(meeting.endMin)} · {meeting.room}
                      </p>
                    ))}
                    <p>{offering.lecturers.map((lecturer) => lecturer.name).join(", ") || "Dosen belum diketahui"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge>{offering.language === "ID" ? "Bahasa Indonesia" : offering.language}</Badge>
                    <Badge>{offering.term.type === "GASAL" ? "Gasal" : "Genap"}</Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void chooseScheme(offering)}>
                      Tambah ke skema
                    </Button>
                    <Button
                      disabled={discussionUnavailable || openingDiscussionId !== ""}
                      onClick={() => void openDiscussion(offering)}
                      title={discussionUnavailable ? "Diskusi belum tersedia karena dosen belum diketahui." : undefined}
                    >
                      {openingDiscussionId === offering.id ? "Membuka..." : "Diskusi"}
                    </Button>
                  </div>
                  {discussionUnavailable && (
                    <p className="text-xs text-slate-600">Diskusi belum tersedia karena dosen belum diketahui.</p>
                  )}
                </article>
              );
            })}
          </section>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      <ConfirmModal
        open={newThreadOffering !== null}
        title="Buat diskusi baru?"
        confirmLabel="Buat diskusi"
        busyLabel="Membuat..."
        busy={creatingThread}
        error={createThreadError}
        variant="primary"
        onConfirm={() => void createDiscussion()}
        onClose={() => {
          setNewThreadOffering(null);
          setCreateThreadError("");
        }}
      >
        Belum ada diskusi untuk {newThreadOffering?.course.name} dengan dosen{" "}
        {newThreadOffering?.lecturers.map((lecturer) => lecturer.name).join(", ")}.
      </ConfirmModal>

      <Modal
        open={selectedOffering !== null}
        title="Pilih skema"
        onClose={() => setSelectedOffering(null)}
      >
        {selectedOffering && (
          <div className="grid gap-4">
            <p className="text-sm text-slate-600">
              Tambahkan {selectedOffering.course.code} · Kelas {selectedOffering.className} ke skema semester {selectedOffering.term.year} {selectedOffering.term.type}.
            </p>
            {loadingSchemes ? (
              <Spinner label="Memuat skema..." />
            ) : schemeError ? (
              <ErrorBox message={schemeError} />
            ) : matchingSchemes.length === 0 ? (
              <EmptyState
                title="Belum ada skema untuk semester ini"
                description="Buat skema semester ini terlebih dahulu untuk menambahkan kelas."
              >
                <Link className="font-semibold text-blue-700 underline" to="/schemes">Buka skema jadwal</Link>
              </EmptyState>
            ) : (
              <div className="grid gap-2">
                {matchingSchemes.map((scheme) => (
                  <Button
                    className="justify-start"
                    disabled={addingSchemeId !== ""}
                    key={scheme.id}
                    onClick={() => void addToScheme(scheme)}
                    variant="secondary"
                  >
                    {addingSchemeId === scheme.id ? "Menambahkan..." : scheme.name}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </main>
  );
}
