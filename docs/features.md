# Features and Business Rules
Priority: P0 must have, P1 should have, P2 cut if late.
Common: list endpoints accept `page` (default 1), `limit` (default 20, max 100) and return `{ data, meta: { page, limit, total, totalPages } }`. All input is validated by DTOs. UI text is Indonesian.

## F1. Authentication (P0)
- Email must match `^(5025|5053|5054)\d{2}[12]\d{3}@student\.its\.ac\.id$`.
  - Digits 1–4 program prefix, 5–6 entry year, 7 entry term (1 Gasal, 2 Genap), 8–10 sequence. NRP = the 10 digits.
  - Example: `5025241144` = entry 2024 Gasal.
- Fields: full name, email, password (min 8, letters and numbers), religion (decides which religion course applies).
- Password hashed with bcrypt. Email verification link valid 24 hours, single use. Unverified users cannot log in (403).
- Access token 15 minutes, kept in memory. Refresh token 7 days, httpOnly SameSite cookie, stored hashed, rotated on use, revoked on logout.
- Login is rate limited.
- Done when: register → verify via Mailpit → login → refresh → logout works; wrong role gets 403; no token gets 401.

## F2. Grades and academic status (P0)
- Grades and points: A 4.0, AB 3.5, B 3.0, BC 2.5, C 2.0, D 1.0, E 0.
- Passed: C or higher. Mastered: B or higher. Weak: C or BC (passed). Failed: D or E.
- A student adds, edits, deletes attempts: course, grade, academic year, term. One attempt per course per term.
- A grade period must be between the student's entry period and the active period (422). A stored grade outside that range is flagged "Periksa periode" and never changed automatically; it still counts in IPK.
- Periods are shown as "Gasal 2026/2027" and "Genap 2026/2027"; the stored year is the academic year.
- When adding a grade, the period is suggested from the course's `semester` (odd = Gasal) and stays editable; a manual choice is not overwritten.
- The latest attempt decides a course's status and counts in IPK.
- IPS = sum(SKS × points) / sum(SKS) for one term. IPK = the same over the latest attempt of every course. Show 2 decimals; compare limits on the unrounded value.
- Earned SKS = sum of SKS of passed courses.
- Current semester = (activeYear − entryYear) × 2 + (activeTerm − entryTerm) + 1, never below 0. Semester 0 is shown as "Belum mulai".
- Weak courses may be retaken but never must be.

## F3. Eligibility and study map (P0)
- SKS limit: semester 1 and 2 are always 20. From semester 3, use the latest IPS before the active term: < 2.50 → 18; 2.50 to < 3.00 → 20; 3.00 to < 3.50 → 22; ≥ 3.50 → 24; none → 20.
- A course is eligible when all hold:
  1. Not already passed with B or higher.
  2. Every prerequisite was passed (C or higher) in any period up to and including the active one. D and E do not pass. This overrides `min_grade=D` in the old data.
  3. Gates:

| Course | Rule |
| --- | --- |
| Kerja Praktik | semester ≥ 6 and earned SKS ≥ 90 |
| Magang | semester ≥ 6 and earned SKS ≥ 90 |
| Proyek Puncak (Capstone) | semester 6 or 7 |
| Proposal Tugas Akhir | semester ≥ 6 and departmental SKS ≥ 100 |
| Tugas Akhir | Proposal Tugas Akhir passed in an earlier term |
| Religion courses | only the one matching the student's religion |

- Departmental SKS counts courses flagged `isDepartmental` (excludes general courses such as Kalkulus and PTEIC).
- Higher-semester courses are allowed when the rules above pass.
- Warn (do not block): Proposal TA in semester 6 means Tugas Akhir must be taken in semester 7. Tugas Akhir takes at least 3 months and at most 1 year from the proposal defense.
- Each locked course returns machine-readable reasons, shown in the UI.
- "Offered this term" = the course has at least one class in the active term.
- Study map page: courses grouped by semester 1–8, each with code, name, SKS, core/elective, prerequisites and status. Selecting a course highlights its prerequisites and the courses it unlocks. Source: `data/courses.csv` and `data/prerequisites.csv`.

## F4. Schedule browsing (P0)
- Filters: term, day, program, course, lecturer, language, curriculum semester, core/elective, only eligible. Search by course name, alias, lecturer name or code. Sort by day and time.
- Each class block shows course, class, lecturers, room, time, and a "Diskusi" link.

