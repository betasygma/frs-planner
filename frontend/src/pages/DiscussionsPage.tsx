import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";

interface Thread {
  id: string;
  course: { code: string; name: string };
  latestActivity: string;
}

export function DiscussionsPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    setLoading(true);
    apiRequest<{ data: Thread[] }>(`/threads?${params.toString()}`)
      .then((response) => setThreads(response.data))
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : "Gagal memuat diskusi.");
      })
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <main className="page">
      <h1>Diskusi</h1>
      <p>Pembahasan boleh membahas tugas, metode pengajaran, dan penilaian. Serangan pribadi dilarang.</p>
      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Cari mata kuliah atau dosen"
      />
      {loading && <p>Memuat diskusi...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && threads.length === 0 && <p>Belum ada diskusi.</p>}
      <div className="scheme-grid">
        {threads.map((thread) => (
          <Link
            className="scheme-card rounded-lg text-slate-900 no-underline outline-none transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-blue-500"
            key={thread.id}
            to={`/discussions/${thread.id}`}
          >
            <strong>{thread.course.code} · {thread.course.name}</strong>
            <span>Aktivitas terakhir: {new Date(thread.latestActivity).toLocaleString("id-ID")}</span>
            <span className="font-semibold text-blue-700">Buka diskusi</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
