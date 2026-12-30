import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../../api/client";
import { 
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Pagination,
  ConfirmModal,
  Textarea,
  Spinner,
  RefreshIndicator,
  Toast
} from "../../components/ui";
import type { Paginated } from "../../lib/pagination";
import { messageOf } from "./shared";

interface Change {
  id: string;
  summary: string;
  createdAt: string;
}

export function PublicationTab({ termId }: { termId: string }) {
  const [changes, setChanges] = useState<Change[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  // Publikasi mengirim semua perubahan, bukan hanya yang tampil di halaman ini.
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    apiRequest<Paginated<Change>>(`/admin/changes?termId=${encodeURIComponent(termId)}&page=${page}&limit=20`)
      .then((response) => {
        if (!active) return;
        setChanges(response.data);
        setTotalPages(response.meta.totalPages);
        setTotal(response.meta.total);
        setHasLoaded(true);
      })
      .catch((requestError: unknown) => {
        if (active) setLoadError(messageOf(requestError, "Gagal memuat perubahan."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [termId, page, reloadKey]);

  async function publish(): Promise<void> {
    setPublishing(true);
    setPublishError("");
    try {
      const response = await apiRequest<{ recipientCount: number; changeCount: number }>("/admin/publications", {
        method: "POST",
        body: JSON.stringify({ termId, message: message.trim() }),
      });
      setNotice(`${response.changeCount} perubahan dipublikasikan kepada ${response.recipientCount} penerima.`);
      setMessage("");
      setPage(1);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setPublishError(messageOf(requestError, "Gagal memublikasikan."));
    } finally {
      setPublishing(false);
      setConfirming(false);
    }
  }

  function askConfirmation(event: FormEvent): void {
    event.preventDefault();
    if (message.trim()) setConfirming(true);
  }

  return (
    <div className="grid gap-4">
      {notice && <Toast message={notice} onDismiss={() => setNotice("")} />}
      {publishError && <ErrorBox message={publishError} />}

      <RefreshIndicator active={loading && hasLoaded} />
      {loadError && hasLoaded && <ErrorBox message={loadError} />}

      {loading && !hasLoaded ? (
        <Spinner label="Memuat perubahan..." />
      ) : loadError && !hasLoaded ? (
        <div className="grid justify-items-start gap-3">
          <ErrorBox message={loadError} />
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
        </div>
      ) : changes.length === 0 ? (
        <EmptyState title="Tidak ada perubahan" description="Semua perubahan jadwal sudah dipublikasikan." />
      ) : (
        <>
          <Card>
            <h2 className="mt-0 text-lg font-semibold">{total} perubahan belum dipublikasikan</h2>
            <ul className="m-0 grid max-h-80 gap-2 overflow-y-auto pl-5 text-sm">
              {changes.map((change) => (
                <li key={change.id}>
                  {change.summary}{" "}
                  <span className="text-slate-500">({new Date(change.createdAt).toLocaleString("id-ID")})</span>
                </li>
              ))}
            </ul>
          </Card>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          <form className="grid justify-items-start gap-3" onSubmit={askConfirmation}>
            <div className="w-full">
              <Textarea
                label="Pesan untuk mahasiswa"
                rows={3}
                required
                maxLength={2000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={!message.trim() || publishing}>Publikasikan</Button>
          </form>
        </>
      )}

      <ConfirmModal
        open={confirming}
        title="Publikasikan perubahan"
        variant="primary"
        confirmLabel="Kirim sekarang"
        busyLabel="Mengirim..."
        busy={publishing}
        onConfirm={() => void publish()}
        onClose={() => setConfirming(false)}
      >
        Kirim {total} perubahan lewat email? Email yang sudah terkirim tidak bisa ditarik.
      </ConfirmModal>
    </div>
  );
}
