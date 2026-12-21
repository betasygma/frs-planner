# Project Overview: Study Path Planner (FRS Planner)

## Problem
Informatics ITS students prepare course registration (FRS) from a view-only Excel schedule and a study map. They must check prerequisites, credit limits and time clashes by hand, have little time, limited class quotas, and no shared place to compare lecturer–course experiences.

## Solution
A web app where a student records grades, sees which courses they may take, builds several clash-free schedule schemes, and discusses lecturer–course combinations. An admin maintains the schedule and publishes changes by email.

## Users and roles
- `STUDENT`: self-registers with an ITS student email. The only target user.
- `ADMIN`: created by seed. Maintains master data and schedules, moderates comments.

## User stories
1. Register, verify email, log in, stay logged in.
2. Record grades and see IPS, IPK, earned credits, current semester.
3. View the study map with status per course: passed, weak, failed, not taken, eligible, locked (with reason).
4. Browse the term schedule with search, filters and pagination.
5. Create, rename, edit and delete several schedule schemes without clashes.
6. Discuss a lecturer–course combination, with attachments; edit or delete own comments.
7. (Admin) Create, edit, delete classes; map course aliases and lecturer codes; import a file.
8. (Admin) Publish schedule changes with a message; affected students get an email with a link.
9. (Admin) Hide comments that break the rules, with a reason.

## Out of scope
MyITS Academics integration, real FRS submission, class quotas, RPL and RKA classes, career/skill recommendation, Z3, Prolog, Neo4j, ESCO, what-if simulation, realtime chat, deployment.

## Assumptions (change here if wrong)
- Only the S1 Informatics (IF) curriculum and classes are supported. RPL and RKA are out of scope.
- Semester 1 and 2 students always have a 20 SKS limit.

## Reuse from the old project (`D:\FP-RSBP`)
- Copy `v2/import/courses.csv` and `v2/import/prerequisites.csv` into `data/`. Ignore the other CSV files.
- Reuse UI layout ideas only. Rewrite all code.
- Credit the original team in `README.md`.

## Roadmap (24 hours, one Copilot task per line)
- [x] H0–2: scaffold, Docker (PostgreSQL, Mailpit), Prisma schema, seed
- [x] H2–5: auth, guards, roles, E2E auth tests
- [x] H5–8: grades, academic rules, study map
- [x] H8–12: offerings CRUD, search/filter/pagination, schemes, clash check
- [x] H12–15: discussions, uploads
- [x] H15–17: publish and email
- [x] H17–19: import (first thing to cut if late), coverage to 90%, fixes
- [ ] H19–24: README, read through the code, record video, upload, add `youtube.link`

Write tests together with each feature. Stop adding features at H19.