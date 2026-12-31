import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { DiscussionPanel } from "../components/DiscussionPanel";
import { SubscriptionToggle } from "../components/SubscriptionToggle";
import { schemeErrorMessage } from "../lib/schemeErrorMessage";
import { fetchAll } from "../lib/pagination";
import { SEARCH_DELAY_MS } from "../lib/useDebouncedValue";
import {
  Badge,
  Button,
  ConfirmModal,
  EmptyState,
  ErrorBox,
  Input,
  Modal,
  Pagination,
  RefreshIndicator,
  Select,
  Spinner,
  Toast,
} from "../components/ui";
import { periodLabel } from "../lib/period";

interface Meeting {
  day: string;
  startMin: number;
  endMin: number;
  room: string;
}

interface Offering {
  id: string;
  course: { id: string; code: string; name: string; sks: number };
  term: { id: string; year: number; type: "GASAL" | "GENAP"; isActive: boolean };
  className: string;
  day: string;
  startMin: number;
  endMin: number;
  room: string;
  language: string;
  meetings: Meeting[];
  lecturers: { id: string; code: string; name: string }[];
}

interface CourseEligibility {
  id: string;
  status: string;
  eligible: boolean;
  reasons: { code: string; message: string }[];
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

interface FilterOptions {
  terms: { id: string; year: number; type: "GASAL" | "GENAP"; isActive: boolean }[];
  programs: string[];
  languages: string[];
  courses: { id: string; code: string; name: string }[];
  lecturers: { id: string; code: string; name: string }[];
}

const NO_OPTIONS: FilterOptions = { terms: [], programs: [], languages: [], courses: [], lecturers: [] };

/** Nama parameter sama dengan API, kecuali "q" untuk pencarian. */
const FILTER_KEYS = ["term", "day", "program", "course", "lecturer", "language", "semester", "type", "onlyEligible"] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

// Nilai dari URL bisa diketik bebas; yang tidak dikenal diabaikan agar API tidak menolak.
const ALLOWED: Partial<Record<FilterKey, readonly string[]>> = {
  day: ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"],
  program: ["IF", "RPL", "RKA", "ALL"],
  semester: ["1", "2", "3", "4", "5", "6", "7", "8"],
  type: ["CORE", "ELECTIVE"],
  onlyEligible: ["true"],
};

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

function languageLabel(code: string): string {
  return code === "ID" ? "Bahasa Indonesia" : code === "EN" ? "Bahasa Inggris" : code;
}

/** Selalu mulai dari URL saat ini, sehingga timer pencarian tidak menimpa filter yang baru dipilih. */
function withParams(changes: Record<string, string>): URLSearchParams {
  const next = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

export function SchedulePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const discussionTrigger = useRef<HTMLElement | null>(null);
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = (key: FilterKey): string => {
    const value = searchParams.get(key) ?? "";
    return ALLOWED[key] && !ALLOWED[key].includes(value) ? "" : value;
  };
  const urlSearch = searchParams.get("q") ?? "";
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const apiParams = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (urlSearch) apiParams.set("search", urlSearch);
  for (const key of FILTER_KEYS) {
    if (filter(key)) apiParams.set(key, filter(key));
  }
  const queryString = apiParams.toString();
  const activeCount = FILTER_KEYS.filter((key) => filter(key)).length;

  const [search, setSearch] = useState(urlSearch);
  const committedSearch = useRef(urlSearch);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [options, setOptions] = useState<FilterOptions>(NO_OPTIONS);
  const [optionsError, setOptionsError] = useState("");
  const [result, setResult] = useState<(OfferingResponse & { query: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedOffering, setSelectedOffering] = useState<Offering | null>(null);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [loadingSchemes, setLoadingSchemes] = useState(false);
  const [schemeError, setSchemeError] = useState("");
  const [addingSchemeId, setAddingSchemeId] = useState("");
  const [studyMap, setStudyMap] = useState<Map<string, CourseEligibility>>(new Map());
  const [studyMapError, setStudyMapError] = useState("");
  const [advisorApproved, setAdvisorApproved] = useState(false);
  const [openingDiscussionId, setOpeningDiscussionId] = useState("");
  const [discussionError, setDiscussionError] = useState("");
  const [newThreadOffering, setNewThreadOffering] = useState<Offering | null>(null);
  const [creatingThread, setCreatingThread] = useState(false);
  const [createThreadError, setCreateThreadError] = useState("");
  const [notice, setNotice] = useState("");

  function update(changes: Record<string, string>): void {
    setSearchParams(withParams(changes), { replace: true });
  }

  function setFilter(key: FilterKey, value: string): void {
    // Pilihan mata kuliah, dosen, dan bahasa berbeda di tiap term.
    update({ [key]: value, page: "", ...(key === "term" ? { course: "", lecturer: "", language: "", program: "" } : {}) });
  }

  function resetFilters(): void {
    committedSearch.current = "";
    setSearch("");
    update({ q: "", page: "", ...Object.fromEntries(FILTER_KEYS.map((key) => [key, ""])) });
  }

  // URL berubah dari luar kotak pencarian (mis. tombol kembali atau tautan menu).
  useEffect(() => {
    if (urlSearch === committedSearch.current) return;
    committedSearch.current = urlSearch;
    setSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const next = search.trim();
    if (next === committedSearch.current) return;
    const timer = window.setTimeout(() => {
      committedSearch.current = next;
      update({ q: next, page: "" });
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const termFilter = filter("term");
  useEffect(() => {
    let active = true;
    setOptionsError("");
    apiRequest<FilterOptions>(`/offerings/filters${termFilter ? `?${new URLSearchParams({ term: termFilter })}` : ""}`)
      .then((response) => {
        if (active) setOptions(response);
      })
      .catch(() => {
        if (!active) return;
        setOptions(NO_OPTIONS);
        setOptionsError("Sebagian pilihan filter gagal dimuat.");
      });
    return () => {
      active = false;
    };
  }, [termFilter, reloadKey]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiRequest<OfferingResponse>(`/offerings?${queryString}`)
      .then((response) => {
        if (!active) return;
        const { totalPages } = response.meta;
        // Halaman di URL melewati batas: pindah ke halaman terakhir.
        if (totalPages > 0 && response.meta.page > totalPages) {
          update({ page: String(totalPages) });
          return;
        }
        setResult({ ...response, query: queryString });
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
  }, [queryString, reloadKey]);

  const isStudent = user?.role === "STUDENT";
  useEffect(() => {
    if (!isStudent) return;
    let active = true;
    apiRequest<{ data: CourseEligibility[] }>("/academic/study-map")
      .then((response) => {
        if (active) setStudyMap(new Map(response.data.map((course) => [course.id, course])));
      })
      .catch(() => {
        if (active) setStudyMapError("Status kelayakan mata kuliah gagal dimuat. Muat ulang halaman.");
      });
    return () => {
      active = false;
    };
  }, [isStudent]);

  async function chooseScheme(offering: Offering): Promise<void> {
    setSelectedOffering(offering);
    setSchemes([]);
    setSchemeError("");
    setLoadingSchemes(true);
    setAdvisorApproved(false);
    try {
      const allSchemes = await fetchAll<Scheme>("/schemes");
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
      await apiRequest(`/schemes/${scheme.id}/items/${selectedOffering.id}`, {
        method: "POST",
        body: JSON.stringify({ advisorApproved }),
      });
      setNotice(`${selectedOffering.course.code} berhasil ditambahkan ke ${scheme.name}.`);
      setSelectedOffering(null);
    } catch (requestError) {
      setSchemeError(schemeErrorMessage(requestError, "Gagal menambahkan kelas ke skema."));
    } finally {
      setAddingSchemeId("");
    }
  }

  // Kelayakan berlaku untuk periode aktif saja.
  const eligibilityOf = (offering: Offering) =>
    offering.term.isActive ? studyMap.get(offering.course.id) : undefined;
  const selectedCourse = selectedOffering ? eligibilityOf(selectedOffering) : undefined;
  // Kotak izin hanya muncul bila penghalangnya prasyarat saja.
  const needsPermission = Boolean(
    selectedCourse && selectedCourse.status !== "PASSED" && selectedCourse.reasons.length > 0 &&
    selectedCourse.reasons.every((reason) => reason.code === "PREREQUISITE"),
  );

  const threadId = searchParams.get("diskusi") ?? "";

  // Entri riwayat baru, sehingga tombol kembali menutup panel.
  function showThread(id: string): void {
    setSearchParams(withParams({ diskusi: id }), { state: { panel: true } });
  }

  function closeThread(): void {
    if ((location.state as { panel?: boolean } | null)?.panel) navigate(-1);
    else update({ diskusi: "" });
  }

  // Tombol pemicu sempat dinonaktifkan saat mencari utas, jadi fokus dikembalikan sendiri.
  useEffect(() => {
    if (!threadId) discussionTrigger.current?.focus();
  }, [threadId]);

  async function openDiscussion(offering: Offering): Promise<void> {
    discussionTrigger.current = document.activeElement as HTMLElement | null;
    setOpeningDiscussionId(offering.id);
    setDiscussionError("");
    try {
      const params = new URLSearchParams({
        courseId: offering.course.id,
        lecturerIds: offering.lecturers.map((lecturer) => lecturer.id).join(","),
      });
      const found = await apiRequest<{ id: string | null }>(`/threads/lookup?${params.toString()}`);
      if (found.id) showThread(found.id);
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
      setNewThreadOffering(null);
      setCreatingThread(false);
      showThread(thread.id);
    } catch (requestError) {
      setCreateThreadError(messageOf(requestError, "Gagal membuat diskusi."));
      setCreatingThread(false);
    }
  }

  const matchingSchemes = schemes;
  const items = result?.data ?? [];
  const stale = result !== null && result.query !== queryString;
  const activeTerm = options.terms.find((term) => term.isActive);

  return (
    <main className="page grid gap-6">
      <header className="grid gap-2">
        <h1 className="m-0 text-2xl font-bold text-slate-900">Jadwal Perkuliahan</h1>
        <p className="m-0 text-sm text-slate-600">Cari kelas, lalu tambahkan ke skema atau buka diskusinya.</p>
      </header>

      {notice && <Toast message={notice} onDismiss={() => setNotice("")} />}
      {discussionError && <ErrorBox message={discussionError} />}
      <section aria-label="Filter jadwal" className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <Input
          type="search"
          label="Cari mata kuliah atau dosen"
          placeholder="Nama, kode, alias, atau dosen"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="md:hidden"
            aria-expanded={filtersOpen}
            aria-controls="schedule-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            Filter{activeCount > 0 ? ` (${activeCount} aktif)` : ""}
          </Button>
          {(activeCount > 0 || search !== "") && (
            <Button variant="secondary" onClick={resetFilters}>Hapus filter</Button>
          )}
        </div>
        <div id="schedule-filters" className={`${filtersOpen ? "grid" : "hidden"} gap-4 md:grid md:grid-cols-2 lg:grid-cols-4`}>
          <Select
            label="Periode"
            value={termFilter === activeTerm?.id ? "" : termFilter}
            onChange={(event) => setFilter("term", event.target.value)}
          >
            <option value="">{activeTerm ? `${periodLabel(activeTerm.year, activeTerm.type)} (aktif)` : "Periode aktif"}</option>
            {options.terms.filter((term) => !term.isActive)
              .map((term) => <option key={term.id} value={term.id}>{periodLabel(term.year, term.type)}</option>)}
          </Select>
          <Select label="Hari" value={filter("day")} onChange={(event) => setFilter("day", event.target.value)}>
            <option value="">Semua hari</option>
            {DAYS.map((value) => <option key={value} value={value}>{DAY_LABELS[value]}</option>)}
          </Select>
          <Select label="Program" value={filter("program")} onChange={(event) => setFilter("program", event.target.value)}>
            <option value="">Semua program</option>
            {options.programs.map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select label="Mata kuliah" value={filter("course")} onChange={(event) => setFilter("course", event.target.value)}>
            <option value="">Semua mata kuliah</option>
            {options.courses.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.name}</option>)}
          </Select>
          <Select label="Dosen" value={filter("lecturer")} onChange={(event) => setFilter("lecturer", event.target.value)}>
            <option value="">Semua dosen</option>
            {options.lecturers.map((lecturer) => <option key={lecturer.id} value={lecturer.id}>{lecturer.name} ({lecturer.code})</option>)}
          </Select>
          <Select label="Bahasa" value={filter("language")} onChange={(event) => setFilter("language", event.target.value)}>
            <option value="">Semua bahasa</option>
            {options.languages.map((value) => <option key={value} value={value}>{languageLabel(value)}</option>)}
          </Select>
          <Select label="Semester kurikulum" value={filter("semester")} onChange={(event) => setFilter("semester", event.target.value)}>
            <option value="">Semua semester</option>
            {Array.from({ length: 8 }, (_, index) => index + 1)
              .map((value) => <option key={value} value={value}>Semester {value}</option>)}
          </Select>
          <Select label="Jenis mata kuliah" value={filter("type")} onChange={(event) => setFilter("type", event.target.value)}>
            <option value="">Wajib dan pilihan</option>
            <option value="CORE">Wajib</option>
            <option value="ELECTIVE">Pilihan</option>
          </Select>
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700 md:col-span-2 lg:col-span-4">
            <input
              checked={filter("onlyEligible") === "true"}
              className="h-5 w-5"
              onChange={(event) => setFilter("onlyEligible", event.target.checked ? "true" : "")}
              type="checkbox"
            />
            Hanya tampilkan mata kuliah yang dapat diambil
          </label>
        </div>
        {optionsError && <ErrorBox message={optionsError} />}
        {studyMapError && <ErrorBox message={studyMapError} />}
        {optionsError && (
          <Button variant="secondary" className="w-fit" onClick={() => setReloadKey((key) => key + 1)}>
            Muat ulang filter
          </Button>
        )}
      </section>

      <RefreshIndicator active={loading && result !== null} />

      {error && (
        <section className="grid justify-items-start gap-3">
          <ErrorBox message={error} />
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
        </section>
      )}

      {result === null ? (
        loading && <Spinner label="Memuat jadwal..." />
      ) : items.length === 0 ? (
        <EmptyState title="Tidak ada kelas" description="Coba ubah pencarian atau tekan Hapus filter." />
      ) : (
        <>
          <p className="m-0 text-sm text-slate-600">Menampilkan {items.length} dari {result.meta.total} kelas.</p>
          <section aria-label="Daftar kelas" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((offering) => {
              const meetings = offering.meetings.length > 0
                ? offering.meetings
                : [{ day: offering.day, startMin: offering.startMin, endMin: offering.endMin, room: offering.room }];
              const discussionUnavailable = offering.lecturers.length === 0;

              return (
                <article className="grid content-start gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" key={offering.id}>
                  <header className="grid gap-1">
                    <h2 className="m-0 font-semibold text-slate-900">{offering.course.code} · {offering.course.name}</h2>
                    <p className="m-0 text-sm text-slate-600">
                      Kelas {offering.className} · {offering.course.sks} SKS · {periodLabel(offering.term.year, offering.term.type)}
                    </p>
                  </header>
                  <div className="grid gap-2 text-sm text-slate-700">
                    {meetings.map((meeting, index) => (
                      <p className="m-0" key={`${meeting.day}-${meeting.startMin}-${index}`}>
                        <strong>{DAY_LABELS[meeting.day as (typeof DAYS)[number]] ?? meeting.day}</strong>
                        {" · "}{time(meeting.startMin)}–{time(meeting.endMin)} · {meeting.room}
                      </p>
                    ))}
                    <p className="m-0">{offering.lecturers.map((lecturer) => lecturer.name).join(", ") || "Dosen belum diketahui"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge>{languageLabel(offering.language)}</Badge>
                    {eligibilityOf(offering)?.status === "PASSED" && <Badge tone="success">Sudah dikuasai</Badge>}
                    {eligibilityOf(offering)?.status !== "PASSED" && eligibilityOf(offering)?.eligible === false && (
                      <Badge tone="warning">Belum bisa diambil</Badge>
                    )}
                  </div>
                  {eligibilityOf(offering)?.eligible === false && eligibilityOf(offering)?.status !== "PASSED" && (
                    <p className="m-0 text-sm text-amber-800">
                      {eligibilityOf(offering)?.reasons.map((reason) => reason.message).join(" ")}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Button disabled={stale || !offering.term.isActive} onClick={() => void chooseScheme(offering)}>
                      Tambah ke skema
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={stale || discussionUnavailable || openingDiscussionId !== ""}
                      onClick={() => void openDiscussion(offering)}
                      title={discussionUnavailable ? "Diskusi belum tersedia karena dosen belum diketahui." : undefined}
                    >
                      {openingDiscussionId === offering.id ? "Membuka..." : "Diskusi"}
                    </Button>
                  </div>
                  {discussionUnavailable && (
                    <p className="m-0 text-xs text-slate-600">Diskusi belum tersedia karena dosen belum diketahui.</p>
                  )}
                  {!offering.term.isActive && (
                    <p className="m-0 text-xs text-slate-600">Periode tidak aktif, tidak bisa ditambahkan ke skema.</p>
                  )}
                </article>
              );
            })}
          </section>
          <Pagination page={page} totalPages={result.meta.totalPages} onPageChange={(next) => update({ page: String(next) })} />
        </>
      )}

      {user?.role === "STUDENT" && <SubscriptionToggle />}

      {threadId && <DiscussionPanel threadId={threadId} onClose={closeThread} />}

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
              Tambahkan {selectedOffering.course.code} · {selectedOffering.course.name} · Kelas {selectedOffering.className} ke skema periode {periodLabel(selectedOffering.term.year, selectedOffering.term.type)}.
            </p>
            {schemeError && <ErrorBox message={schemeError} />}
            {needsPermission && !loadingSchemes && (
              <label className="flex min-h-11 items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5"
                  checked={advisorApproved}
                  onChange={(event) => setAdvisorApproved(event.target.checked)}
                />
                Saya sudah mendapat izin dosen wali untuk mengambilnya bersama prasyarat. Prasyaratnya harus sudah ada di skema.
              </label>
            )}
            {loadingSchemes ? (
              <Spinner label="Memuat skema..." />
            ) : matchingSchemes.length === 0 ? (
              !schemeError && (
              <EmptyState
                title="Belum ada skema untuk periode ini"
                description="Buat skema periode ini terlebih dahulu untuk menambahkan kelas."
              >
                <Link className="font-semibold text-blue-700 underline" to="/schemes">Buka skema jadwal</Link>
              </EmptyState>
              )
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
