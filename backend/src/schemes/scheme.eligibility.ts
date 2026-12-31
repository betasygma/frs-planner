import type { StudyCourse } from "../academic/academic.service";

/** Bisa diambil dengan izin dosen wali: satu-satunya penghalang adalah prasyarat. */
export function onlyPrerequisitesMissing(course: StudyCourse): boolean {
  return (
    !course.archived &&
    course.status !== "PASSED" &&
    course.reasons.length > 0 &&
    course.reasons.every((reason) => reason.code === "PREREQUISITE")
  );
}

/** Prasyarat yang belum lulus harus ada di skema yang sama dan layak diambil sendiri. */
export function prerequisitesNotCovered(
  course: StudyCourse,
  studyMap: Map<string, StudyCourse>,
  schemeCourseIds: Set<string>,
): string[] {
  return course.reasons
    .map((reason) => reason.courseId ?? "")
    .filter((id) => !schemeCourseIds.has(id) || !studyMap.get(id)?.eligible)
    .map((id) => studyMap.get(id)?.name ?? "Mata kuliah prasyarat");
}

/** Alasan sebuah kelas tersimpan tidak lagi layak; null bila masih layak. */
export function itemIssue(
  courseId: string,
  advisorApproved: boolean,
  studyMap: Map<string, StudyCourse>,
  schemeCourseIds: Set<string>,
): string | null {
  const course = studyMap.get(courseId);
  if (!course) return "Mata kuliah tidak tersedia lagi.";
  if (course.eligible) return null;
  if (advisorApproved && onlyPrerequisitesMissing(course)) {
    const missing = prerequisitesNotCovered(course, studyMap, schemeCourseIds);
    return missing.length > 0 ? `${course.name}: prasyarat ${missing.join(", ")} harus ada di skema ini.` : null;
  }
  if (course.status === "PASSED") return `${course.name} sudah dikuasai.`;
  if (course.archived) return `${course.name} tidak aktif lagi.`;
  return `${course.name}: ${course.reasons.map((reason) => reason.message).join(" ")}`;
}
