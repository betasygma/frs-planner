import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../api/client";
import { Button, ErrorBox, Modal } from "./ui";

export function HideCommentModal({
  commentId,
  onClose,
  onHidden,
}: {
  commentId: string | null;
  onClose: () => void;
  onHidden: () => void;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setReason("");
    setError("");
  }, [commentId]);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!commentId || !reason.trim()) return;
    setSaving(true);
    setError("");
    try {
      await apiRequest(`/admin/comments/${encodeURIComponent(commentId)}/hide`, {
        method: "PATCH",
        body: JSON.stringify({ reason: reason.trim() }),
      });
      onHidden();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? `Gagal menyembunyikan komentar. ${requestError.message}`
          : "Gagal menyembunyikan komentar.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={commentId !== null} title="Sembunyikan komentar" onClose={() => !saving && onClose()}>
      <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
        <p className="m-0 text-sm text-slate-700">
          Isi dan lampiran komentar tidak akan tampil lagi. Tindakan ini tidak bisa dibatalkan dari aplikasi.
        </p>
        <label className="grid gap-2 text-sm font-medium text-slate-700">
          Alasan (wajib, maks. 300 karakter)
          <textarea
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            rows={3}
            required
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        {error && <ErrorBox message={error} />}
        <Button type="submit" variant="danger" disabled={saving || !reason.trim()}>
          {saving ? "Menyembunyikan..." : "Sembunyikan komentar"}
        </Button>
      </form>
    </Modal>
  );
}
