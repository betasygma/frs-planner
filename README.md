# FRS Planner

FRS Planner is a course-planning web application for Informatics students at Institut Teknologi Sepuluh Nopember (ITS). It brings academic eligibility, schedule browsing, schedule schemes, and lecturer-course discussions into one project.

## Contents

- [Overview](#overview)
- [Features](#features)
- [Preview](#preview)
- [Architecture and stack](#architecture-and-stack)
- [Requirements and setup](#requirements-and-setup)
- [Environment configuration](#environment-configuration)
- [Running the application](#running-the-application)
- [API overview](#api-overview)
- [Testing and verification](#testing-and-verification)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Project structure](#project-structure)
- [Documentation and references](#documentation-and-references)

## Overview

| Field | Value |
| --- | --- |
| Course | Framework-Based Programming |
| Project type | Individual full-stack web application |
| Language | TypeScript |
| Frontend | React and Vite |
| Backend | NestJS |
| Database | PostgreSQL |
| ORM | Prisma |
| Package manager | pnpm |

## Features

The backend implements authentication endpoints, academic calculations, study-map eligibility, offering search and filters, schedule-scheme operations, discussion threads and attachments, CSV schedule import, and schedule-change publication emails.

The current frontend includes:

| Screen | Current behavior |
| --- | --- |
| Nilai | Shows academic summary and recorded grades |
| Peta Studi | Shows course status, prerequisites, unlocks, and eligibility reasons |
| Jadwal | Searches offerings and can filter to eligible courses |
| Skema | Creates and lists schedule schemes |
| Diskusi | Lists and searches discussion threads |
| Admin | Shows the schedule-publication form |

See [Features](docs/features.md) for the business rules and [Architecture](docs/architecture.md) for the API route summary.

## Preview

The screenshot shows the current publication form. It documents the UI only; no publication request was submitted.

![Admin screen showing the schedule-publication form](docs/assets/admin-publication-form.png)

## Architecture and stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, Vite, TypeScript | Navigation and feature screens |
| API | NestJS, TypeScript | Validation, authorization, and business logic |
| Data access | Prisma | PostgreSQL queries and migrations |
| Database | PostgreSQL | Application data |
| Email | Nodemailer, Mailpit | Local email testing |

During development, Vite forwards `/api` requests to the NestJS server. The backend applies a global validation pipe and authentication and role guards.

## Requirements and setup

Install Node.js, pnpm 12.16.1, and Docker Compose. From the repository root, install dependencies and create a local environment file:

```powershell
pnpm install
Copy-Item .env.example .env
Copy-Item .env.example backend\.env
```

Edit both files with matching local values before starting the services. The Nest application loads the repository-root `.env`; Prisma CLI commands run from `backend/` and load `backend/.env`. Do not commit either file or use production credentials for a local demo.

Start the local database, test database, and Mailpit, then generate the Prisma client, apply migrations, and seed the local database:

```powershell
docker compose up -d postgres postgres-test mailpit
pnpm prisma:generate
pnpm prisma:migrate
pnpm --filter ./backend prisma:seed
```

The seed command creates or updates the local administrator and loads the course, prerequisite, alias, lecturer, and schedule data from `data/`.

## Environment configuration

Copy [`.env.example`](.env.example) to both `.env` and `backend/.env`. Keep the values in sync and configure them for your local environment:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Development PostgreSQL connection |
| `TEST_DATABASE_URL` | Separate test PostgreSQL connection |
| `JWT_ACCESS_SECRET` | Signs access tokens |
| `JWT_REFRESH_SECRET` | Signs refresh tokens |
| `FRONTEND_URL` | Frontend origin allowed by backend CORS |
| `SMTP_HOST` | SMTP server host; use local Mailpit for development |
| `SMTP_PORT` | SMTP server port; use local Mailpit for development |
| `MAIL_FROM` | Sender address for application email |
| `UPLOAD_DIR` | Local attachment storage directory |
| `ADMIN_EMAIL` | Local administrator email created by the seed |
| `ADMIN_PASSWORD` | Local administrator password created by the seed |

Use unique local secrets. Never paste secrets, access tokens, student identifiers, or private email addresses into screenshots, video, or committed documentation.

## Running the application

From the repository root, start the frontend and backend:

```powershell
pnpm start:dev
```

Open the frontend at `http://localhost:5173`. The backend health endpoint is `http://localhost:3000/api/health`, and the Mailpit inbox is `http://localhost:8025`.

The development command explicitly loads `frontend/vite.config.ts`, which configures the `/api` proxy to the backend.

## API overview

The API is served under `/api`. Main areas include:

- Authentication: `/auth/register`, `/auth/verify`, `/auth/login`, `/auth/refresh`, `/auth/logout`, and `/auth/me`.
- Academic data: `/grades`, `/academic/summary`, and `/academic/study-map`.
- Offerings: `/offerings` and `/offerings/:id`.
- Schemes: `/schemes` and `/schemes/:id`, including duplicate and item operations.
- Discussions: `/threads`, `/threads/:id`, `/comments/:id`, and `/attachments/:id`.
- Administration: offering import, unpublished changes, publications, subscription, and comment moderation.

See the [API route summary](docs/architecture.md#api-current-implemented-routes) and verify behavior against the running backend.

## Testing and verification

Run the backend unit tests, E2E tests, and coverage report:

```powershell
pnpm test
pnpm test:e2e
pnpm test:cov
```

The Jest coverage gate requires at least 90% statements, functions, and lines across the collected backend source. Build both applications with:

```powershell
pnpm build
```

## Troubleshooting

| Problem | Check |
| --- | --- |
| Prisma reports that `DATABASE_URL` is missing | Create `backend/.env` from `.env.example`; Prisma CLI runs from the backend package |
| Frontend API requests return 404 | Start both services with `pnpm start:dev` so Vite loads `vite.config.ts` and forwards `/api` |
| Development email is not visible | Open Mailpit at `http://localhost:8025`; its SMTP service uses port 1025 |

## Known limitations

- The frontend does not currently include login, registration, or email-verification screens. Protected screens require an authenticated request, and the API client currently reads its access token from browser local storage.
- The grades screen is read-only. Scheme editing operations and discussion comments or attachments are implemented in backend services but do not have complete frontend workflows.
- The schedule screen exposes search and an eligibility toggle, not every filter supported by the API.
- The admin screen contains the publication form; master-data CRUD and the CSV import interface are not present in the frontend.
- The application has no production deployment configured. Use local services and non-sensitive demo data.

## Project structure

```text
backend/       NestJS API, Prisma schema, seed, and tests
frontend/      React application
data/          Course, prerequisite, lecturer, alias, and schedule CSVs
docs/          Requirements, architecture, and presentation guides
```

## Documentation and references

- [Project overview and roadmap](docs/project-overview.md)
- [Project requirements](docs/project-requirements.md)
- [Features and business rules](docs/features.md)
- [Database schema](docs/database-schema.md)
- [Architecture and implemented routes](docs/architecture.md)
- [React documentation](https://react.dev/)
- [NestJS documentation](https://docs.nestjs.com/)
- [Prisma documentation](https://www.prisma.io/docs)

Curriculum data is based on the previous FP-RSBP team project by Ananda Aryasatya Zhafran Aqila, Adrian Afzal Zaidana, and Bara Semangat Rohmani.
