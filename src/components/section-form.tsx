"use client";
import { useId, useState } from "react";
import { saveSection } from "@/actions/profile";
import { ageFrom } from "@/lib/format";
import type { Field, SectionKey } from "@/lib/sections";
import { ActionForm, Submit, useFormState, type Action } from "./form";

type V = string | string[] | number | null | undefined;
function One({ f, value }: { f: Field; value: V }) {
  const s = useFormState(), err = s?.errors?.[f.name], id = `${useId()}-${f.name}`;
  const [dob, setDob] = useState(f.type === "date" ? String(value ?? "") : "");
  const by = `${f.hint ? `${id}-h ` : ""}${err ? `${id}-e` : ""}` || undefined, common = { id, name: f.name, className: "field", "aria-invalid": Boolean(err), "aria-describedby": by, "aria-required": f.required };
  const def = value === null || value === undefined ? "" : Array.isArray(value) ? "" : String(value);
  const label = <>{f.label}{!f.required && f.type !== "chips" && !f.hint?.startsWith("Optional") && <span className="font-normal text-muted"> (optional)</span>}</>;
  const foot = <>{f.hint && <p id={`${id}-h`} className="hint">{f.hint}</p>}{err && <p id={`${id}-e`} className="error">{err}</p>}</>;
  if (f.type === "chips") {
    const on = new Set((value as string[]) ?? []);
    return <fieldset className="sm:col-span-2" aria-describedby={by}><legend className="label">{f.label}{!f.required && <span className="font-normal text-muted"> (optional)</span>}</legend>
      <div className="flex flex-wrap gap-2">{f.options!.map((o) => <label key={o.value} className="chip"><input type="checkbox" name={f.name} value={o.value} defaultChecked={on.has(o.value)} className="sr-only" aria-invalid={Boolean(err)} />{o.label}</label>)}</div>{foot}</fieldset>;
  }
  return (
    <div className={f.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="label">{label}</label>
      {f.type === "select" ? <select {...common} defaultValue={def}><option value="">Choose</option>{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : f.type === "textarea" ? <textarea {...common} rows={4} maxLength={f.max} defaultValue={def} />
        : f.type === "date" ? <input {...common} type="date" defaultValue={def} max={new Date().toISOString().slice(0, 10)} autoComplete="bday" onChange={(e) => setDob(e.target.value)} />
        : f.type === "suggest" ? <><input {...common} list={`${id}-l`} defaultValue={def} maxLength={f.max} /><datalist id={`${id}-l`}>{f.options!.map((o) => <option key={o.value} value={o.value} />)}</datalist></>
        : <input {...common} type="text" inputMode={f.type === "number" ? "numeric" : undefined} maxLength={f.max} defaultValue={f.type === "number" && def ? String(Number(def)) : def} />}
      {f.type === "date" && dob && !Number.isNaN(Date.parse(dob)) && <p className="mt-1 font-medium" role="status">Age {ageFrom(dob)}</p>}
      {foot}
    </div>
  );
}
export function SectionForm({ section, fields, values, mode, back, action = saveSection, profile }: { section: SectionKey; fields: Field[]; values: Record<string, V>; mode: "wizard" | "edit"; back?: boolean; action?: Action; profile?: string }) {
  return (
    <ActionForm action={action}>
      {profile && <input type="hidden" name="profile" value={profile} />}
      <input type="hidden" name="section" value={section} />{back && <input type="hidden" name="back" value="review" />}
      <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">{fields.map((f) => <One key={f.name} f={f} value={values[f.name]} />)}</div>
      {profile && <div className="mt-6"><label htmlFor={`edit-reason-${section}`} className="label">Reason for this change</label><input id={`edit-reason-${section}`} name="reason" maxLength={300} className="field" /><p className="hint">Kept in the activity log with the old and new values.</p></div>}
      <div className="mt-9 flex flex-wrap gap-3">
        {mode === "wizard" ? <><Submit name="intent" value="continue" busy="Saving…" className="btn btn-primary px-7">{back ? "Save and return to review" : "Save and continue"}</Submit><Submit name="intent" value="draft" busy="Saving…" className="btn btn-line">Save draft and finish later</Submit></>
          : <Submit name="intent" value="edit" busy="Saving…">Save changes</Submit>}
      </div>
    </ActionForm>
  );
}
