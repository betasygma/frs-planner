import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ThreadView } from "./ThreadView";
import { Button } from "./ui";

/** Panel samping diskusi; layar penuh di bawah 768px. */
export function DiscussionPanel({ threadId, onClose }: { threadId: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="discussion-panel-title"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain border-0 bg-slate-50 p-0 text-slate-900 backdrop:bg-slate-950/40 md:w-[32rem]"
      onCancel={(event) => {
        // Escape pada dialog konfirmasi di dalam panel tidak boleh menutup panel.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <h2 id="discussion-panel-title" className="m-0 text-lg font-bold">Diskusi</h2>
        <div className="flex items-center gap-3">
          <Link className="text-sm font-semibold text-blue-700 underline" to={`/discussions/${threadId}`}>Halaman penuh</Link>
          <Button variant="secondary" onClick={onClose}>Tutup</Button>
        </div>
      </header>
      <div className="p-4">
        <ThreadView key={threadId} threadId={threadId} inPanel />
      </div>
    </dialog>
  );
}
