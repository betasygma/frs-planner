import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { Button, Card, EmptyState, ErrorBox, Spinner } from "../components/ui";

interface ThreadComment {
  id: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  rootId: string | null;
  author: { id: string; name: string };
  attachments: { id: string; originalName: string }[];
}

interface Thread {
  id: string;
  course: { id: string; code: string; name: string };
  lecturers: { id: string; code: string; name: string }[];
  guideline: string;
  comments: ThreadComment[];
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function DiscussionThreadPage() {
  const { threadId } = useParams();
  const [thread, setThread] = useState<Thread | null>(null);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!threadId) {
      setError("Diskusi tidak ditemukan.");
      setLoading(false);
      return;
    }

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

  async function submitComment(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!threadId || !body.trim()) return;

    setSaving(true);
    setSubmitError("");
    try {
      await apiRequest(`/threads/${threadId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: body.trim() }),
      });
      setBody("");
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setSubmitError(messageOf(requestError, "Gagal mengirim komentar."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main className="page"><Spinner label="Memuat diskusi..." /></main>;
  }

  if (error || !thread) {
    return (
      <main className="page grid gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Diskusi</h1>
        <ErrorBox message={error || "Diskusi tidak ditemukan."} />
        <div className="flex flex-wrap gap-3">
          <Button className="w-fit" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
          <Link className="self-center text-sm font-semibold text-blue-700 underline" to="/discussions">Kembali ke daftar diskusi</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page grid gap-6">
      <Link className="w-fit text-sm font-semibold text-blue-700 underline" to="/discussions">← Kembali ke diskusi</Link>
      <header className="grid gap-2">
        <h1 className="text-2xl font-bold text-slate-900">{thread.course.code} · {thread.course.name}</h1>
        <p className="text-sm text-slate-600">
          Dosen: {thread.lecturers.map((lecturer) => lecturer.name).join(", ") || "Dosen belum diketahui"}
        </p>
      </header>

      <Card className="grid gap-2">
        <h2 className="font-semibold text-slate-900">Panduan diskusi</h2>
        <p className="text-sm text-slate-700">{thread.guideline}</p>
      </Card>

      <section aria-label="Komentar" className="grid gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Komentar</h2>
        {thread.comments.length === 0 ? (
          <EmptyState title="Belum ada komentar" description="Jadilah yang pertama memulai pembahasan." />
        ) : (
          thread.comments.map((comment) => (
            <Card className={`grid gap-2 ${comment.rootId ? "ml-4 border-l-4 border-l-blue-200 sm:ml-8" : ""}`} key={comment.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <strong className="text-sm text-slate-900">{comment.author.name}</strong>
                <time className="text-xs text-slate-500" dateTime={comment.createdAt}>
                  {new Date(comment.createdAt).toLocaleString("id-ID")}
                </time>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{comment.body}</p>
              {comment.editedAt && <span className="text-xs text-slate-500">diedit</span>}
              {comment.attachments.length > 0 && (
                <p className="text-xs text-slate-600">
                  Lampiran: {comment.attachments.map((attachment) => attachment.originalName).join(", ")}
                </p>
              )}
            </Card>
          ))
        )}
      </section>

      <Card className="grid gap-4">
        <h2 className="font-semibold text-slate-900">Tambahkan komentar</h2>
        {submitError && <ErrorBox message={submitError} />}
        <form className="grid gap-4" onSubmit={(event) => void submitComment(event)}>
          <label className="grid gap-2 text-sm font-medium text-slate-700" htmlFor="comment-body">
            Komentar
            <textarea
              className="min-h-32 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              id="comment-body"
              maxLength={5000}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Bagikan pengalaman terkait mata kuliah dan dosen..."
              required
              value={body}
            />
          </label>
          <p className="text-xs text-slate-500">{body.length}/5000 karakter</p>
          <Button className="w-fit" disabled={saving || !body.trim()} type="submit">
            {saving ? "Mengirim..." : "Kirim komentar"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
