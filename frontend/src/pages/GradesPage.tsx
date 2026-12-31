import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiRequestError, apiRequest } from "../api/client";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Input,
  RefreshIndicator,
  Modal,
  Pagination,
  ConfirmModal,
  Select,
  Spinner,
  Table,
  Toast,
} from "../components/ui";
import type { Paginated } from "../lib/pagination";
import { listPeriods, periodKey, periodLabel, suggestPeriod, type TermType } from "../lib/period";

const gradeOptions = ["A", "AB", "B", "BC", "C", "D", "E"] as const;

type GradeValue = (typeof gradeOptions)[number];

interface Course {
  archived?: boolean;
  id: string;
  code: string;
  name: string;
  sks: number;
  semester: number;
}

interface Grade {
  id: string;
  courseId: string;
  grade: GradeValue;
  year: number;
  term: TermType;
  course: Course;
  periodIssue: "BEFORE_ENTRY" | "AFTER_ACTIVE" | null;
}

interface Summary {
  ips: number;
  ipk: number;
  earnedSks: number;
  currentSemester: number;
  sksLimit: number;
  activeTerm: { year: number; type: TermType } | null;
  entryPeriod: { year: number; type: TermType } | null;
  invalidPeriodCount: number;
}

interface GradeFormValues {
  courseId: string;
  grade: GradeValue | "";
  /** Hasil periodKey, mis. "2026:GASAL". */
  period: string;
}

interface GradeFieldErrors {
  courseId?: string;
  grade?: string;
  period?: string;
}

const emptyForm: GradeFormValues = {
  courseId: "",
  grade: "",
  period: "",
};

function requestErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.statusCode === 400) return "Data nilai tidak valid. Periksa kembali isian.";
    if (error.statusCode === 404) return "Nilai atau mata kuliah tidak ditemukan.";
    if (error.statusCode === 409) {
      return "Nilai untuk mata kuliah dan periode tersebut sudah tercatat.";
    }
  }
  return error instanceof Error ? error.message : "Permintaan gagal. Coba lagi.";
}

function gradeTone(grade: GradeValue): "success" | "warning" | "danger" {
  if (grade === "A" || grade === "AB" || grade === "B") return "success";
  if (grade === "BC" || grade === "C") return "warning";
  return "danger";
}

function gradeStatus(grade: GradeValue): string {
  if (grade === "A" || grade === "AB" || grade === "B") return "Lulus · dikuasai";
  if (grade === "BC" || grade === "C") return "Lulus · lemah";
  return "Gagal";
}

function gradeValueFrom(value: string): GradeValue | "" {
  return gradeOptions.find((grade) => grade === value) ?? "";
}

