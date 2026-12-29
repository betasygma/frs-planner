import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { ApiRequestError, apiBlob, apiRequest } from "../api/client";
import { ACCEPTED_FILES, ATTACHMENT_HELP, validateFiles } from "../lib/attachments";
import { AttachmentImage } from "./AttachmentImage";
import { HideCommentModal } from "./HideCommentModal";
import { 
  Badge, 
  Button, 
  Card, 
  EmptyState, 
  ErrorBox, 
  ConfirmModal, 
  Textarea, 
  Spinner, 
  RefreshIndicator,
  Toast 
} from "./ui";

interface ThreadAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
}

interface ThreadComment {
  id: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  rootId: string | null;
  replyToId: string | null;
  deletedAt: string | null;
  hiddenAt: string | null;
  hiddenReason?: string | null;
  author: { id: string; name: string };
  attachments: ThreadAttachment[];
}

interface Thread {
  id: string;
  course: { id: string; code: string; name: string };
  lecturers: { id: string; code: string; name: string }[];
  guideline: string;
  comments: ThreadComment[];
}

interface Draft {
  body: string;
  files: File[];
  replyTarget: ThreadComment | null;
  editingComment: ThreadComment | null;
  editingBody: string;
}

// Di memori saja: isian bertahan saat panel ditutup atau halaman diganti, hilang saat dimuat ulang.
const drafts = new Map<string, Draft>();

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    if (error.statusCode === 400) {
      if (error.message.includes("Maximum 3 files")) return "Maksimal tiga lampiran untuk setiap komentar.";
      if (error.message.includes("Invalid") || error.message.includes("signature")) {
        return "Jenis atau isi berkas tidak sesuai dengan daftar yang didukung.";
      }
    }
    if (error.statusCode === 413) return "Ukuran lampiran melebihi batas yang diizinkan.";
    if (error.statusCode === 403) return "Anda tidak memiliki izin untuk mengubah komentar ini.";
    if (error.statusCode === 404) return "Diskusi atau komentar tidak ditemukan.";
    if (error.statusCode === 409) return "Komentar ini tidak dapat diubah.";
  }
  return error instanceof Error ? `${fallback} ${error.message}` : fallback;
}

function quoteSnippet(text: string): string {
  const characters = Array.from(text.trim());
  return characters.length > 100
    ? `${characters.slice(0, 99).join("")}…`
    : characters.join("");
}

