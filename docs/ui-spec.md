# UI spec

Version 3.0. Companion to `features.md`, which is the binding minimum and wins on any conflict. Work order and status live in `improvement-log.md`.

This is the target design. Behavior from stages 1 to 10 is implemented; the visual foundation, the new components, the discussion layout and Home arrive in stages 14 to 17. Lines that belong to a later stage are marked with its number.

Goal: a student can plan their classes on a phone without losing their place, their input or their session, with little scrolling. UI text is Indonesian. Use Tailwind.

## Principles

1. Never lose work: no action discards typed input, scroll position or filters unless the user asks for it.
2. Phone first: every student screen works at 375px without horizontal scrolling.
3. One primary button per card, form or dialog.
4. Status is text plus color, never color alone.
5. Minimalism: remove a border, card or label before adding one. Group with spacing.

## Foundations (stage 14)

| Item | Rule |
| --- | --- |
| Style | Minimalism / Swiss. Light only, with color tokens so a dark theme can be added later. |
| Font | Plus Jakarta Sans, self hosted with `@fontsource-variable/plus-jakarta-sans`. No third-party font requests. |
| Base | Tailwind preflight loaded. |
| Spacing | 4px steps, mainly 8, 12, 16 and 24. |
| Touch target | At least 44x44px below 768px. |
| Contrast | 4.5:1 for text, 3:1 for focus rings and control borders. |
| Icons | `lucide-react`, one stroke style. No emoji as icons. Icon-only buttons have an `aria-label`. |
| Components | Behavior from `@headlessui/react` (Combobox, Listbox, Menu, Dialog, Checkbox). |
| Motion | Subtle, 150 to 250ms. Respect `prefers-reduced-motion`. |

### Color tokens

| Token | Value | Use |
| --- | --- | --- |
| primary | `#0F766E` | Buttons and links (5.47:1 with white). |
| primary-decor | `#0D9488` | Decoration only; too light for white text (3.74:1). |
| secondary | `#14B8A6` | Decoration only. |
| accent | `#EA580C` | Sparingly; never behind small white text (3.56:1). |
| background | `#F0FDFA` | Page. |
| surface | `#FFFFFF` | Cards, panels. |
| text | `#134E4A` | Body text. |
| muted | `#475569` | Secondary text. |
| border-decor | `#99F6E4` | Dividers. Control borders need a darker token that reaches 3:1. |
| danger | `#DC2626` | Destructive actions and errors. |

### Type scale (below 768px / from 768px)

| Role | Size |
| --- | --- |
| Caption, badge | 12px |
| Supporting text | 13px |
| Body | 14px |
| Card title | 15px / 16px |
| Section title | 16px / 18px |
| Page title | 20px / 24px |
| Input, select, textarea | 16px / 14px |

## Status colors

| Status | Tone |
| --- | --- |
| Dikuasai, Tidak bentrok | success (green) |
| Bisa diambil | info (blue) |
| Lulus · lemah, Perlu ditinjau | warning (amber) |
| Gagal, Bentrok | danger (red) |
| Belum diambil, Terkunci | neutral |

Teal is the brand color, so a status is never shown in teal, and every status badge has a label (and from stage 14 an icon).

## Layout and navigation (stage 17)

- Desktop: top navigation with app name, links, user name and Keluar. Admin link only for ADMIN.
- Phone: bottom bar with at most five items: Home, Jadwal, Skema, Diskusi, Lainnya (Nilai, Peta Studi). Pending confirmation (question T2 in the log); until then the collapsing menu stays.
- Content max width 1100px.
- "Lewati ke konten" link as the first focusable element.
- Document title: `<page name> · FRS Planner`.
- After a route change, focus moves to the page heading.
- Text links inside content are always underlined.

## Components

Button (primary, secondary, danger, text), Input, Combobox, Listbox, Checkbox, Textarea, Chip, Card, Table, Badge, Menu, Modal, ConfirmModal, Toast, Pagination, EmptyState, Spinner, ErrorBox.

- **Toast:** success only. Fixed at the bottom (centered on phones, right on wider screens), above the safe area. Closes after 5 seconds, pauses on hover or focus, has a close button.
- **ErrorBox:** errors stay next to the form or action that failed, until retried or resolved. Never in a toast.
- **Modal:** a modal with a form does not close on backdrop click. Focus returns to the trigger on close.
- **ConfirmModal:** required for delete, hide and publish. The confirm button names the action.
- **Forms:** visible labels, helper text before the error happens, field errors under the field, focus on the first invalid field, submit disabled while saving.
- **Combobox (stage 15):** type to filter; used for course and lecturer. Fully usable with the keyboard.
- **Filters (stage 15):** search stays visible; active filters show as removable chips; the rest sit in a filter panel.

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

## Screens

| Screen | Required content | Phone (below 768px unless noted) |
| --- | --- | --- |
| Home (stage 17) | Hero: greeting, name, NRP, entry year, active period, semester, SKS limit, passed SKS, IPK. Then the 3 latest schedule publications, the schemes of the active period with their status, and shortcuts. No academic hero for admin. | Single column. |
| `/register` | Name, ITS email, password, religion. Helper text for the password rule and why religion is asked. Success message replaces the form. | Single column. |
| `/verify?token=`, `/login` | Result or form, with a next step. | Single column. |
| `/grades` | IPS, IPK, SKS, semester, SKS limit; add, edit, delete grade. Course picker with search (stage 15). | Summary in two columns. Below 640px each grade is a card. |
| `/academic/study-map` | Courses grouped by semester; status, reasons when not eligible; prerequisites and unlocked courses with code and name; legend. | Detail opens in a Modal. From 1024px it is a sticky side panel. |
| `/schedule` | Search, filters (period, day, program, course, lecturer, language, semester, type, eligible only), "Hapus filter", class cards, pagination. Primary: "Tambah ke skema". Secondary: "Diskusi". | At 375x740 at least two class cards are visible (stage 14 and 15). |
| `/schemes` | Create, rename, duplicate, delete; weekly view Senin–Jumat plus Sabtu when used; total SKS against the limit; clash and outdated reasons. | Below 1024px the week is a vertical list by day. |
| `/discussions` | Search, list with latest activity, pagination. | Single column. |
| `/discussions/:threadId` and side panel | One component. See below. | Panel is full screen. |
| `/admin` | Tabs: Periode, Mata kuliah (with prerequisites and aliases), Dosen, Kelas, Impor (preview then commit), Publikasi. Day names as "Senin". | Tables may scroll horizontally. |

### Discussion layout (stage 16)

- Flat, social-media style: no card per comment and no divider lines. Spacing separates comments; the one reply level is indented a little.
- Each comment: name, time, text, images, then text actions "Suka" (with count) and "Balas". Edit, delete and hide sit in a ⋯ menu.
- A compact composer sticks to the bottom, with an attachment icon.
- At 375x740 at least three short comments are visible.

## Done criteria

- Checked at 375, 768, 1024 and 1440px.
- Every flow works with the keyboard alone, with visible focus.
- Type check, tests and build pass.
