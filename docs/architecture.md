# Architecture

## Stack
React + Vite + TypeScript and React Router | NestJS + TypeScript | PostgreSQL + Prisma | NestJS JWT | bcrypt | class-validator | Multer | Nodemailer + Mailpit | Jest + Supertest | pnpm | Docker Compose.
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
| Offerings | GET `/offerings`, `/offerings/:id`; POST `/admin/offerings/import` |
| Schemes | GET, POST `/schemes`; GET, PATCH, DELETE `/schemes/:id`; POST `/schemes/:id/duplicate`; POST, DELETE `/schemes/:id/items/:offeringId` |
| Discussions | GET, POST `/threads`; GET `/threads/:id`; POST `/threads/:id/comments`; PATCH, DELETE `/comments/:id`; GET `/attachments/:id` |
| Admin | GET `/admin/changes`; POST `/admin/publications`; PATCH `/admin/subscription`; PATCH `/admin/comments/:id/hide` |

`POST /comments` uses `multipart/form-data` (fields `body`, `replyToId`, `files[]`).

## Current frontend routes
The frontend currently exposes Grades (summary and read-only grade list), Study Map, Schedule (search and eligibility toggle), Schemes (create and list), Discussions (list and search), and Admin (publication form). Login, registration, email verification, discussion details, grade editing, complete scheme editing, and admin CRUD screens are not currently present in the frontend.

Protected API operations still require authentication. Do not treat the current frontend route list as evidence that the missing screens or workflows are implemented.

## Environment
`DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `UPLOAD_DIR`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Commit `.env.example` only.