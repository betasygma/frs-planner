import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";

interface Course {
  id: string;
  code: string;
  name: string;
  sks: number;
}

interface Grade {
  id: string;
  courseId: string;
  grade: "A" | "AB" | "B" | "BC" | "C" | "D" | "E";
  year: number;
  term: "GASAL" | "GENAP";
  course: Course;
}

interface Summary {
  ips: number;
  ipk: number;
  earnedSks: number;
  currentSemester: number;
  sksLimit: number;
  activeTerm: { year: number; type: "GASAL" | "GENAP" } | null;
}

export function GradesPage() {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiRequest<Grade[]>("/grades"),
      apiRequest<Summary>("/academic/summary"),
    ])
      .then(([gradeRows, summaryData]) => {
        setGrades(gradeRows);
        setSummary(summaryData);
      })
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : "Gagal memuat nilai.");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <main className="page"><p>Memuat nilai...</p></main>;
  if (error) return <main className="page"><p className="error">{error}</p></main>;

  return (
    <main className="page">
      <h1>Nilai Akademik</h1>
      {summary && (
        <section className="summary-grid">
          <article><span>IPS</span><strong>{summary.ips.toFixed(2)}</strong></article>
          <article><span>IPK</span><strong>{summary.ipk.toFixed(2)}</strong></article>
          <article><span>SKS Lulus</span><strong>{summary.earnedSks}</strong></article>
          <article><span>Semester</span><strong>{summary.currentSemester}</strong></article>
          <article><span>Batas SKS</span><strong>{summary.sksLimit}</strong></article>
        </section>
      )}

      {grades.length === 0 ? (
        <p>Belum ada nilai.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Kode</th><th>Matakuliah</th><th>Nilai</th><th>Term</th><th>SKS</th></tr>
          </thead>
          <tbody>
            {grades.map((grade) => (
              <tr key={grade.id}>
                <td>{grade.course.code}</td>
                <td>{grade.course.name}</td>
                <td>{grade.grade}</td>
                <td>{grade.year} {grade.term}</td>
                <td>{grade.course.sks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
