# UI spec
Goal: every user story can be completed in the browser. UI text is Indonesian. Use Tailwind.

## Shared
- Layout: top navigation with app name, links, user name, Keluar. Collapses on narrow screens. Admin link only for ADMIN. Content max width 1100px.
- Components: Button (primary, secondary, danger), Input, Select, Card, Table, Badge, Modal, Toast, Pagination, EmptyState, Spinner, ErrorBox.
- Style: one accent color (blue), neutral grays, 8px spacing scale, one font. Status is color plus text.
- Every data view has loading, empty, and error states. Forms show labels, field errors, and a disabled button while saving. Delete asks for confirmation in a modal.
- Auth: access token in memory (not localStorage), restore with `POST /auth/refresh` on load, redirect to `/login` on 401.

## Screens, in build order
1. `/register`, `/verify?token=`, `/login`; protected routes and logout.
2. `/grades`: IPS, IPK, SKS, semester cards; add, edit, delete grade.
3. `/academic/study-map`: columns per semester, status badge, reason when locked.
4. `/schedule`: search, filters (day, semester, type, eligible only), class cards, pagination, "Tambah ke skema", "Diskusi".
5. `/schemes`: create, rename, duplicate, delete; weekly grid Senin–Jumat; total SKS against limit; show clash errors.
6. `/discussions`: list, detail, create thread, comment, reply with quote, edit, delete, attach files.
7. `/admin`: tabs for Kelas (create, edit, delete), Impor (preview then commit), Publikasi, Moderasi.