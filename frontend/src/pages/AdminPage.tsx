import { useState } from "react";
import { apiRequest } from "../api/client";

export function AdminPage() {
  const [termId, setTermId] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  async function publish(): Promise<void> {
    if (!termId.trim() || !message.trim()) {
      setError("Term dan pesan wajib diisi.");
      return;
    }
    try {
      setError("");
      const response = await apiRequest<{ recipientCount: number; changeCount: number }>("/admin/publications", {
        method: "POST",
        body: JSON.stringify({ termId: termId.trim(), message: message.trim() }),
      });
      setResult(`${response.changeCount} perubahan dipublikasikan kepada ${response.recipientCount} penerima.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Gagal memublikasikan.");
    }
  }

  return (
    <main className="page">
      <h1>Publikasi Jadwal</h1>
      {error && <p className="error">{error}</p>}
      {result && <p>{result}</p>}
      <div className="scheme-create">
        <input value={termId} onChange={(event) => setTermId(event.target.value)} placeholder="Term ID" />
        <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Pesan perubahan" />
        <button type="button" onClick={() => void publish()}>Publikasikan</button>
      </div>
    </main>
  );
}
