"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Menu, Moon, Sun, X, XCircle } from "lucide-react";
import type { ActionState } from "@/lib/action";

export type Action = (prev: ActionState, data: FormData) => Promise<ActionState>;

const toast = (s: ActionState) => window.dispatchEvent(new CustomEvent("toast", { detail: s }));

export function Toaster() {
  const [items, setItems] = useState<(ActionState & { id: number })[]>([]);
  useEffect(() => {
    let n = 0;
    const add = (e: Event) => {
      const id = ++n;
      setItems((x) => [...x, { ...(e as CustomEvent<ActionState>).detail, id }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 5000);
    };
    window.addEventListener("toast", add);
    return () => window.removeEventListener("toast", add);
  }, []);
  return (
    <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-3 bottom-4 z-50 flex flex-col items-end gap-2">
      {items.map((t) => (
        <div key={t.id} className="card rise pointer-events-auto flex max-w-sm items-start gap-2 p-3 text-sm">
          {t.ok ? <CheckCircle2 className="shrink-0 text-good" size={18} /> : <XCircle className="shrink-0 text-bad" size={18} />}
          {t.message}
        </div>
      ))}
    </div>
  );
}

/** Form bound to a server action: keeps input on errors, shows the result, closes its dialog on success. */
export function ActionForm({ action, children, className = "", submit = "Save", submitClass = "btn-primary", reset, confirm }: {
  action: Action; children?: ReactNode; className?: string; submit?: string | null; submitClass?: string; reset?: boolean; confirm?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.at) return;
    if (!state.detail) toast(state);
    if (state.ok) {
      if (reset) ref.current?.reset();
      if (!state.detail) ref.current?.closest("dialog")?.close();
    }
  }, [state, reset]);
  return (
    <form
      ref={ref}
      action={run}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      {children}
      {state.at && !state.ok && <p role="alert" className="col-span-full rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{state.message}</p>}
      {state.ok && state.detail && (
        <div role="status" className="col-span-full rounded-xl bg-good-soft px-3 py-2 text-sm text-good">
          <p className="font-semibold">{state.message}</p>
          <p className="mt-1 whitespace-pre-line font-mono text-ink">{state.detail}</p>
        </div>
      )}
      {submit !== null && <button className={`${submitClass} col-span-full justify-self-start`} disabled={pending}>{pending ? "Please wait…" : submit}</button>}
    </form>
  );
}

export function Modal({ label, title, children, className = "btn-primary" }: { label: ReactNode; title: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>{label}</button>
      <dialog ref={ref} aria-label={title}>
        <div className="card rise max-h-[85vh] overflow-y-auto border-t-4 border-t-gold p-5 text-left sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl">{title}</h2>
            <button type="button" aria-label="Close" className="rounded-lg p-1.5 hover:bg-surface2" onClick={() => ref.current?.close()}><X size={18} /></button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}

export function Confirm({ action, label, title, text, className = "btn-danger btn-sm" }: { action: Action; label: string; title: string; text: string; className?: string }) {
  return (
    <Modal label={label} title={title} className={className}>
      <p className="mb-4 text-sm text-muted">{text}</p>
      <ActionForm action={action} submit={`Yes, ${label.toLowerCase()}`} submitClass="btn-danger" />
    </Modal>
  );
}

export function ThemeToggle() {
  return (
    <button
      type="button"
      aria-label="Toggle light and dark mode"
      className="rounded-xl p-2 hover:bg-surface2"
      onClick={() => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        localStorage.setItem("theme", next);
      }}
    >
      <Moon size={18} className="dark:hidden" />
      <Sun size={18} className="hidden dark:block" />
    </button>
  );
}

/** Slide-over navigation for small screens; closes when the route changes. */
export function Drawer({ children, label = "Menu" }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div className="lg:hidden">
      <button type="button" aria-label={label} aria-expanded={open} className="rounded-xl p-2 hover:bg-surface2" onClick={() => setOpen(true)}><Menu size={22} /></button>
      {open && (
        <div className="fixed inset-0 z-40 bg-[#060b1c]/60 text-ink backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="rise ml-auto h-dvh w-80 max-w-[85vw] overflow-y-auto bg-surface p-4" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Close menu" className="mb-3 ml-auto block rounded-lg p-2 hover:bg-surface2" onClick={() => setOpen(false)}><X size={20} /></button>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

export function NavLink({ href, children, className, active }: { href: string; children: ReactNode; className: string; active: string }) {
  const path = usePathname();
  const on = path === href || (href.split("/").length > 2 && path.startsWith(`${href}/`));
  // Plain anchor semantics with client navigation handled by Next's Link in the parent.
  return <span data-on={on} className={`${className} ${on ? active : ""}`} aria-current={on ? "page" : undefined}>{children}</span>;
}

export function PrintButton() {
  return <button type="button" className="btn-secondary no-print" onClick={() => window.print()}>Print</button>;
}

/** Sets every select in the surrounding form to one value (bulk attendance). */
export function MarkAll({ value, label }: { value: string; label: string }) {
  return (
    <button type="button" className="btn-secondary btn-sm" onClick={(e) => e.currentTarget.closest("form")?.querySelectorAll<HTMLInputElement>(`input[type=radio][value="${value}"]`).forEach((r) => (r.checked = true))}>
      {label}
    </button>
  );
}
