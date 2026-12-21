# ⚛️ FRS planner

[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)](https://docs.nestjs.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/docs/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/docs)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/docs/17/)

A course registration (FRS) planner for Informatics students at Institut Teknologi Sepuluh Nopember (ITS). Check which courses you may take, build clash-free schedules, and discuss lecturer-course combinations.

| Field | Value |
| --- | --- |
| Course | Framework-Based Programming |
| Project type | Individual final project |
| Package manager | pnpm 12.16.1 |
| Status | In progress |

## Contents

- [Features](#features)
- [Requirements and setup](#requirements-and-setup)
- [Running the application](#running-the-application)
- [Testing and verification](#testing-and-verification)
- [Troubleshooting](#troubleshooting)
- [Project structure](#project-structure)
- [Limitations](#limitations)
- [References](#references)

## Features

| Feature | API | Web interface |
| --- | --- | --- |
| Register, verify, log in | Available | Available |
| Grades, IPS, IPK | Available | Summary and grade CRUD |
| Study map and eligibility | Available | Available |
| Schedule search | Available | Search, filters, pagination, scheme and discussion actions |
| Schedule schemes | Available | Create, rename, duplicate, delete, add/remove classes, weekly grid, SKS total |
| Discussions and attachments | Available | Paginated list, replies, comment editing/deletion, attachment upload/download |
| Schedule import and publication | Available | Publication only |
| Admin create, edit, delete of classes | Not yet | Not yet |

## Requirements and setup

Install these first:

- [Node.js](https://nodejs.org/) 22.12 or later
- [pnpm](https://pnpm.io/installation) 12.16.1
- [Docker Desktop](https://docs.docker.com/desktop/), running

Clone and install:

```bash
git clone https://github.com/betasygma/frs-planner.git
cd frs-planner
pnpm install
cp .env.example .env
```

Edit `.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL`, `TEST_DATABASE_URL` | Development and test databases. The defaults match Docker |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Long random strings, different from each other |
| `FRONTEND_URL` | Frontend origin |
| `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` | Email. The defaults use Mailpit |
| `UPLOAD_DIR` | Attachment folder |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrator account created by the seed |

Prisma runs inside `backend/`, so copy the finished file there, then prepare the database:

```bash
cp .env backend/.env
docker compose up -d
pnpm prisma:generate
pnpm prisma:migrate
pnpm --filter ./backend prisma:seed
```

## Running the application

```bash
pnpm start:dev
```

| Service | Address |
| --- | --- |
| Web application | <http://localhost:5173> |
| API health check | <http://localhost:3000/api/health> |
| Email inbox (Mailpit) | <http://localhost:8025> |

## Testing and verification

> [!IMPORTANT]
> Tests may clear data. Check that `TEST_DATABASE_URL` points to the test database on port `5433`.

```bash
pnpm test
pnpm test:e2e
pnpm test:cov
pnpm build
```

## Troubleshooting

### Prisma cannot find `DATABASE_URL`

**Problem:** A Prisma command stops with a missing variable error.

**Possible cause:** `backend/.env` does not exist.

**Solution:** Run `Copy-Item .env backend\.env`.

**Verification:** `pnpm prisma:migrate` finishes without that error.

### Database connection fails

**Problem:** The API or Prisma cannot reach the database.

**Possible cause:** Docker is stopped, or port `5432` is already used.

**Solution:** Start Docker Desktop, stop any local PostgreSQL, and run `docker compose up -d`.

**Verification:** `docker compose ps` shows the services as running.

## Project structure

```text
backend/    NestJS API, Prisma schema, seed, tests
frontend/   React application
data/       Course, lecturer, and schedule CSV files
docs/       Requirements and design documents
```

Design documents: [overview](docs/project-overview.md), [features](docs/features.md), [database schema](docs/database-schema.md), [architecture and API](docs/architecture.md), [UI spec](docs/ui-spec.md).

## Limitations

- Full schedule filtering, complete scheme editing, discussion details and attachments, and class administration still lack complete web workflows.
- Only the S1 Informatics curriculum is supported.
- The application runs locally and has no production deployment.

## References

Curriculum data comes from the team project FP-RSBP by Ananda Aryasatya Zhafran Aqila, Adrian Afzal Zaidana, and Bara Semangat Rohmani.