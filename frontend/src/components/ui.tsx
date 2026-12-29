import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type PropsWithChildren,
  type SelectHTMLAttributes,
  type ComponentPropsWithRef,
} from "react";

type ButtonVariant = "primary" | "secondary" | "danger";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500",
  secondary: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-blue-500",
  danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex min-h-11 items-center justify-center rounded-md px-4 py-2 text-sm font-semibold transition-colors md:min-h-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${buttonVariants[variant]} ${className}`}
    />
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function Input({ label, error, id, className = "", ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`w-full rounded-md border px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 ${error ? "border-red-500 focus:ring-red-200" : "border-slate-300 focus:border-blue-500 focus:ring-blue-100"} ${className}`}
      />
      {error && <p id={errorId} className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
}

export function Select({
  label,
  error,
  id,
  className = "",
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;

  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={selectId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <select
        {...props}
        id={selectId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 ${error ? "border-red-500 focus:ring-red-200" : "border-slate-300 focus:border-blue-500 focus:ring-blue-100"} ${className}`}
      >
        {children}
      </select>
      {error && <p id={errorId} className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: PropsWithChildren<{ className?: string }>) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-6 shadow-sm ${className}`}>
      {children}
    </section>
  );
}

export function Spinner({ label = "Memuat..." }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-8 text-slate-600">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600 motion-reduce:animate-none" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </div>
  );
}

type BadgeTone = "neutral" | "success" | "warning" | "danger";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700",
  success: "bg-green-100 text-green-800",
  warning: "bg-amber-100 text-amber-800",
  danger: "bg-red-100 text-red-800",
};

export function Badge({
  children,
  tone = "neutral",
}: PropsWithChildren<{ tone?: BadgeTone }>) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

export function Table({
  children,
  className = "",
}: PropsWithChildren<{ className?: string }>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className={`w-full border-collapse text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_th]:px-3 [&_th]:py-3 [&_th]:text-left [&_th]:font-semibold [&_thead]:bg-slate-50 [&_thead]:text-xs [&_thead]:uppercase [&_thead]:text-slate-600 [&_tbody_tr]:border-t [&_tbody_tr]:border-slate-200 ${className}`}>
        {children}
      </table>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  children,
}: PropsWithChildren<{ title: string; description: string }>) {
  return (
    <section className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}

const TOAST_MS = 5000;

export function Toast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  const [paused, setPaused] = useState(false);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => dismissRef.current(), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [message, paused]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:justify-end">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-4 rounded-md border border-green-200 bg-green-50 py-1 pl-4 pr-1 text-sm text-green-800 shadow-lg"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <span>{message}</span>
        <button
          type="button"
          className="min-h-11 min-w-11 rounded-md border-0 bg-transparent text-lg font-semibold text-green-800 hover:bg-green-100"
          aria-label="Tutup pemberitahuan"
          onClick={onDismiss}
        >
          ×
        </button>
      </div>
    </div>
  );
}

/** Penanda muat ulang yang tidak menggeser isi halaman. */
export function RefreshIndicator({ active }: { active: boolean }) {
  return (
    <p role="status" className="pointer-events-none fixed right-4 top-4 z-40 m-0">
      {active && (
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600 shadow">
          Memperbarui...
        </span>
      )}
    </p>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  label = "Paginasi",
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  label?: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-3">
      <Button
        variant="secondary"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Sebelumnya
      </Button>
      <span className="text-sm text-slate-600">Halaman {page} dari {totalPages}</span>
      <Button
        variant="secondary"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Berikutnya
      </Button>
    </nav>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: PropsWithChildren<{
  open: boolean;
  title: string;
  onClose: () => void;
}>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-xl border-0 bg-transparent p-0 backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Modal berisi isian tidak ditutup lewat latar, agar ketikan tidak hilang.
        if (event.target === event.currentTarget && !event.currentTarget.querySelector("input, select, textarea")) {
          onClose();
        }
      }}
    >
      <section className="rounded-xl bg-white p-6 shadow-xl">
        <header className="mb-5 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold text-slate-900">{title}</h2>
          <Button variant="secondary" onClick={onClose}>Tutup</Button>
        </header>
        {children}
      </section>
    </dialog>
  );
}

interface TextareaProps extends ComponentPropsWithRef<"textarea"> {
  label: string;
  error?: string;
}

export function Textarea({ label, error, id, className = "", ...props }: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const errorId = `${textareaId}-error`;

  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={textareaId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        {...props}
        id={textareaId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`w-full rounded-md border px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 ${error ? "border-red-500 focus:ring-red-200" : "border-slate-300 focus:border-blue-500 focus:ring-blue-100"} ${className}`}
      />
      {error && <p id={errorId} className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  confirmLabel,
  busyLabel,
  busy = false,
  error,
  variant = "danger",
  onConfirm,
  onClose,
  children,
}: PropsWithChildren<{
  open: boolean;
  title: string;
  confirmLabel: string;
  busyLabel: string;
  busy?: boolean;
  error?: string;
  variant?: ButtonVariant;
  onConfirm: () => void;
  onClose: () => void;
}>) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="grid gap-4">
        <div className="text-sm leading-6 text-slate-700">{children}</div>
        {error && <ErrorBox message={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={onClose}>Batal</Button>
          <Button variant={variant} disabled={busy} onClick={onConfirm}>
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}