export function GradesPage() {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const latestLoad = useRef(0);
  const [courses, setCourses] = useState<Course[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<Grade | null>(null);
  const [formValues, setFormValues] = useState<GradeFormValues>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<GradeFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Grade | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  // Periode yang dipilih sendiri tidak boleh ditimpa isian otomatis.
  const [periodTouched, setPeriodTouched] = useState(false);
  const [periodSuggested, setPeriodSuggested] = useState(false);

  const activePeriod = summary?.activeTerm ?? { year: new Date().getFullYear(), type: "GENAP" as const };
  const periods = listPeriods(
    summary?.entryPeriod ?? { year: activePeriod.year - 7, type: "GASAL" },
    activePeriod,
  );
  const notStarted = periods.length === 0;

  const loadData = useCallback(async (): Promise<void> => {
    // Jawaban yang tertinggal (mis. pindah halaman cepat) tidak boleh menimpa yang baru.
    const load = ++latestLoad.current;
    setIsLoading(true);
    setLoadError(null);
    try {
      const [gradeRows, summaryData, studyMap] = await Promise.all([
        apiRequest<Paginated<Grade>>(`/grades?page=${page}&limit=20`),
        apiRequest<Summary>("/academic/summary"),
        apiRequest<{ data: Course[] }>("/academic/study-map"),
      ]);
      if (load !== latestLoad.current) return;
      // Halaman terakhir bisa kosong setelah nilai dihapus.
      const lastPage = Math.max(gradeRows.meta.totalPages, 1);
      if (page > lastPage) {
        setPage(lastPage);
        return;
      }
      setGrades(gradeRows.data);
      setTotalPages(gradeRows.meta.totalPages);
      setSummary(summaryData);
      setCourses(studyMap.data);
      setHasLoaded(true);
    } catch (error) {
      if (load === latestLoad.current) setLoadError(requestErrorMessage(error));
    } finally {
      if (load === latestLoad.current) setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function updateFormField<Key extends keyof GradeFormValues>(
    key: Key,
    value: GradeFormValues[Key],
  ): void {
    setFormValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  }

  function openCreateForm(): void {
    setEditingGrade(null);
    setFormValues({
      ...emptyForm,
      period: summary?.activeTerm ? periodKey(summary.activeTerm) : "",
    });
    setPeriodTouched(false);
    setPeriodSuggested(false);
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  function openEditForm(grade: Grade): void {
    setEditingGrade(grade);
    setFormValues({
      courseId: grade.courseId,
      grade: grade.grade,
      period: grade.periodIssue ? "" : periodKey({ year: grade.year, type: grade.term }),
    });
    setPeriodTouched(true);
    setPeriodSuggested(false);
    setFieldErrors({});
    setFormError(null);
    setFormOpen(true);
  }

  function selectCourse(courseId: string): void {
    updateFormField("courseId", courseId);
    if (periodTouched) return;
    const course = courses.find((item) => item.id === courseId);
    const suggestion = course && summary?.entryPeriod && summary.activeTerm
      ? suggestPeriod(course.semester, summary.entryPeriod, summary.activeTerm)
      : null;
    const period = suggestion ?? summary?.activeTerm;
    if (period) updateFormField("period", periodKey(period));
    setPeriodSuggested(Boolean(suggestion));
  }

  function validateForm(): boolean {
    const errors: GradeFieldErrors = {};
    if (!courses.some((course) => course.id === formValues.courseId)) {
      errors.courseId = "Pilih mata kuliah.";
    }
    if (!formValues.grade) {
      errors.grade = "Pilih nilai.";
    }
    if (!periods.some((period) => periodKey(period) === formValues.period)) {
      errors.period = "Pilih periode.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function saveGrade(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      const payload = {
        courseId: formValues.courseId,
        grade: formValues.grade,
        year: Number(formValues.period.split(":")[0]),
        term: formValues.period.split(":")[1],
      };
      if (editingGrade) {
        await apiRequest<Grade>(`/grades/${editingGrade.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest<Grade>("/grades", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setFormOpen(false);
      setSuccessMessage(editingGrade ? "Nilai berhasil diperbarui." : "Nilai berhasil ditambahkan.");
      await loadData();
    } catch (error) {
      setFormError(requestErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteGrade(): Promise<void> {
    if (!deleteTarget) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await apiRequest<{ id: string }>(`/grades/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      setSuccessMessage("Nilai berhasil dihapus.");
      await loadData();
    } catch (error) {
      setDeleteError(requestErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  }

  const gradeActions = (grade: Grade) => (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => openEditForm(grade)}>Ubah</Button>
      <Button
        variant="danger"
        onClick={() => {
          setDeleteError(null);
          setDeleteTarget(grade);
        }}
      >
        Hapus
      </Button>
    </div>
  );

  if (isLoading && !hasLoaded) {
    return <main className="page"><Spinner label="Memuat nilai akademik..." /></main>;
  }

  if (loadError && !hasLoaded) {
    return (
      <main className="page grid gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Nilai Akademik</h1>
        <ErrorBox message={loadError} />
        <Button className="w-fit" onClick={() => void loadData()}>Coba lagi</Button>
      </main>
    );
  }

  return (
    <main className="page grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Nilai Akademik</h1>
          {summary?.activeTerm && (
            <p className="mt-1 text-sm text-slate-600">
              Periode aktif: {periodLabel(summary.activeTerm.year, summary.activeTerm.type)}
            </p>
          )}
        </div>
        <Button disabled={notStarted} onClick={openCreateForm}>Tambah nilai</Button>
      </header>

      <RefreshIndicator active={isLoading} />
      {loadError && (
        <div className="grid justify-items-start gap-3">
          <ErrorBox message={loadError} />
          <Button variant="secondary" onClick={() => void loadData()}>Coba lagi</Button>
        </div>
      )}
      {successMessage && (
        <Toast message={successMessage} onDismiss={() => setSuccessMessage(null)} />
      )}

      {notStarted && summary?.entryPeriod && (
        <p className="text-sm text-slate-600">
          Nilai bisa diisi mulai {periodLabel(summary.entryPeriod.year, summary.entryPeriod.type)}.
        </p>
      )}
      {summary && summary.invalidPeriodCount > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {summary.invalidPeriodCount} nilai bertanda "Periksa periode": periodenya sebelum Anda masuk atau sesudah
          periode aktif. Ubah periodenya lewat tombol Ubah.
        </p>
      )}

      {summary && (
        <section aria-label="Ringkasan akademik" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          <Card className="grid gap-2">
            <span className="text-sm text-slate-600">IPS</span>
            <strong className="text-2xl text-slate-900">{summary.ips.toFixed(2)}</strong>
          </Card>
          <Card className="grid gap-2">
            <span className="text-sm text-slate-600">IPK</span>
            <strong className="text-2xl text-slate-900">{summary.ipk.toFixed(2)}</strong>
          </Card>
          <Card className="grid gap-2">
            <span className="text-sm text-slate-600">SKS lulus</span>
            <strong className="text-2xl text-slate-900">{summary.earnedSks}</strong>
          </Card>
          <Card className="grid gap-2">
            <span className="text-sm text-slate-600">Semester</span>
            <strong className="text-2xl text-slate-900">{summary.currentSemester || "Belum mulai"}</strong>
          </Card>
          <Card className="grid gap-2">
            <span className="text-sm text-slate-600">Batas SKS</span>
            <strong className="text-2xl text-slate-900">{summary.sksLimit}</strong>
          </Card>
        </section>
      )}

      {grades.length === 0 ? (
        <EmptyState
          title="Belum ada nilai"
          description="Tambahkan nilai semester untuk melihat IPS, IPK, dan status akademik."
        >
          <Button disabled={notStarted} onClick={openCreateForm}>Tambah nilai pertama</Button>
        </EmptyState>
      ) : (
        <>
          {/* Di bawah 640px satu kartu per nilai, agar nilai, SKS, dan aksi tidak perlu digulir ke samping. */}
          <ul aria-label="Daftar nilai" className="m-0 grid list-none gap-3 p-0 sm:hidden">
            {grades.map((grade) => (
              <li key={grade.id}>
                <Card className="grid gap-3">
                  <strong className="text-sm text-slate-900 [overflow-wrap:anywhere]">{grade.course.code} · {grade.course.name}</strong>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <Badge tone={gradeTone(grade.grade)}>{grade.grade} · {gradeStatus(grade.grade)}</Badge>
                    <span>{grade.course.sks} SKS · {periodLabel(grade.year, grade.term)}</span>
                    {grade.periodIssue && <Badge tone="warning">Periksa periode</Badge>}
                  </div>
                  {gradeActions(grade)}
                </Card>
              </li>
            ))}
          </ul>
          <div className="hidden sm:block">
            <Table>
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-3">Kode</th>
                  <th className="px-3 py-3">Mata kuliah</th>
                  <th className="px-3 py-3">Nilai</th>
                  <th className="px-3 py-3">Periode</th>
                  <th className="px-3 py-3">SKS</th>
                  <th className="px-3 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((grade) => (
                  <tr key={grade.id} className="border-t border-slate-200">
                    <td className="px-3 py-3 font-medium text-slate-900">{grade.course.code}</td>
                    <td className="px-3 py-3">{grade.course.name}</td>
                    <td className="px-3 py-3">
                      <Badge tone={gradeTone(grade.grade)}>
                        {grade.grade} · {gradeStatus(grade.grade)}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <div className="grid justify-items-start gap-1">
                        <span>{periodLabel(grade.year, grade.term)}</span>
                        {grade.periodIssue && <Badge tone="warning">Periksa periode</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-3">{grade.course.sks}</td>
                    <td className="px-3 py-3">
                      {gradeActions(grade)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        open={formOpen}
        title={editingGrade ? "Ubah nilai" : "Tambah nilai"}
        onClose={() => {
          if (!isSaving) setFormOpen(false);
        }}
      >
        {formError && <div className="mb-4"><ErrorBox message={formError} /></div>}
        <form className="grid gap-4" onSubmit={(event) => void saveGrade(event)} noValidate>
          <Select
            label="Mata kuliah"
            name="courseId"
            required
            value={formValues.courseId}
            error={fieldErrors.courseId}
            onChange={(event) => selectCourse(event.target.value)}
          >
            <option value="">Pilih mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} — {course.name} ({course.sks} SKS)
              {course.archived ? " (tidak aktif)" : ""}</option>
            ))}
          </Select>
          <Select
            label="Nilai"
            name="grade"
            required
            value={formValues.grade}
            error={fieldErrors.grade}
            onChange={(event) => updateFormField("grade", gradeValueFrom(event.target.value))}
          >
            <option value="">Pilih nilai</option>
            {gradeOptions.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
          </Select>
          <div className="grid gap-2">
            <Select
              label="Periode"
              name="period"
              required
              value={formValues.period}
              error={fieldErrors.period}
              onChange={(event) => {
                setPeriodTouched(true);
                setPeriodSuggested(false);
                updateFormField("period", event.target.value);
              }}
            >
              <option value="">Pilih periode</option>
              {periods.map((period) => (
                <option key={periodKey(period)} value={periodKey(period)}>
                  {periodLabel(period.year, period.type)}
                </option>
              ))}
            </Select>
            {periodSuggested && (
              <p className="m-0 text-sm text-slate-600">
                Perkiraan dari semester mata kuliah. Ganti bila Anda mengambilnya di periode lain.
              </p>
            )}
            {editingGrade?.periodIssue && (
              <p className="m-0 text-sm text-amber-800">
                Tersimpan: {periodLabel(editingGrade.year, editingGrade.term)}. Pilih periode yang benar.
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              disabled={isSaving}
              onClick={() => setFormOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Hapus nilai?"
        confirmLabel="Hapus nilai"
        busyLabel="Menghapus..."
        busy={isDeleting}
        error={deleteError ?? undefined}
        onConfirm={() => void deleteGrade()}
        onClose={() => setDeleteTarget(null)}
      >
        Hapus nilai {deleteTarget?.course.code} — {deleteTarget?.course.name} untuk periode{" "}
        {deleteTarget ? periodLabel(deleteTarget.year, deleteTarget.term) : ""}? Tindakan ini tidak dapat dibatalkan.
      </ConfirmModal>
    </main>
  );
}
