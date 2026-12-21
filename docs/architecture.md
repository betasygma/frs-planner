# Architecture

## Stack
React + Vite + TypeScript + Tailwind, React Router, TanStack Query | NestJS + TypeScript | PostgreSQL + Prisma | JWT (Passport) | bcrypt | class-validator | Multer | Nodemailer + Mailpit | Jest + Supertest | pnpm | Docker Compose.
Use current stable versions and commit the lockfile.

## Layout
```text
backend/src/{auth,users,academic,courses,offerings,schemes,discussions,uploads,publications,mail,prisma,common}
backend/prisma/{schema.prisma,seed.ts}
backend/test/*.e2e-spec.ts
frontend/src/{pages,components,features,api,lib}
data/        seed and import files
docs/
docker-compose.yml   PostgreSQL, Mailpit
```

## Patterns
- One Nest module per domain: controller (HTTP only) → service (business logic) → Prisma.
- Academic rules (IPS, limits, eligibility, clash) are pure functions in `academic/`, with unit tests. The frontend never recalculates them.
- Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
- `JwtAuthGuard` is global, `@Public()` opts out, `RolesGuard` with `@Roles()`. Ownership is checked in services.
- Errors: 400 validation, 401, 403, 404, 409 duplicate or clash, 413 too large, 422 academic rule.
- CORS allows only the frontend origin, with credentials.

## API (prefix `/api`)
| Area | Endpoints |
| --- | --- |
| Auth | POST `/auth/register`, `/auth/verify`, `/auth/login`, `/auth/refresh`, `/auth/logout`; GET `/auth/me` |
| Grades | GET, POST `/grades`; PATCH, DELETE `/grades/:id`; GET `/academic/summary`, `/academic/study-map` |
| Schedule | GET `/offerings`, `/offerings/:id` |
| Schemes | GET, POST `/schemes`; GET, PATCH, DELETE `/schemes/:id`; POST `/schemes/:id/duplicate`; POST, DELETE `/schemes/:id/items/:offeringId` |
| Threads | GET, POST `/threads`; GET, POST `/threads/:id/comments`; PATCH, DELETE `/comments/:id`; GET `/attachments/:id` |
| Admin | CRUD `/admin/{terms,courses,aliases,lecturers,offerings}`; PUT `/admin/courses/:id/prerequisites`; POST `/admin/offerings/import?dryRun=true`; GET `/admin/changes`; POST `/admin/publications`; PATCH `/admin/comments/:id/hide` |

`POST /comments` uses `multipart/form-data` (fields `body`, `replyToId`, `files[]`).

## Pages
Login, Register, Verify, Dashboard (IPS, IPK, SKS), Grades, Study Map, Schedule, Schemes (weekly grid), Discussions (list), Discussion detail (also shown as a side panel), Admin (data, offerings, import, publish, moderation). Every data view has loading, empty and error states.

## Environment
`DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `UPLOAD_DIR`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Commit `.env.example` only.