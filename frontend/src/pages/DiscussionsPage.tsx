import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { Button, EmptyState, ErrorBox, Input, Pagination, RefreshIndicator, Spinner } from "../components/ui";
import { useDebouncedValue } from "../lib/useDebouncedValue";

interface Thread {
  id: string;
  course: { code: string; name: string };
  lecturers: { id: string; code: string; name: string }[];
  latestActivity: string;
}

interface ThreadListResponse {
  data: Thread[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

const PAGE_SIZE = 20;

export function DiscussionsPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const query = useDebouncedValue(search.trim(), () => setPage(1));

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (query) params.set("search", query);

    setLoading(true);
    setError("");
    apiRequest<ThreadListResponse>(`/threads?${params.toString()}`)
      .then((response) => {
        if (!active) return;
        setThreads(response.data);
        setTotalPages(response.meta.totalPages);
        setLoaded(true);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : "Gagal memuat diskusi.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, reloadKey, query]);

  return (
    <main className="page grid gap-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="grid gap-2">
          <h1 className="text-2xl font-bold text-slate-900">Diskusi</h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Bahas tugas, metode pengajaran, dan penilaian. Serangan pribadi dilarang.
          </p>
        </div>
        <Link className="text-sm font-semibold text-blue-700 underline" to="/schedule">
          Cari kelas untuk memulai diskusi
        </Link>
      </header>

      <Input
        label="Cari mata kuliah atau dosen"
        placeholder="Nama atau kode mata kuliah, nama atau kode dosen"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <RefreshIndicator active={loading && loaded} />

      {error && (
        <section className="grid justify-items-start gap-3">
          <ErrorBox message={error} />
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
        </section>
      )}

      {!loaded ? (
        loading && <Spinner label="Memuat diskusi..." />
      ) : threads.length === 0 ? (
        <EmptyState
          title="Belum ada diskusi"
          description="Cari kelas dari halaman Jadwal untuk membuka atau memulai diskusinya."
        >
          <Link className="font-semibold text-blue-700 underline" to="/schedule">Buka jadwal</Link>
        </EmptyState>
      ) : (
        <>
          <section aria-label="Daftar diskusi" className="grid gap-3">
            {threads.map((thread) => (
              <Link
                className="grid gap-2 rounded-xl border border-slate-200 bg-white p-5 text-slate-900 no-underline shadow-sm outline-none transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-blue-500"
                key={thread.id}
                to={`/discussions/${thread.id}`}
              >
                <strong>{thread.course.code} · {thread.course.name}</strong>
                <span className="text-sm text-slate-700">
                  Dosen: {thread.lecturers.map((lecturer) => lecturer.name).join(", ")}
                </span>
                <span className="text-sm text-slate-600">
                  Aktivitas terakhir: {new Date(thread.latestActivity).toLocaleString("id-ID")}
                </span>
                <span className="text-sm font-semibold text-blue-700">Buka diskusi</span>
              </Link>
            ))}
          </section>
          <Pagination label="Paginasi diskusi" page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </main>
  );
}
