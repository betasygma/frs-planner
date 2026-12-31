# Database Schema (PostgreSQL + Prisma)

```prisma
enum Role { STUDENT ADMIN }
enum Religion { ISLAM KRISTEN KATOLIK HINDU BUDDHA KHONGHUCU }
enum TermType { GASAL GENAP }
enum Grade { A AB B BC C D E }
enum CourseType { CORE ELECTIVE }
enum Program { IF RPL RKA ALL }
enum Day { SENIN SELASA RABU KAMIS JUMAT SABTU }
enum ChangeType { CREATED UPDATED DELETED }

model User {
  id              String    @id @default(uuid())
  email           String    @unique
  nrp             String?   @unique   // null for admin
  name            String
  passwordHash    String
  role            Role      @default(STUDENT)
  religion        Religion?
  entryYear       Int?
  entryTerm       TermType?
  emailVerifiedAt DateTime?
  subscribed      Boolean   @default(false)
  createdAt       DateTime  @default(now())
}

model AuthToken {             // refresh and email verification tokens
  id        String    @id @default(uuid())
  userId    String
  kind      String              // REFRESH | VERIFY
  tokenHash String    @unique
  expiresAt DateTime
  revokedAt DateTime?
}

model Term {
  id       String   @id @default(uuid())
  year     Int                  // 2026 = academic year 2026/2027
  type     TermType
  isActive Boolean  @default(false)
  deletedAt DateTime?          // soft delete (archived)
  @@unique([year, type])
}

model Course {
  id             String     @id @default(uuid())
  code           String     @unique
  name           String
  sks            Int
  semester       Int
  type           CourseType
  program        Program    @default(IF)
  minSemester    Int        @default(0)
  maxSemester    Int?
  minSks         Int        @default(0)
  minDeptSks     Int        @default(0)
  isDepartmental Boolean    @default(true)
  religion       Religion?
  deletedAt      DateTime?              // soft delete (archived)
}

model Prerequisite {
  courseId String
  prereqId String
  @@id([courseId, prereqId])
}

model CourseAlias {
  id       String  @id @default(uuid())
  alias    String
  program  Program
  courseId String
  @@unique([alias, program])
}

model Lecturer {
  id   String @id @default(uuid())
  code String @unique
  name String
  deletedAt DateTime?          // soft delete (archived)
}

model ClassOffering {
  id          String    @id @default(uuid())
  termId      String
  courseId    String
  program     Program   @default(IF)
  className   String
  language    String    @default("ID")
  sks         Int
  day         Day
  startMin    Int                 // 07:00 = 420
  endMin      Int
  room        String
  lecturerKey String              // sorted lecturer IDs joined by "+", "" if unknown
  deletedAt   DateTime?
  updatedAt   DateTime  @updatedAt
  @@unique([termId, courseId, className, day, startMin])
}

model Meeting {
  id         String @id @default(uuid())
  offeringId String
  day        Day
  startMin   Int                      // minutes from 00:00, 07:00 = 420
  endMin     Int
  room       String
}

model OfferingLecturer {
  offeringId String
  lecturerId String
  @@id([offeringId, lecturerId])
}

model GradeRecord {
  id       String   @id @default(uuid())
  userId   String
  courseId String
  grade    Grade
  year     Int
  term     TermType
  @@unique([userId, courseId, year, term])
}

model Scheme {
  id        String   @id @default(uuid())
  userId    String
  termId    String
  name      String
  createdAt DateTime @default(now())
  @@unique([userId, termId, name])
}

model SchemeItem {
  schemeId   String
  offeringId String
  advisorApproved Boolean @default(false)
  @@id([schemeId, offeringId])
}

model Thread {
  id          String   @id @default(uuid())
  courseId    String
  lecturerKey String
  createdById String
  createdAt   DateTime @default(now())
  @@unique([courseId, lecturerKey])
}

model Comment {
  id           String    @id @default(uuid())
  threadId     String
  authorId     String
  rootId       String?              // null for top level
  replyToId    String?              // comment being quoted
  body         String
  editedAt     DateTime?
  deletedAt    DateTime?
  hiddenAt     DateTime?
  hiddenReason String?
  createdAt    DateTime  @default(now())
}

model Attachment {
  id           String @id @default(uuid())
  commentId    String
  storedName   String @unique
  originalName String
  mimeType     String
  size         Int
}

model Publication {
  id        String   @id @default(uuid())
  termId    String
  message   String
  createdBy String
  createdAt DateTime @default(now())
}

model ScheduleChange {
  id            String     @id @default(uuid())
  offeringId    String
  type          ChangeType
  summary       String
  publicationId String?               // null = unpublished
  createdAt     DateTime   @default(now())
}
```

Note: add `@relation` fields, indexes and `onDelete` when writing `schema.prisma`. Deleting a user cascades to their data; courses, lecturers and terms that are in use cannot be deleted; offerings are soft deleted. Scheme status (`OK`, `CONFLICT`, `OUTDATED`) is computed, not stored.

## Seed
1. Admin from environment variables.
2. `data/courses.csv` and `data/prerequisites.csv`; apply the gates from `features.md` F3 and treat the minimum prerequisite grade as C.
3. `isDepartmental` is true for EF, ER and EK codes, false otherwise.
4. `data/lecturers.csv`, `data/course-aliases.csv`, then `data/schedule-gasal-2026.csv` for term 2026 GASAL.
5. Map aliases to courses by name ("Pemelajaran Mesin" = "Pembelajaran Mesin", "Antarjaringan" = "Antar Jaringan", "Topik Khusus" = "T.K."). Unknown lecturer codes are created with the code as name.