export function ThreadView({ threadId, inPanel = false }: { threadId: string; inPanel?: boolean }) {
  const { user } = useAuth();
  // Kunci memuat id pengguna agar draf tidak terbawa ke akun lain.
  const draftKey = `${user?.id}:${threadId}`;
  const [initial] = useState(() => drafts.get(draftKey));
  const [thread, setThread] = useState<Thread | null>(null);
  const [body, setBody] = useState(initial?.body ?? "");
  const [files, setFiles] = useState<File[]>(initial?.files ?? []);
  const [replyTarget, setReplyTarget] = useState<ThreadComment | null>(initial?.replyTarget ?? null);
  const [editingComment, setEditingComment] = useState<ThreadComment | null>(initial?.editingComment ?? null);
  const [editingBody, setEditingBody] = useState(initial?.editingBody ?? "");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyCommentId, setBusyCommentId] = useState("");
  const [downloadingId, setDownloadingId] = useState("");
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [editError, setEditError] = useState("");
  const [attachmentError, setAttachmentError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ThreadComment | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [hideTarget, setHideTarget] = useState<ThreadComment | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (body || files.length > 0 || replyTarget || editingComment) {
      drafts.set(draftKey, { body, files, replyTarget, editingComment, editingBody });
    } else {
      drafts.delete(draftKey);
    }
  }, [draftKey, body, files, replyTarget, editingComment, editingBody]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiRequest<Thread>(`/threads/${threadId}`)
      .then((response) => {
        if (active) setThread(response);
      })
      .catch((requestError: unknown) => {
        if (active) setError(messageOf(requestError, "Gagal memuat diskusi."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey, threadId]);

  function reload(): void {
    setReloadKey((key) => key + 1);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const selected = Array.from(event.currentTarget.files ?? []);
    // Pilihan baru ditambahkan ke yang sudah ada; berkas yang sama tidak digandakan.
    const added = selected.filter(
      (file) => !files.some((current) =>
        current.name === file.name && current.size === file.size && current.lastModified === file.lastModified),
    );
    const combined = [...files, ...added];
    const validationError = validateFiles(combined);
    setAttachmentError(validationError ?? "");
    // Pilihan yang melanggar batas ditolak tanpa membuang lampiran sebelumnya.
    if (!validationError) setFiles(combined);
    event.currentTarget.value = "";
  }

  function clearReply(): void {
    setReplyTarget(null);
  }

  async function submitComment(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!body.trim()) return;

    const formData = new FormData();
    formData.set("body", body.trim());
    if (replyTarget) formData.set("replyToId", replyTarget.id);
    files.forEach((file) => formData.append("files", file));

    setSaving(true);
    setSubmitError("");
    try {
      await apiRequest(`/threads/${threadId}/comments`, {
        method: "POST",
        body: formData,
      });
      drafts.delete(draftKey);
      setBody("");
      setFiles([]);
      setReplyTarget(null);
      setAttachmentError("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setToast("Komentar berhasil dikirim.");
      reload();
    } catch (requestError) {
      setSubmitError(messageOf(requestError, "Gagal mengirim komentar."));
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!editingComment || !editingBody.trim()) return;

    setBusyCommentId(editingComment.id);
    setEditError("");
    try {
      await apiRequest(`/comments/${editingComment.id}`, {
        method: "PATCH",
        body: JSON.stringify({ body: editingBody.trim() }),
      });
      const draft = drafts.get(draftKey);
      if (draft) drafts.set(draftKey, { ...draft, editingComment: null, editingBody: "" });
      setToast("Komentar berhasil diedit.");
      setEditingComment(null);
      reload();
    } catch (requestError) {
      setEditError(messageOf(requestError, "Gagal mengedit komentar."));
    } finally {
      setBusyCommentId("");
    }
  }

  async function deleteComment(): Promise<void> {
    if (!deleteTarget) return;
    setBusyCommentId(deleteTarget.id);
    setActionError("");
    try {
      await apiRequest(`/comments/${deleteTarget.id}`, { method: "DELETE" });
      setToast("Komentar berhasil dihapus.");
      setDeleteTarget(null);
      reload();
    } catch (requestError) {
      setActionError(messageOf(requestError, "Gagal menghapus komentar."));
    } finally {
      setBusyCommentId("");
    }
  }

  async function downloadAttachment(attachment: ThreadAttachment): Promise<void> {
    setDownloadingId(attachment.id);
    setDownloadError("");
    try {
      const blob = await apiBlob(`/attachments/${encodeURIComponent(attachment.id)}`);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = attachment.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (requestError) {
      setDownloadError(messageOf(requestError, "Gagal mengunduh lampiran."));
    } finally {
      setDownloadingId("");
    }
  }

  function beginEdit(comment: ThreadComment): void {
    setEditingComment(comment);
    setEditingBody(comment.body);
    setEditError("");
  }

  function beginReply(comment: ThreadComment): void {
    setReplyTarget(comment);
    setSubmitError("");
    commentInputRef.current?.focus();
  }

  const isAdmin = user?.role === "ADMIN";

  // Spinner penuh hanya saat utas ini belum pernah dimuat.
  const Title = inPanel ? "h3" : "h1";

  if (loading && !thread) {
    return <Spinner label="Memuat diskusi..." />;
  }

  if (!thread) {
    return (
      <div className="grid justify-items-start gap-4">
        <ErrorBox message={error || "Diskusi tidak ditemukan."} />
        <Button onClick={reload}>Coba lagi</Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 [overflow-wrap:anywhere]">
      <RefreshIndicator active={loading} />
      {error && (
        <div className="grid justify-items-start gap-3">
          <ErrorBox message={error} />
          <Button variant="secondary" onClick={reload}>Coba lagi</Button>
        </div>
      )}
      {toast && <Toast message={toast} onDismiss={() => setToast("")} />}
      {downloadError && <ErrorBox message={downloadError} />}
      <header className="grid gap-2">
        <Title className={`m-0 font-bold text-slate-900 ${inPanel ? "text-lg" : "text-2xl"}`}>{thread.course.code} · {thread.course.name}</Title>
        <p className="m-0 text-sm text-slate-600">
          Dosen: {thread.lecturers.map((lecturer) => lecturer.name).join(", ") || "Dosen belum diketahui"}
        </p>
      </header>

      <Card className="grid gap-2">
        <h2 className="m-0 text-base font-semibold text-slate-900">Panduan diskusi</h2>
        <p className="m-0 text-sm text-slate-700">{thread.guideline}</p>
      </Card>

      <section aria-label="Komentar" className="grid gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Komentar</h2>
        {thread.comments.length === 0 ? (
          <EmptyState title="Belum ada komentar" description="Jadilah yang pertama memulai pembahasan." />
        ) : (
          thread.comments.map((comment) => {
            const inaccessible = Boolean(comment.deletedAt || comment.hiddenAt);
            const quoteTarget = comment.replyToId
              ? thread.comments.find((candidate) => candidate.id === comment.replyToId)
              : undefined;
            const ownComment = comment.author.id === user?.id && !inaccessible;

            return (
              <Card
                className={`grid gap-3 ${comment.rootId ? "ml-4 border-l-4 border-l-blue-200 sm:ml-8" : ""}`}
                key={comment.id}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-slate-900">{comment.author.name}</strong>
                    {comment.hiddenAt && <Badge tone="neutral">Disembunyikan oleh admin</Badge>}
                    {comment.deletedAt && <Badge tone="neutral">Komentar dihapus</Badge>}
                  </div>
                  <time className="text-xs text-slate-500" dateTime={comment.createdAt}>
                    {new Date(comment.createdAt).toLocaleString("id-ID")}
                  </time>
                </div>

                {quoteTarget && (
                  <blockquote className="grid gap-1 border-l-2 border-slate-300 pl-3 text-xs text-slate-600">
                    <span>Menanggapi {quoteTarget.author.name}</span>
                    <span>{quoteSnippet(quoteTarget.body)}</span>
                  </blockquote>
                )}

                {editingComment?.id === comment.id ? (
                  <form className="grid gap-3" onSubmit={(event) => void saveEdit(event)}>
                    <Textarea
                      label="Edit komentar"
                      id={`edit-${comment.id}`}
                      className="min-h-28"
                      maxLength={5000}
                      onChange={(event) => setEditingBody(event.target.value)}
                      required
                      value={editingBody}
                    />
                    {editError && <ErrorBox message={editError} />}
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={busyCommentId === comment.id || !editingBody.trim()} type="submit">
                        {busyCommentId === comment.id ? "Menyimpan..." : "Simpan perubahan"}
                      </Button>
                      <Button disabled={busyCommentId === comment.id} onClick={() => setEditingComment(null)} variant="secondary">
                        Batal
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p className="m-0 whitespace-pre-wrap text-sm text-slate-700">{comment.body}</p>
                    {comment.hiddenReason && (isAdmin || comment.author.id === user?.id) && (
                      <p className="text-xs text-slate-600">Alasan: {comment.hiddenReason}</p>
                    )}
                    {comment.editedAt && <span className="text-xs text-slate-500">diedit</span>}
                    {comment.attachments.some((attachment) => attachment.mimeType.startsWith("image/")) && (
                      <div className="grid justify-items-start gap-2">
                        {comment.attachments.filter((attachment) => attachment.mimeType.startsWith("image/")).map((attachment) => (
                          <AttachmentImage
                            key={attachment.id}
                            id={attachment.id}
                            name={attachment.originalName}
                            onDownload={() => void downloadAttachment(attachment)}
                          />
                        ))}
                      </div>
                    )}
                    {comment.attachments.some((attachment) => !attachment.mimeType.startsWith("image/")) && (
                      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                        {comment.attachments.filter((attachment) => !attachment.mimeType.startsWith("image/")).map((attachment) => (
                          <li className="min-w-0 max-w-full" key={attachment.id}>
                            <Button
                              disabled={downloadingId === attachment.id}
                              onClick={() => void downloadAttachment(attachment)}
                              variant="secondary"
                            >
                              {downloadingId === attachment.id ? "Mengunduh..." : `Unduh ${attachment.originalName}`}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {!inaccessible && (
                      <div className="flex flex-wrap gap-2">
                        <Button disabled={saving || busyCommentId !== ""} onClick={() => beginReply(comment)} variant="secondary">
                          Balas
                        </Button>
                        {isAdmin && (
                          <Button disabled={saving || busyCommentId !== ""} onClick={() => setHideTarget(comment)} variant="secondary">
                            Sembunyikan
                          </Button>
                        )}
                        {ownComment && (
                          <>
                            <Button disabled={saving || busyCommentId !== ""} onClick={() => beginEdit(comment)} variant="secondary">
                              Edit
                            </Button>
                            <Button
                              disabled={saving || busyCommentId !== ""}
                              onClick={() => {
                                setActionError("");
                                setDeleteTarget(comment);
                              }}
                              variant="danger"
                            >
                              Hapus
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </Card>
            );
          })
        )}
      </section>

      <Card className="grid gap-4">
        <h2 className="font-semibold text-slate-900">{replyTarget ? "Balas komentar" : "Tambahkan komentar"}</h2>
        {replyTarget && (
          <div className="flex items-start justify-between gap-3 rounded-md border-l-4 border-blue-400 bg-blue-50 p-3">
            <div className="grid gap-1 text-sm text-slate-700">
              <strong>Membalas {replyTarget.author.name}</strong>
              <span>{quoteSnippet(replyTarget.body)}</span>
            </div>
            <Button aria-label="Batalkan balasan" onClick={clearReply} variant="secondary">Batal</Button>
          </div>
        )}
        {submitError && <ErrorBox message={submitError} />}
        {attachmentError && <ErrorBox message={attachmentError} />}
        <form className="grid gap-4" onSubmit={(event) => void submitComment(event)}>
          <Textarea
            label="Komentar"
            id="comment-body"
            className="min-h-32"
            maxLength={5000}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Bagikan pengalaman terkait mata kuliah dan dosen..."
            ref={commentInputRef}
            required
            value={body}
          />
          <div className="grid gap-2">
            <label className="text-sm font-medium text-slate-700" htmlFor="comment-files">Lampiran (opsional)</label>
            <input
              accept={ACCEPTED_FILES}
              className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
              id="comment-files"
              multiple
              onChange={handleFileChange}
              ref={fileInputRef}
              type="file"
            />
            <p className="text-xs text-slate-500">{ATTACHMENT_HELP}</p>
            {files.length > 0 && (
              <ul className="grid gap-1 text-xs text-slate-600">
                {files.map((file, index) => (
                  <li className="flex items-center justify-between gap-2" key={`${file.name}-${file.lastModified}-${index}`}>
                    <span>{file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                    <Button
                      aria-label={`Hapus lampiran ${file.name}`}
                      onClick={() => {
                        setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
                        setAttachmentError("");
                      }}
                      variant="secondary"
                    >
                      Hapus
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-xs text-slate-500">{body.length}/5000 karakter</p>
          <Button className="w-fit" disabled={saving || !body.trim()} type="submit">
            {saving ? "Mengirim..." : replyTarget ? "Kirim balasan" : "Kirim komentar"}
          </Button>
        </form>
      </Card>

      <HideCommentModal
        commentId={hideTarget?.id ?? null}
        onClose={() => setHideTarget(null)}
        onHidden={() => {
          setReplyTarget((current) => (current?.id === hideTarget?.id ? null : current));
          setHideTarget(null);
          setToast("Komentar disembunyikan.");
          reload();
        }}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        title="Hapus komentar"
        confirmLabel="Hapus komentar"
        busyLabel="Menghapus..."
        busy={busyCommentId !== ""}
        error={actionError}
        onConfirm={() => void deleteComment()}
        onClose={() => setDeleteTarget(null)}
      >
        Komentar akan dihapus. Jika komentar memiliki balasan, penanda komentar dihapus akan tetap terlihat.
      </ConfirmModal>
    </div>
  );
}
