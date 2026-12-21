import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";

interface StudyCourse {
  id: string;
  code: string;
  name: string;
  sks: number;
  semester: number;
  type: "CORE" | "ELECTIVE";
  prerequisites: string[];
  unlocks: string[];
  offeredThisTerm: boolean;
  status: "PASSED" | "WEAK" | "FAILED" | "NOT_TAKEN" | "ELIGIBLE" | "LOCKED";
  grade: string | null;
  reasons: { code: string; message: string }[];
  warning: string | null;
}

const STATUS_TEXT: Record<StudyCourse["status"], string> = {
  PASSED: "Lulus",
  WEAK: "Lemah",
  FAILED: "Tidak Lulus",
  NOT_TAKEN: "Belum Diambil",
  ELIGIBLE: "Bisa Diambil",
  LOCKED: "Terkunci",
};

export function StudyMapPage() {
  const [courses, setCourses] = useState<StudyCourse[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<{ data: StudyCourse[] }>("/academic/study-map")
      .then((response) => setCourses(response.data))
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : "Gagal memuat peta studi.");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <main className="page"><p>Memuat peta studi...</p></main>;
  if (error) return <main className="page"><p className="error">{error}</p></main>;

  const selected = courses.find((course) => course.id === selectedId);

  return (
    <main className="page">
      <h1>Peta Studi</h1>
      {courses.length === 0 ? (
        <p>Belum ada mata kuliah.</p>
      ) : (
        <div className="study-layout">
          <section className="course-list">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => (
              <div key={semester}>
                <h2>Semester {semester}</h2>
                {courses.filter((course) => course.semester === semester).map((course) => (
                  <button
                    className={`course-card status-${course.status.toLowerCase()} ${selectedId === course.id ? "selected" : ""}`}
                    key={course.id}
                    onClick={() => setSelectedId(course.id)}
                    type="button"
                  >
                    <strong>{course.code} · {course.name}</strong>
                    <span>{course.sks} SKS · {STATUS_TEXT[course.status]}{course.offeredThisTerm ? " · Ditawarkan" : ""}</span>
                  </button>
                ))}
              </div>
            ))}
          </section>
          {selected && (
            <aside className="course-detail">
              <h2>{selected.code} · {selected.name}</h2>
              <p>{selected.sks} SKS · {selected.type === "CORE" ? "Wajib" : "Pilihan"} · {STATUS_TEXT[selected.status]}</p>
              {selected.prerequisites.length > 0 && <p><strong>Prasyarat:</strong> {selected.prerequisites.join(", ")}</p>}
              {selected.unlocks.length > 0 && <p><strong>Membuka:</strong> {selected.unlocks.join(", ")}</p>}
              {selected.reasons.map((reason) => <p className="locked-reason" key={reason.code}>{reason.message}</p>)}
              {selected.warning && <p className="warning">{selected.warning}</p>}
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
