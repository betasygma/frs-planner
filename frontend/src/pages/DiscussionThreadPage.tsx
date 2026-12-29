import { Link, useParams } from "react-router-dom";
import { ThreadView } from "../components/ThreadView";

export function DiscussionThreadPage() {
  const { threadId = "" } = useParams();

  return (
    <main className="page grid gap-6">
      <Link className="w-fit text-sm font-semibold text-blue-700 underline" to="/discussions">← Kembali ke diskusi</Link>
      {/* key: utas lain memulai state dan drafnya sendiri. */}
      <ThreadView key={threadId} threadId={threadId} />
    </main>
  );
}
