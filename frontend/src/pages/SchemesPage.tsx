import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";

interface Scheme {
  id: string;
  name: string;
  status: "OK" | "CONFLICT" | "OUTDATED";
  reason: string | null;
  items: { id: string; course: { code: string; name: string }; className: string }[];
  term: { year: number; type: "GASAL" | "GENAP" };
}

export function SchemesPage() {
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(): Promise<void> {
    try {
      setLoading(true);
      setSchemes(await apiRequest<Scheme[]>("/schemes"));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Gagal memuat skema.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createScheme(): Promise<void> {
    if (!name.trim()) return;
    await apiRequest<Scheme>("/schemes", {
      method: "POST",
      body: JSON.stringify({ name: name.trim() }),
    });
    setName("");
    await load();
  }

  if (loading) return <main className="page"><p>Memuat skema...</p></main>;

  return (
    <main className="page">
      <h1>Skema Jadwal</h1>
      {error && <p className="error">{error}</p>}
      <div className="scheme-create">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nama skema" />
        <button type="button" onClick={() => void createScheme()}>Buat Skema</button>
      </div>
      {schemes.length === 0 ? <p>Belum ada skema.</p> : (
        <div className="scheme-grid">
          {schemes.map((scheme) => (
            <article className="scheme-card" key={scheme.id}>
              <h2>{scheme.name}</h2>
              <p>{scheme.term.year} {scheme.term.type} · <strong>{scheme.status}</strong></p>
              {scheme.reason && <p className="locked-reason">{scheme.reason}</p>}
              {scheme.items.map((item) => (
                <span className="scheme-item" key={item.id}>{item.course.code} · Kelas {item.className}</span>
              ))}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
