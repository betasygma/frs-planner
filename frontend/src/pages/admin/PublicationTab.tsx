import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../../api/client";
import { Button, Card, EmptyState, ErrorBox, Modal, Spinner, Toast } from "../../components/ui";
import { messageOf } from "./shared";

interface Change {
  id: string;
  summary: string;
  createdAt: string;
}

export function PublicationTab({ termId }: { termId: string }) {
  const [changes, setChanges] = useState<Change[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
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
    apiRequest<Change[]>(`/admin/changes?termId=${encodeURIComponent(termId)}`)
      .then((response) => {
        if (active) setChanges(response);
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
  }, [termId, reloadKey]);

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

      {loading ? (
        <Spinner label="Memuat perubahan..." />
      ) : loadError ? (
        <div className="grid justify-items-start gap-3">
          <ErrorBox message={loadError} />
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
        </div>
      ) : changes.length === 0 ? (
        <EmptyState title="Tidak ada perubahan" description="Semua perubahan jadwal sudah dipublikasikan." />
      ) : (
        <>
          <Card>
            <h2 className="mt-0 text-lg font-semibold">{changes.length} perubahan belum dipublikasikan</h2>
            <ul className="m-0 grid max-h-80 gap-2 overflow-y-auto pl-5 text-sm">
              {changes.map((change) => (
                <li key={change.id}>
                  {change.summary}{" "}
                  <span className="text-slate-500">({new Date(change.createdAt).toLocaleString("id-ID")})</span>
                </li>
              ))}
            </ul>
          </Card>
          <form className="grid justify-items-start gap-3" onSubmit={askConfirmation}>
            <label className="grid w-full gap-2 text-sm font-medium text-slate-700">
              Pesan untuk mahasiswa
              <textarea
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                rows={3}
                required
                maxLength={2000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={!message.trim() || publishing}>Publikasikan</Button>
          </form>
        </>
      )}

      <Modal open={confirming} title="Publikasikan perubahan" onClose={() => !publishing && setConfirming(false)}>
        <div className="grid gap-4">
          <p className="m-0 text-sm text-slate-700">
            Kirim {changes.length} perubahan lewat email? Email yang sudah terkirim tidak bisa ditarik.
          </p>
          <Button disabled={publishing} onClick={() => void publish()}>
            {publishing ? "Mengirim..." : "Kirim sekarang"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
