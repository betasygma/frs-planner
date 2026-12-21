import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";

interface Offering {
  id: string;
  course: { code: string; name: string; sks: number };
  className: string;
  day: string;
  startMin: number;
  endMin: number;
  room: string;
  language: string;
  lecturers: { code: string; name: string }[];
}

function time(minutes: number): string {
  return `${Math.floor(minutes / 60).toString().padStart(2, "0")}:${(minutes % 60).toString().padStart(2, "0")}`;
}

export function SchedulePage() {
  const [items, setItems] = useState<Offering[]>([]);
  const [search, setSearch] = useState("");
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (onlyEligible) params.set("onlyEligible", "true");

    setLoading(true);
    apiRequest<{ data: Offering[] }>(`/offerings?${params.toString()}`)
      .then((response) => setItems(response.data))
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : "Gagal memuat jadwal.");
      })
      .finally(() => setLoading(false));
  }, [search, onlyEligible]);

  return (
    <main className="page">
      <h1>Jadwal Perkuliahan</h1>
      <div className="filters">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari mata kuliah atau dosen" />
        <label><input type="checkbox" checked={onlyEligible} onChange={(event) => setOnlyEligible(event.target.checked)} /> Hanya yang dapat diambil</label>
      </div>
      {loading && <p>Memuat jadwal...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && items.length === 0 && <p>Tidak ada kelas.</p>}
      <div className="offering-grid">
        {items.map((offering) => (
          <article className="offering-card" key={offering.id}>
            <strong>{offering.course.code} · {offering.course.name}</strong>
            <span>Kelas {offering.className} · {offering.course.sks} SKS</span>
            <span>{offering.day}, {time(offering.startMin)}–{time(offering.endMin)}</span>
            <span>{offering.room} · {offering.language}</span>
            <span>{offering.lecturers.map((lecturer) => lecturer.name).join(", ") || "Dosen belum diketahui"}</span>
            <button type="button">Diskusi</button>
          </article>
        ))}
      </div>
    </main>
  );
}
