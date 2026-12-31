# Design tokens dan status komponen

Acuan Tahap 14. Nilai berasal dari `brand-guidelines.md` dan `ui-spec.md`. Komponen memakai token semantik, bukan hex.

## 1. Token (Tailwind 4)

Lapis primitif adalah nilai hex, lapis semantik adalah nama peran. Keduanya digabung dalam satu `@theme` agar tidak ada daftar ganda. Token komponen hanya berupa tabel di bagian 2.

```css
@theme {
  --font-sans: "Roboto Variable", system-ui, sans-serif;

  --color-primary: #0168fa;
  --color-primary-strong: #0154c9;
  --color-primary-press: #01419c;
  --color-primary-soft: #eff6ff;
  --color-page: #f4f5f8;
  --color-surface: #ffffff;
  --color-ink: #001737;
  --color-muted: #475569;
  --color-line: #e2e8f0;
  --color-control: #64748b;
  --color-danger: #b91c1c;
  --color-danger-strong: #991b1b;

  --color-success-fg: #166534;
  --color-success-bg: #f0fdf4;
  --color-info-fg: #6d28d9;
  --color-info-bg: #f5f3ff;
  --color-warning-fg: #92400e;
  --color-warning-bg: #fffbeb;
  --color-danger-fg: #b91c1c;
  --color-danger-bg: #fef2f2;
  --color-neutral-fg: #334155;
  --color-neutral-bg: #f1f5f9;

  --radius-control: 0.5rem;
  --radius-card: 1rem;
  --shadow-card: 0 1px 3px rgb(0 23 55 / 0.08);
  --shadow-overlay: 0 10px 30px rgb(0 23 55 / 0.18);
}
```

| Skala | Nilai |
| --- | --- |
| Spasi | 4, 8, 12, 16, 24px |
| Teks (ponsel / mulai 768px) | 12; 13; 14; judul kartu 15/16; bagian 16/18; halaman 20/24; input 16/14 |
| Line-height | isi 1,4; judul 1,3 |
| Ketebalan | 400, 500, 600 |
| Ikon | 16px dalam teks, 20px tombol ikon; stroke 2 |
| Breakpoint | 768px (ukuran teks, target sentuh), 1024px (sidebar) |
| Gerak | 150ms warna, 200ms overlay; mati pada `prefers-reduced-motion` |

## 2. Komponen

Semua elemen interaktif: cincin fokus 2px `primary`, offset 2px (`focus-visible`). Di bawah 768px area sentuh minimal 44px.

### Button

Tinggi tampak 40px, radius `control`, padding 0 16px, teks 14px/500. Area sentuh diperluas dengan pseudo-element; jarak antar-tombol minimal 8px.

| Varian | Default | Hover | Pressed |
| --- | --- | --- | --- |
| primary | `primary`, teks putih | `primary-strong` | `primary-press` |
| secondary | `surface`, teks `ink`, batas `line` | `page` | `line` |
| danger (pemicu) | `surface`, teks `danger`, batas `line` | `danger-bg` | `danger-bg`, teks `danger-strong` |
| danger-solid (konfirmasi) | `danger`, teks putih | `danger-strong` | `danger-strong` |
| text | transparan, teks `primary-strong` | `primary-soft` | `primary-soft` |

Disabled: latar `line`, teks `control`, tanpa hover. Loading: disabled, label "Menyimpan..." dan sejenisnya, lebar tidak berubah.

### Input, Textarea, Combobox, Listbox

| Status | Aturan |
| --- | --- |
| default | tinggi 44px (40px mulai 768px), `surface`, batas 1px `control`, radius `control`, teks `ink` |
| fokus | batas `primary` dan cincin fokus |
| galat | batas `danger`, pesan 13px `danger` di bawah field, `aria-invalid` |
| disabled | latar `neutral-bg`, teks `control` |
| opsi aktif / terpilih | `primary-soft`; terpilih ditambah ikon centang |

Label selalu terlihat; placeholder bukan pengganti label. Checkbox 20px, batas `control`, tercentang `primary`.

### Card

`surface`, radius `card`, `shadow-card`, tanpa batas, padding 16px (24px mulai 768px). Kartu tidak diberi hover bila tidak dapat diklik. Tidak ada kartu di dalam kartu.

### Badge

Pil, 12px/500, padding 2px 8px, ikon 16px dan label wajib. Warna `*-fg` di atas `*-bg`. Tidak interaktif.

### Menu

Pemicu: tombol ikon "⋯" dengan `aria-label`. Panel `surface`, radius `control`, `shadow-overlay`, item minimal 44px (40px mulai 768px). Item aktif `page`. Aksi hapus di posisi terakhir, teks `danger`. Escape menutup dan fokus kembali ke pemicu.

### Modal

`surface`, radius `card`, `shadow-overlay`, latar belakang `ink` 40%. Lebar maksimum 36rem, jarak tepi 16px, tinggi maksimum 90vh dengan gulir di dalam. Fokus terperangkap dan kembali ke pemicu. Modal berisi form tidak ditutup lewat klik latar.

### Toast

Hanya sukses. `success-bg`, teks `success-fg`, radius `control`, `shadow-overlay`. Posisi bawah di atas safe area (tengah di ponsel, kanan mulai 768px). Hilang setelah 5 detik, berhenti saat hover atau fokus, ada tombol tutup, `aria-live="polite"`.

## 3. Kontras (dihitung)

| Pasangan | Rasio |
| --- | --- |
| putih / `primary` | 4,81 |
| `primary-strong` / `page` | 6,19 |
| `ink` / `page` | 16,36 |
| `muted` / `page` | 6,95 |
| `control` / `surface` | 4,76 |
| badge success, info, warning, danger, neutral | 6,81; 6,48; 6,84; 5,91; 9,45 |

Teks `primary` di atas `page` (4,42) dan `control` di atas `line` (disabled) tidak memenuhi 4,5:1. Yang pertama tidak dipakai; kontrol disabled dikecualikan WCAG.

## 4. Urutan penerapan Tahap 14

1. Preflight, `@theme`, Roboto.
2. Button, Input, Card, Badge di `components/ui.tsx`.
3. Toast dan Modal.
4. Ganti kelas `slate-*` dan `blue-*` di halaman.

Menu, Combobox, Listbox, dan Checkbox dibuat di Tahap 15.
