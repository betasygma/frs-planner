import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, ErrorBox, Modal, Spinner } from "../components/ui";
import { apiRequest } from "../api/client";
import { useMediaQuery } from "../lib/useMediaQuery";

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
  eligible: boolean;
  archived?: boolean;
  warning: string | null;
}

const STATUS_TEXT: Record<StudyCourse["status"], string> = {
  PASSED: "Dikuasai",
  WEAK: "Lulus · lemah",
  FAILED: "Gagal",
  NOT_TAKEN: "Belum diambil",
  ELIGIBLE: "Bisa diambil",
  LOCKED: "Terkunci",
};

const STATUS_TONE: Record<StudyCourse["status"], "neutral" | "success" | "warning" | "danger"> = {
  PASSED: "success",
  WEAK: "warning",
  FAILED: "danger",
  NOT_TAKEN: "neutral",
  ELIGIBLE: "success",
  LOCKED: "neutral",
};

export function StudyMapPage() {
  const [courses, setCourses] = useState<StudyCourse[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const wide = useMediaQuery("(min-width: 1024px)");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    apiRequest<{ data: StudyCourse[] }>("/academic/study-map")
      .then((response) => {
        if (active) setCourses(response.data.filter((course) => !course.archived));
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : "Gagal memuat peta studi.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (loading) {
    return <main className="page"><Spinner label="Memuat peta studi..." /></main>;
  }

  if (error) {
    return (
      <main className="page grid gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Peta Studi</h1>
        <ErrorBox message={error} />
        <Button className="w-fit" onClick={() => setReloadKey((key) => key + 1)}>Coba lagi</Button>
      </main>
    );
  }

  const selected = courses.find((course) => course.id === selectedId);
  const names = new Map(courses.map((course) => [course.code, course.name]));
  const courseLabel = (code: string) => (names.has(code) ? `${code} · ${names.get(code)}` : code);

  const detail = selected && (
    <div className="grid gap-4">
                <div className="grid gap-2">
                  {wide && <h2 className="text-lg font-bold text-slate-900">{selected.code} · {selected.name}</h2>}
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATUS_TONE[selected.status]}>{STATUS_TEXT[selected.status]}</Badge>
                    <span className="text-sm text-slate-600">
                      Semester {selected.semester} · {selected.sks} SKS · {selected.type === "CORE" ? "Wajib" : "Pilihan"}
                    </span>
                  </div>
                  {selected.grade && <p className="text-sm text-slate-600">Nilai terakhir: {selected.grade}</p>}
                </div>

                {(selected.status === "WEAK" || selected.status === "FAILED") && selected.eligible && (
                  <p className="text-sm text-slate-600">Bisa diambil ulang.</p>
                )}

                {selected.status !== "PASSED" && selected.reasons.length > 0 && (
                  <section className="grid gap-2" aria-label="Alasan belum bisa diambil">
                    <h3 className="font-semibold text-slate-800">Alasan belum bisa diambil</h3>
                    {selected.reasons.map((reason) => (
                      <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" key={`${reason.code}:${reason.message}`}>
                        {reason.message}
                      </p>
                    ))}
                  </section>
                )}

                <section className="grid gap-2">
                  <h3 className="font-semibold text-slate-800">Prasyarat</h3>
                  {selected.prerequisites.length > 0 ? (
                    <ul className="m-0 grid gap-1 pl-5 text-sm text-slate-700">
                      {selected.prerequisites.map((code) => <li key={code}>{courseLabel(code)}</li>)}
                    </ul>
                  ) : <p className="text-sm text-slate-600">Tidak ada prasyarat.</p>}
                </section>

                <section className="grid gap-2">
                  <h3 className="font-semibold text-slate-800">Membuka mata kuliah</h3>
                  {selected.unlocks.length > 0 ? (
                    <ul className="m-0 grid gap-1 pl-5 text-sm text-slate-700">
                      {selected.unlocks.map((code) => <li key={code}>{courseLabel(code)}</li>)}
                    </ul>
                  ) : <p className="text-sm text-slate-600">Tidak membuka mata kuliah lain.</p>}
                </section>

                {selected.warning && (
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{selected.warning}</p>
                )}
    </div>
  );

  return (
    <main className="page grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Peta Studi</h1>
        <p className="text-sm text-slate-600">Pilih mata kuliah untuk melihat prasyarat, mata kuliah yang dibuka, dan status akademiknya.</p>
      </header>

      {courses.length === 0 ? (
        <EmptyState title="Belum ada mata kuliah" description="Data mata kuliah belum tersedia untuk peta studi." />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <section aria-label="Mata kuliah per semester" className="grid gap-6">
            {Array.from({ length: 8 }, (_, index) => index + 1)
              .map((semester) => ({
                semester,
                courses: courses.filter((course) => course.semester === semester),
              }))
              .filter((group) => group.courses.length > 0)
              .map(({ semester, courses: semesterCourses }) => (
                <section key={semester} className="grid gap-3">
                  <h2 className="text-lg font-semibold text-slate-800">Semester {semester}</h2>
                  <div className="grid gap-2">
                    {semesterCourses.map((course) => {
                      const isSelected = selected?.id === course.id;
                      const isPrerequisite = selected?.prerequisites.includes(course.code) ?? false;
                      const isUnlocked = selected?.unlocks.includes(course.code) ?? false;
                      const relationClass = isSelected
                        ? "border-blue-500 bg-blue-50 ring-2 ring-blue-200"
                        : isPrerequisite
                          ? "border-amber-400 bg-amber-50"
                          : isUnlocked
                            ? "border-green-400 bg-green-50"
                            : "border-slate-200 bg-white";

                      return (
                        <button
                          aria-pressed={isSelected}
                          className={`grid gap-2 rounded-lg border p-4 text-left shadow-sm transition-colors hover:border-blue-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${relationClass}`}
                          key={course.id}
                          onClick={() => setSelectedId(course.id)}
                          type="button"
                        >
                          <span className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-sm text-slate-900">{course.code} · {course.name}</strong>
                            <Badge tone={STATUS_TONE[course.status]}>{STATUS_TEXT[course.status]}</Badge>
                          </span>
                          <span className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            <span>{course.sks} SKS · {course.type === "CORE" ? "Wajib" : "Pilihan"}</span>
                            {course.grade && <span>Nilai terakhir: {course.grade}</span>}
                            {(course.status === "FAILED" || course.status === "WEAK") && (
                              <Badge tone="neutral">{course.eligible ? "Bisa diulang" : "Prasyarat belum terpenuhi"}</Badge>
                            )}
                            {course.prerequisites.length > 0 && <span>Prasyarat: {course.prerequisites.join(", ")}</span>}
                            {course.offeredThisTerm && <Badge tone="neutral">Ditawarkan semester ini</Badge>}
                            {isPrerequisite && <Badge tone="warning">Prasyarat pilihan</Badge>}
                            {isUnlocked && <Badge tone="success">Dibuka oleh pilihan</Badge>}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
          </section>

          {wide && (
            <aside aria-live="polite" className="sticky top-4">
              {detail ? (
                <Card>{detail}</Card>
              ) : (
                <EmptyState title="Pilih mata kuliah" description="Detail prasyarat dan mata kuliah yang dibuka akan tampil di sini." />
              )}
            </aside>
          )}
        </div>
      )}

      {!wide && (
        <Modal open={Boolean(selected)} title={selected ? courseLabel(selected.code) : ""} onClose={() => setSelectedId("")}>
          {detail}
        </Modal>
      )}
    </main>
  );
}
