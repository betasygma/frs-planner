# UI spec

Version 2.1. Companion to `features.md`, which is the binding minimum and wins on any conflict. Work order and status live in `improvement-log.md`.

Goal: a student can plan their classes on a phone without losing their place, their input or their session. UI text is Indonesian. Use Tailwind.

## Principles

1. Never lose work: no action discards typed input, scroll position or filters unless the user asks for it.
2. Phone first: every student screen works at 375px without horizontal scrolling.
3. One primary button per card, form or dialog.
4. Status is text plus color, never color alone.

## Foundations

| Item | Rule |
| --- | --- |
| Theme | Light only. |
| Color | Blue accent, slate neutrals. Green, amber and red are for status only. |
| Font | `system-ui`, one family. |
| Base | Tailwind preflight loaded. |
| Spacing | 4px steps, mainly 8, 12, 16 and 24. |
| Text size | Body 14px or more. Inputs, selects and textareas 16px below 768px. |
| Touch target | At least 44x44px below 768px. |
| Contrast | 4.5:1 for text, 3:1 for focus rings and control borders. |
| Motion | Respect `prefers-reduced-motion`. |

## Layout and navigation

- Top navigation with app name, links, user name and Keluar. Collapses below 768px. Admin link only for ADMIN.
- Content max width 1100px.
- "Lewati ke konten" link as the first focusable element.
- Document title: `<page name> · FRS Planner`.
- After a route change, focus moves to the page heading.
- Text links inside content are always underlined.

## Components

Button (primary, secondary, danger), Input, Select, Textarea, Card, Table, Badge, Modal, ConfirmModal, Toast, Pagination, EmptyState, Spinner, ErrorBox.

- **Toast:** success only. Fixed at the bottom (centered on phones, right on wider screens), above the safe area. Closes after 5 seconds, pauses on hover or focus, has a close button.
- **ErrorBox:** errors stay next to the form or action that failed, until retried or resolved. Never in a toast.
- **Modal:** a modal with a form does not close on backdrop click. Focus returns to the trigger on close.
- **ConfirmModal:** required for delete, hide and publish. The confirm button names the action.
- **Forms:** visible labels, helper text before the error happens, field errors under the field, focus on the first invalid field, submit disabled while saving.

## Data states

- First load: Spinner. Empty: EmptyState with a next step. Failure: ErrorBox with "Coba lagi".
- Reload after an action, filter or search: keep the current content on screen and show a small busy indicator. Disable actions on stale items.
- Search: 300ms debounce. A slow, older response never replaces a newer one.
- Filters and page number live in the URL.
- Error messages are Indonesian. Unknown server errors get an Indonesian fallback.

## Session

- Access token in memory (not localStorage). Restore with `POST /auth/refresh` on load.
- On 401: refresh once, then repeat the request. Concurrent requests share one refresh call, because the refresh token is rotated on use.
- Redirect to `/login` only when the refresh fails, then return to the previous page after login.

## Status colors

| Status | Tone |
| --- | --- |
| Dikuasai, Tidak bentrok | success (green) |
| Bisa diambil | info (blue, new Badge tone) |
| Lulus · lemah, Perlu ditinjau | warning (amber) |
| Gagal, Bentrok | danger (red) |
| Belum diambil, Terkunci | neutral |

## Screens

| Screen | Required content | Phone (below 768px unless noted) |
| --- | --- | --- |
| `/register` | Name, ITS email, password, religion. Helper text for the password rule and why religion is asked. Success message replaces the form. | Single column. |
| `/verify?token=`, `/login` | Result or form, with a next step. | Single column. |
| `/grades` | IPS, IPK, SKS, semester, SKS limit; add, edit, delete grade. | Summary in two columns. Below 640px each grade is a card, not a table row. |
| `/academic/study-map` | Courses grouped by semester; status, reasons when not eligible; prerequisites and unlocked courses with code and name; legend. | Detail opens in a Modal. From 1024px it is a sticky side panel. |
| `/schedule` | Search, filters (term, day, program, course, lecturer, language, semester, type, eligible only), "Reset filter", class cards, pagination. Primary: "Tambah ke skema". Secondary: "Diskusi" (asks for confirmation before creating a new thread). | Search stays visible; other filters collapse and show the active count. Email subscription sits below the list. |
| `/schemes` | Create, rename, duplicate, delete; weekly view Senin–Jumat plus Sabtu when used; total SKS against the limit; clash and outdated reasons. | Below 1024px the week is a vertical list by day. |
| `/discussions` | Search, list with latest activity, pagination. | Single column. |
| `/discussions/:threadId` | Guideline, comments with one reply level, quote, edit, delete, attachments. Admin hides comments here. | Reply indent stays small; actions wrap. |
| Discussion side panel | Opens a thread beside the current page; shares one component with the thread page. | Full screen. |
| `/admin` | Tabs: Term, Mata kuliah (with prerequisites and aliases), Dosen, Kelas (all with create, edit, delete), Impor (preview then commit), Publikasi. Day names as "Senin", not `SENIN`. | Tables may scroll horizontally. |

## Done criteria

- Checked at 375, 768, 1024 and 1440px.
- Every flow works with the keyboard alone, with visible focus.
- Type check and build pass.