## F5. Schedule schemes (P0)
- A student owns many schemes per term. Operations: create, rename, duplicate, delete, add class, remove class.
- Each schedule entry (day and time) is a separate class option, even when two entries share course and class code.
- Clash: same day and `startA < endB && startB < endA`, checked for every meeting pair. Reject with 409 and name the clashing class.
- Also reject: two classes of the same course (409), ineligible course (422), total SKS over the limit (422).
- Schemes of the active period are revalidated when read: a saved class that is no longer eligible, or a total above the SKS limit, marks the scheme `OUTDATED` with the reason.
- Schemes of inactive periods are read only: no create, rename, duplicate, add or remove. The owner may still delete them. They are not revalidated.
- A course whose only blocker is unmet prerequisites may be added if the student ticks "izin dosen wali" and every such prerequisite is in the same scheme and eligible on its own. Removing a prerequisite flags the dependent class. The permission is self-declared.
- A scheme is private to its owner (others get 403).
- When a class changes or is deleted, keep the item and mark the scheme `CONFLICT` or `OUTDATED` with the reason. Never remove automatically.

## F6. Discussions (P0)
- One thread per course + lecturer set (sorted codes). Parallel classes with the same pair share it. No thread for unknown lecturers.
- The thread is created when the first student chooses to create it (unique constraint; a duplicate request returns the existing one).
- Topic: assignments, teaching method, assessment. Show this guideline and forbid personal attacks.
- Names are shown. One level of replies. Replying to a reply stays under the same root and shows a quoted snippet (max 100 characters) of the target.
- Authors edit (mark "diedit") or delete their own comments. Deleted comments with replies show a placeholder.
- Admin hides with a reason; others see "disembunyikan oleh admin". The author cannot edit a hidden comment.
- Search threads by course or lecturer. Render comments as plain text (no HTML).
- Page `/discussions` lists all created threads with search (course, lecturer), pagination and latest activity. `/discussions/:id` and the side panel share one component.
- A team-taught class has one combined thread. Lecturer order does not matter.

## F7. Attachments (P1)
- Comments only. Max 3 files each. JPG, PNG, GIF, WEBP max 2 MB; other types max 5 MB.
- Documents: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, ODT, ODS, ODP, MD, TXT, CSV. No audio, video, SVG, ZIP, or macro-enabled Office formats.
- Images show inline and can be enlarged. Other types are download only.
- Check size (413) and real file signature, not only the extension (400).
- Store under `uploads/` with random names; keep the original name in the database. Only logged-in users can download. Delete files when the comment is deleted.

## F8. Admin data (P0 CRUD, P2 import)
- CRUD: terms, courses, prerequisites, course aliases, lecturers, classes with meetings.
- A course alias is unique per program (`DM` in RKA and IF may differ in SKS). Lookup order: (alias, program), (alias, ALL), (alias, IF).
- Classes use soft delete.
- Import CSV (`data/schedule-gasal-2026.csv`): `day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room`; lecturer codes separated by `;`. Only program IF is accepted.
  - One row is one class. Match key: course, class name, day, start time. Change a class's time through CRUD, not import.
- Admins can add lecturers and update their codes and names.
- Default time slots: 07:00–09:30, 09:40–12:10, 12:30–15:00, 15:30–18:00. Admins may enter other times.

## F9. Publish and email (P1)
- Admin changes to classes are collected as unpublished. "Publish" requires a message.
- Recipients: students whose schemes contain a changed or deleted class, plus subscribers of the term (students toggle this).
- One email per student: message, list of changes, link to the schedule. A send failure is logged and does not undo the publication.
- Local development uses Mailpit.

## Testing (P0)
Jest, Supertest, `@nestjs/testing`, separate test database cleaned in `beforeEach`. Coverage at least 90% for statements, functions, and lines (`pnpm test:cov`).
Must cover: register/verify/login/refresh; 401 and 403; CRUD success, 400 and 404; SKS limit boundaries (2.49, 2.50, 3.00, 3.50); prerequisite and gate rules; clash (overlap and touching times); upload type and size; owner vs non-owner; search, filter, pagination; one full flow register → grades → scheme → comment with file.

## Planned changes (decided, not yet implemented)

The rules above describe the current code. Each item below replaces or extends them when its stage is merged; move it into the section above in the same patch. Stages are listed in `improvement-log.md`.

| Stage | Rule | Change |
| --- | --- | --- |
| 15 | F2, F3 | Searching courses by code or name when adding a grade; search in Grades and Study Map. |
| 19 | F6 | A student can like ("Suka") a comment once, and undo it. |
| 19 | New | Home page: greeting and account information, academic summary, latest schedule publications of the active period (new student endpoint), schemes of the active period. |
