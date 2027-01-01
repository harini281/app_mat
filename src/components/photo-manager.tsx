"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { photoAction, savePrivacy } from "@/actions/profile";
import { ActionForm, Submit } from "./form";

export type Photo = { id: string; is_primary: boolean; status: "pending" | "approved" | "rejected" };
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** Crops and shrinks in the browser, so a 12 MB phone photo uploads quickly even on a slow connection. */
async function crop(src: string, a: Area) {
  const img = await load(src), c = document.createElement("canvas"), k = Math.min(1, 1600 / Math.max(a.width, a.height));
  c.width = Math.round(a.width * k); c.height = Math.round(a.height * k);
  c.getContext("2d")!.drawImage(img, a.x, a.y, a.width, a.height, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error())), "image/jpeg", 0.88));
}
export function PhotoManager({ photos, privacy }: { photos: Photo[]; privacy: string }) {
  const router = useRouter(), input = useRef<HTMLInputElement>(null), dlg = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState<string | null>(null), [pos, setPos] = useState({ x: 0, y: 0 }), [zoom, setZoom] = useState(1), [area, setArea] = useState<Area | null>(null);
  const [replacing, setReplacing] = useState<string | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [pending, start] = useTransition();
  const pick = async (file?: File) => {
    setError(""); if (input.current) input.current.value = ""; if (!file) return;
    const url = URL.createObjectURL(file);
    try { const i = await load(url); if (Math.min(i.width, i.height) < 300) { URL.revokeObjectURL(url); return setError("That photo is too small. Choose one at least 300 pixels wide and tall."); } }
    catch { return setError("That file could not be opened. Use a JPG, PNG or WebP photo."); }
    setSrc(url); setZoom(1); setPos({ x: 0, y: 0 }); dlg.current?.showModal();
  };
  const close = () => { dlg.current?.close(); if (src) URL.revokeObjectURL(src); setSrc(null); setReplacing(null); };
  const act = (id: string, op: string) => { const f = new FormData(); f.set("id", id); f.set("op", op); return photoAction(f); };
  const save = async () => {
    if (!src || !area) return; setBusy(true); setError("");
    try {
      const f = new FormData(); f.set("photo", await crop(src, area), "photo.jpg");
      if (replacing && photos.length >= 8) await act(replacing, "remove");
      const r = await fetch("/api/photos", { method: "POST", body: f }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "The photo could not be saved. Try again.");
      if (replacing && photos.length < 8) await act(replacing, "remove");
      close(); start(() => router.refresh());
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const label = { pending: ["tag-warn", "In review"], approved: ["tag-good", "Approved"], rejected: ["tag-bad", "Not accepted"] } as const;
  return (
    <div>
      <input ref={input} id="photo-input" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Choose a photo" onChange={(e) => pick(e.target.files?.[0])} />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.id} className="panel overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${p.id}?size=thumb`} alt={`Your photo ${i + 1}`} width={600} height={750} className="aspect-[4/5] w-full object-cover" />
            <div className="space-y-2 p-3"><div className="flex flex-wrap gap-1.5">{p.is_primary && <span className="tag tag-wine">Profile photo</span>}<span className={`tag ${label[p.status][0]}`}>{label[p.status][1]}</span></div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">{!p.is_primary && p.status !== "rejected" && <button type="button" className="link min-h-9" disabled={pending} onClick={() => start(() => act(p.id, "primary"))}>Use as profile photo</button>}
                <button type="button" className="link min-h-9" onClick={() => { setReplacing(p.id); input.current?.click(); }}>Replace</button><button type="button" className="link min-h-9" disabled={pending} onClick={() => { if (confirm("Remove this photo?")) start(() => act(p.id, "remove")); }}>Remove</button></div></div>
          </li>))}
        {photos.length < 8 && <li><button type="button" onClick={() => input.current?.click()} className="grid aspect-[4/5] w-full place-items-center rounded-[1.1rem] border-2 border-dashed border-rose/60 bg-ivory p-4 text-center hover:bg-ivory-deep"><span><span aria-hidden="true" className="font-display text-6xl leading-none text-burgundy">+</span><span className="mt-2 block font-semibold text-burgundy">{photos.length ? "Add another photo" : "Add your profile photo"}</span><span className="hint block">JPG, PNG or WebP</span></span></button></li>}
      </ul>
      {error && !src && <p role="alert" className="error mt-3">{error}</p>}
      <p className="hint mt-4">Use a clear, recent photo of your face with no one else in it. Each photo is checked before members can see it.</p>

      <ActionForm action={savePrivacy} className="panel mt-8 p-5 sm:p-6"><input type="hidden" name="only" value="photo" />
        <fieldset><legend className="text-lg font-semibold">Who can see your photos?</legend><div className="mt-3 space-y-3">
          {[["members", "All approved members"], ["accepted", "Only people whose interest I accept, or who accept mine"], ["hidden", "No one for now"]].map(([v, l]) => <label key={v} className="flex gap-3"><input type="radio" name="photo_privacy" value={v} defaultChecked={privacy === v} className="check" />{l}</label>)}</div></fieldset>
        <Submit className="btn btn-line btn-sm mt-4" busy="Saving…">Save photo privacy</Submit></ActionForm>

      <dialog ref={dlg} aria-label="Crop your photo" onCancel={close} className="w-[min(36rem,calc(100vw-1.5rem))] rounded-2xl bg-ivory p-5">
        <h2 className="text-2xl text-burgundy">Position your photo</h2>
        <div className="relative mt-4 h-[min(58svh,26rem)] overflow-hidden rounded-xl bg-night">{src && <Cropper image={src} crop={pos} zoom={zoom} aspect={4 / 5} onCropChange={setPos} onZoomChange={setZoom} onCropComplete={(_, a) => setArea(a)} />}</div>
        <label className="mt-4 block font-semibold">Zoom<input type="range" min={1} max={3} step={0.02} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="mt-1 block w-full accent-burgundy" /></label>
        {error && src && <p role="alert" className="error mt-2">{error}</p>}
        <div className="mt-4 flex gap-3"><button type="button" className="btn btn-primary" disabled={busy || !area} onClick={save}>{busy ? "Uploading…" : "Save photo"}</button><button type="button" className="btn btn-quiet" onClick={close}>Cancel</button></div>
      </dialog>
    </div>
  );
}
