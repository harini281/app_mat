"use client";
import { createContext, useActionState, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string>; values?: Record<string, string>; devCode?: string } | null;
const Ctx = createContext<FormState>(null);
export const useFormState = () => useContext(Ctx);
export type Action = (prev: FormState, form: FormData) => Promise<FormState>;

export function Submit({ children, className = "btn btn-primary", busy = "Working…", name, value, formNoValidate }: { children: ReactNode; className?: string; busy?: string; name?: string; value?: string; formNoValidate?: boolean }) {
  const s = useFormStatus();
  const mine = s.pending && (!name || s.data?.get(name) === value);
  return <button type="submit" name={name} value={value} formNoValidate={formNoValidate} disabled={s.pending} className={className}>{mine ? busy : children}</button>;
}
/** Form with server validation, kept values and announced results. Fields read their errors from context. */
export function ActionForm({ action, children, className, resetOnOk, confirm }: { action: Action; children: ReactNode; className?: string; resetOnOk?: boolean; confirm?: string }) {
  const [state, run] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null), clear = useRef(false);
  // React empties a form after its action runs. Cancel that, so nobody loses their answers to a validation error.
  useEffect(() => {
    const f = ref.current!, keep = (e: Event) => { if (!clear.current) e.preventDefault(); };
    f.addEventListener("reset", keep); return () => f.removeEventListener("reset", keep);
  }, []);
  useEffect(() => {
    if (!state) return;
    if (state.ok && resetOnOk) { clear.current = true; ref.current?.reset(); clear.current = false; }
    if (!state.ok && state.errors) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state, resetOnOk]);
  return (
    <form ref={ref} action={run} className={className} noValidate onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      <Ctx value={state}>{children}</Ctx>
      <p role={state && !state.ok ? "alert" : "status"} className={state?.message ? (state.ok ? "mt-3 font-medium text-good" : "error mt-3") : "sr-only"}>{state?.message}</p>
    </form>
  );
}
export function Input({ name, label, hint, type = "text", defaultValue, autoComplete, inputMode, required, placeholder, maxLength }: {
  name: string; label: string; hint?: string; type?: string; defaultValue?: string; autoComplete?: string; inputMode?: "tel" | "numeric" | "email" | "text"; required?: boolean; placeholder?: string; maxLength?: number }) {
  const state = useFormState(), err = state?.errors?.[name], id = `${useId()}-${name}`;
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <input id={id} name={name} type={type === "password" && show ? "text" : type} className={`field ${type === "password" ? "pr-20" : ""}`} defaultValue={state?.values?.[name] ?? defaultValue} autoComplete={autoComplete} inputMode={inputMode} placeholder={placeholder}
          required={required} maxLength={maxLength} aria-invalid={Boolean(err)} aria-describedby={`${hint ? `${id}-h ` : ""}${err ? `${id}-e` : ""}` || undefined} />
        {type === "password" && <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-1 px-3 text-sm font-semibold text-burgundy">{show ? "Hide" : "Show"}</button>}
      </div>
      {hint && <p id={`${id}-h`} className="hint">{hint}</p>}
      {err && <p id={`${id}-e`} className="error">{err}</p>}
    </div>
  );
}
export function Area({ name, label, hint, rows = 4, maxLength, defaultValue }: { name: string; label: string; hint?: string; rows?: number; maxLength?: number; defaultValue?: string }) {
  const state = useFormState(), err = state?.errors?.[name], id = `${useId()}-${name}`;
  return (
    <div><label htmlFor={id} className="label">{label}</label>
      <textarea id={id} name={name} rows={rows} maxLength={maxLength} defaultValue={state?.values?.[name] ?? defaultValue} className="field" aria-invalid={Boolean(err)} aria-describedby={err ? `${id}-e` : hint ? `${id}-h` : undefined} />
      {hint && <p id={`${id}-h`} className="hint">{hint}</p>}{err && <p id={`${id}-e`} className="error">{err}</p>}</div>
  );
}
/** Opens its content in a native dialog, which handles focus and the Escape key. */
export function Modal({ trigger, title, children, className = "btn btn-line btn-sm" }: { trigger: ReactNode; title: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog ref={ref} aria-label={title} className="w-[min(34rem,calc(100vw-2rem))] rounded-2xl bg-ivory p-6 text-left text-charcoal" onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
        <div className="mb-4 flex items-start justify-between gap-4"><h2 className="text-2xl text-burgundy">{title}</h2><button type="button" className="btn-quiet btn btn-sm -mr-2 -mt-1" onClick={() => ref.current?.close()}>Close</button></div>
        {children}
      </dialog>
    </>
  );
}
