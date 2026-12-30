import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchAll } from "../lib/pagination";
import { Button, EmptyState, ErrorBox, Select, Spinner } from "../components/ui";
import { CoursesTab } from "./admin/CoursesTab";
import { LecturersTab } from "./admin/LecturersTab";
import { TermsTab } from "./admin/TermsTab";
import { ImportTab } from "./admin/ImportTab";
import { OfferingsTab } from "./admin/OfferingsTab";
import { PublicationTab } from "./admin/PublicationTab";
import { messageOf, termLabel, type Term } from "./admin/shared";

const TABS = [
  { id: "kelas", label: "Kelas" },
  { id: "matkul", label: "Mata kuliah" },
  { id: "dosen", label: "Dosen" },
  { id: "term", label: "Periode" },
  { id: "impor", label: "Impor" },
  { id: "publikasi", label: "Publikasi" },
] as const;

export function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.find((item) => item.id === searchParams.get("tab"))?.id ?? "kelas";
  const [terms, setTerms] = useState<Term[]>([]);
  const [termId, setTermId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchAll<Term>("/admin/terms")
      .then((response) => {
        if (!active) return;
        setTerms(response);
        setTermId((current) => response.some((term) => term.id === current)
          ? current
          : (response.find((term) => term.isActive) ?? response[0])?.id ?? "");
      })
      .catch((requestError: unknown) => {
        if (active) setError(messageOf(requestError, "Gagal memuat periode."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <main className="page grid gap-4">
      <h1 className="m-0 text-2xl font-bold">Admin</h1>

      <nav aria-label="Menu admin" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {TABS.map((item) => (
          <Button
            key={item.id}
            variant={tab === item.id ? "primary" : "secondary"}
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => setSearchParams({ tab: item.id })}
          >
            {item.label}
          </Button>
        ))}
      </nav>

      {loading && terms.length === 0 ? (
        <Spinner label="Memuat periode..." />
      ) : error ? (
        <div className="grid justify-items-start gap-3">
          <ErrorBox message={error} />
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
        </div>
      ) : tab === "matkul" ? (
        <CoursesTab />
      ) : tab === "dosen" ? (
        <LecturersTab />
      ) : tab === "term" ? (
        <TermsTab terms={terms} onChange={() => setReloadKey((key) => key + 1)} />
      ) : tab === "impor" ? (
        <ImportTab />
      ) : !termId ? (
        <EmptyState title="Belum ada periode" description="Jalankan seed database terlebih dahulu." />
      ) : (
        <>
          <div className="w-full sm:w-64">
            <Select label="Periode" value={termId} onChange={(event) => setTermId(event.target.value)}>
              {terms.map((term) => <option key={term.id} value={term.id}>{termLabel(term)}</option>)}
            </Select>
          </div>
          {/* key: ganti term mengosongkan state tab. */}
          {tab === "kelas"
            ? <OfferingsTab key={termId} termId={termId} />
            : <PublicationTab key={termId} termId={termId} />}
        </>
      )}
    </main>
  );
}