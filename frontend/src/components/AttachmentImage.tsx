import { useEffect, useRef, useState } from "react";
import { apiBlob } from "../api/client";
import { Button, Modal } from "./ui";

/**
 * Gambar lampiran. Unduhan butuh token, jadi diambil sebagai blob (bukan <img src> langsung),
 * dan baru diambil saat mendekati layar.
 */
export function AttachmentImage({ id, name, onDownload }: { id: string; name: string; onDownload: () => void }) {
  const holderRef = useRef<HTMLButtonElement>(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    let active = true;
    let objectUrl = "";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        apiBlob(`/attachments/${encodeURIComponent(id)}`)
          .then((blob) => {
            if (!active) return;
            objectUrl = URL.createObjectURL(blob);
            setUrl(objectUrl);
          })
          .catch(() => {
            if (active) setFailed(true);
          });
      },
      { rootMargin: "200px" },
    );
    observer.observe(holder);
    return () => {
      active = false;
      observer.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, attempt]);

  function handleClick(): void {
    if (url) setOpen(true);
    else if (failed) {
      setFailed(false);
      setAttempt((value) => value + 1);
    }
  }

  return (
    <>
      <button
        ref={holderRef}
        type="button"
        className="grid min-h-32 w-full max-w-sm place-items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-0 text-sm text-slate-600"
        aria-label={failed ? `Muat ulang gambar ${name}` : `Perbesar gambar ${name}`}
        onClick={handleClick}
      >
        {url ? (
          <img className="block max-h-80 w-full object-contain" src={url} alt={name} />
        ) : (
          <span className="p-3">{failed ? "Gambar gagal dimuat. Ketuk untuk mencoba lagi." : "Memuat gambar..."}</span>
        )}
      </button>
      {open && (
        <Modal open title={name} onClose={() => setOpen(false)}>
          <div className="grid gap-3">
            <img className="mx-auto block max-h-[60vh] max-w-full object-contain" src={url} alt={name} />
            <Button variant="secondary" onClick={onDownload}>Unduh</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
