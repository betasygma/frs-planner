import { useState } from "react";
import { apiRequest } from "../../api/client";
import { Button, Card, ErrorBox, Input, Table } from "../../components/ui";
import { translateMessage } from "../../lib/translateError";
import { messageOf } from "./shared";

interface ImportResult {
  dryRun: boolean;
  created: number;
  updated: number;
  unchanged: number;
  issues: { line: number; message: string }[];
}

export function ImportTab() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(dryRun: boolean): Promise<void> {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    setBusy(true);
    setError("");
    try {
      setResult(
        await apiRequest<ImportResult>(`/admin/offerings/import?dryRun=${dryRun}`, { method: "POST", body }),
      );
    } catch (requestError) {
      setResult(null);
      setError(messageOf(requestError, "Gagal mengimpor CSV."));
    } finally {
      setBusy(false);
    }
  }

  const canCommit = result?.dryRun === true && result.created + result.updated > 0;

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4">
        <p className="m-0 text-sm text-slate-600">
          Impor selalu masuk ke periode aktif. Periksa pratinjau sebelum menyimpan.
        </p>
        <Input
          label="File CSV (maks. 5 MB)"
          type="file"
          accept=".csv"
          disabled={busy}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setResult(null);
            setError("");
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!file || busy} onClick={() => void run(true)}>
            Pratinjau
          </Button>
          <Button disabled={!canCommit || busy} onClick={() => void run(false)}>
            Simpan impor
          </Button>
        </div>
        {busy && <p role="status" className="m-0 text-sm text-slate-600">Memproses...</p>}
      </Card>

      {error && <ErrorBox message={error} />}

      {result && (
        <Card className="grid gap-3">
          <h2 className="m-0 text-lg font-semibold">
            {result.dryRun ? "Pratinjau (belum disimpan)" : "Impor selesai"}
          </h2>
          <p role="status" className="m-0 text-sm">
            Baru: {result.created} · Diperbarui: {result.updated} · Tidak berubah: {result.unchanged} ·
            Bermasalah: {result.issues.length}
          </p>
          {result.issues.length > 0 && (
            <>
              <p className="m-0 text-sm text-amber-800">Baris bermasalah dilewati.</p>
              <Table>
                <thead>
                  <tr><th>Baris</th><th>Masalah</th></tr>
                </thead>
                <tbody>
                  {result.issues.map((issue) => (
                    <tr key={`${issue.line}-${issue.message}`}>
                      <td>{issue.line}</td>
                      <td>{translateMessage(issue.message) ?? issue.message}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
