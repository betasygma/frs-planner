# UI spec

Version 3.1. Name, voice and terms live in `brand-guidelines.md`; tokens and component states in `design-tokens.md`. Companion to `features.md`, which is the binding minimum and wins on any conflict. Work order and status live in `improvement-log.md`.

This is the target design. Behavior from stages 1 to 10 is implemented; the visual foundation, the new components, the discussion layout and Home arrive in stages 14 to 19. Lines that belong to a later stage are marked with its number.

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
| Style | Minimalism, close to ITS web apps: white cards, large radius, soft shadow, one blue accent. Light only, with tokens so a dark theme can be added later. No ITS or myITS logo or name. |
| Font | Roboto, self hosted with `@fontsource-variable/roboto`. No third-party font requests. |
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
| primary | `#0168FA` | Button background with white text (4.81:1), active icons. |
| primary-strong | `#0154C9` | Hover, pressed, text links (6.19:1 on background). |
| background | `#F4F5F8` | Page. |
| surface | `#FFFFFF` | Cards, panels, sidebar. |
| text | `#001737` | Body text. |
| muted | `#475569` | Secondary text. |
| border-decor | `#E2E8F0` | Dividers. |
| border-control | `#64748B` | Inputs, checkboxes (4.76:1). |
| danger | `#B91C1C` | Destructive actions and errors. |

The full token list and the names used in code are in `design-tokens.md`.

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

| Status | Tone | Text / background |
| --- | --- | --- |
| Dikuasai, Tidak bentrok | success (green) | `#166534` / `#F0FDF4` |
| Bisa diambil | info (purple) | `#6D28D9` / `#F5F3FF` |
| Lulus · lemah, Perlu ditinjau, Periksa periode (stage 11) | warning (amber) | `#92400E` / `#FFFBEB` |
| Gagal, Bentrok | danger (red) | `#B91C1C` / `#FEF2F2` |
| Belum diambil, Terkunci | neutral | `#334155` / `#F1F5F9` |

Blue is the action color, so a status is never shown in blue. Every status badge has a label (and from stage 14 an icon).

## Layout and navigation (stage 17)

- From 1024px: left sidebar with icon and label, app name on top, user name and Keluar. Admin link only for ADMIN.
- Below 1024px: top bar with a menu button. No bottom bar.
- Login, Register and the footer say "Bukan aplikasi resmi ITS".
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
| Home (stage 19) | Hero: greeting, name, NRP, entry year, active period, semester, SKS limit, passed SKS, IPK. Then the 3 latest schedule publications, the schemes of the active period with their status, and shortcuts. No academic hero for admin. | Single column. |
| `/register` | Name, ITS email, password, religion. Helper text for the password rule and why religion is asked. Success message replaces the form. | Single column. |
| `/verify?token=`, `/login` | Result or form, with a next step. | Single column. |
| `/grades` | IPS, IPK, SKS, semester, SKS limit; add, edit, delete grade. Course picker with search (stage 15). | Summary in two columns. Below 640px each grade is a card. |
| `/academic/study-map` | Courses grouped by semester; status, reasons when not eligible; prerequisites and unlocked courses with code and name; legend. | Detail opens in a Modal. From 1024px it is a sticky side panel. |
| `/schedule` | Search, filters (period, day, program, course, lecturer, language, semester, type, eligible only), "Hapus filter", class cards, pagination. Primary: "Tambah ke skema". Secondary: "Diskusi". | At 375x740 two whole class cards are visible: header and filters at most 200px, each card at most 250px, gap 12px. Buttons side by side, 40px tall with a 44px touch area (stage 14 and 15). |
| `/schemes` | Create, rename, duplicate, delete; weekly view Senin–Jumat plus Sabtu when used; total SKS against the limit; clash and outdated reasons. | Below 1024px the week is a vertical list by day. |
| `/discussions` | Search, list with latest activity, pagination. | Single column. |
| `/discussions/:threadId` and side panel | One component. See below. | Panel is full screen. |
| `/admin` | Tabs: Periode, Mata kuliah (with prerequisites and aliases), Dosen, Kelas, Impor (preview then commit), Publikasi. Day names as "Senin". | Tables may scroll horizontally. |

### Discussion layout (stage 16)

- Flat, social-media style: no card per comment and no divider lines. Spacing separates comments; the one reply level is indented a little.
- Each comment: name, time, text, images, then text actions "Balas" (and from stage 19 "Suka" with count). Edit, delete and hide sit in a ⋯ menu.
- A compact composer sticks to the bottom, with an attachment icon.
- At 375x740 at least three short comments are visible.

## Done criteria

- Checked at 375, 768, 1024 and 1440px.
- Every flow works with the keyboard alone, with visible focus.
- Type check, tests and build pass.
