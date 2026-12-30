# Architecture

## Stack
React + Vite + TypeScript + Tailwind and React Router | NestJS + TypeScript | PostgreSQL + Prisma | NestJS JWT | bcrypt | class-validator | Multer | Nodemailer + Mailpit | Jest + Supertest | pnpm | Docker Compose.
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

## API: current implemented routes (prefix `/api`)
| Area | Endpoints |
| --- | --- |
| Auth | POST `/auth/register`, `/auth/verify`, `/auth/login`, `/auth/refresh`, `/auth/logout`; GET `/auth/me` |
| Grades | GET, POST `/grades`; PATCH, DELETE `/grades/:id`; GET `/academic/summary`, `/academic/study-map` |
| Offerings | GET `/offerings`, `/offerings/filters`, `/offerings/:id`; admin POST `/admin/offerings`, PATCH, DELETE `/admin/offerings/:id`, POST `/admin/offerings/import` |
| Schemes | GET, POST `/schemes`; GET, PATCH, DELETE `/schemes/:id`; POST `/schemes/:id/duplicate`; POST, DELETE `/schemes/:id/items/:offeringId` |
| Discussions | GET, POST `/threads`; GET `/threads/lookup`, `/threads/:id`; POST `/threads/:id/comments`; PATCH, DELETE `/comments/:id`; GET `/attachments/:id` |
| Admin data | GET, POST `/admin/courses`, PATCH, DELETE `/admin/courses/:id`; same CRUD for `/admin/lecturers`; GET, POST `/admin/terms`, PATCH, DELETE `/admin/terms/:id`, POST `/admin/terms/:id/activate` |
| Admin | GET `/admin/changes`; POST `/admin/publications`; PATCH `/admin/subscription`; PATCH `/admin/comments/:id/hide` |

`POST /threads/:id/comments` uses `multipart/form-data` (fields `body`, `replyToId`, `files[]`).

## Current frontend routes
`GET /grades`, `/schemes`, `/admin/terms` and `/admin/changes` take `page` and `limit` and return `{ data, meta }`.

The frontend exposes registration, email verification, login, Grades (summary and grade create/edit/delete), Study Map (status, prerequisite, and unlock highlighting), Schedule (search, filters, pagination, add-to-scheme, and a discussion side panel), Schemes (create, rename, duplicate, delete, class management, weekly view, and SKS totals), Discussions (searchable paginated list, thread details, replies, comment management, and attachments), and Admin (terms, courses, lecturers, classes, import, publication). All feature routes require authentication; the Admin route and navigation link are restricted to `ADMIN`.

The access token is held in memory and restored through `POST /auth/refresh` using the httpOnly refresh cookie. A 401 clears the in-memory session and redirects protected routes to login. Admin class CRUD and discussion moderation screens are not currently present.

## Environment
`DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `UPLOAD_DIR`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Commit `.env.example` only.