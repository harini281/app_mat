"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const RingScene = dynamic(() => import("../scene/ring-scene"), { ssr: false });
const WINDOWS = [[0.3, 0.43], [0.45, 0.58], [0.6, 0.72], [0.75, 0.89], [0.93, 2]];

/** Scroll position drives the ring. Without WebGL, or with reduced motion, the same content reads as a normal page. */
export function RingStory({ hero, steps }: { hero: ReactNode; steps: ReactNode[] }) {
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), progress = useRef(0);
  const [mode, setMode] = useState<"wait" | "full" | "lite" | "static">("wait");
  const [live, setLive] = useState(false), [running, setRunning] = useState(true);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gl = false;
    try { gl = Boolean(document.createElement("canvas").getContext("webgl2")); } catch {}
    const weak = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || matchMedia("(pointer: coarse)").matches;
    setMode(still || !gl ? "static" : weak ? "lite" : "full");
  }, []);

  useEffect(() => {
    if (mode !== "full" && mode !== "lite") return;
    const el = root.current!, parts = [...el.querySelectorAll<HTMLElement>("[data-step]")], heroBits = el.querySelector<HTMLElement>("[data-hero]")!;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      progress.current = p;
      parts.forEach((s, i) => s.toggleAttribute("data-on", p >= WINDOWS[i][0] && p < WINDOWS[i][1]));
      const gone = Math.min(1, Math.max(0, (p - 0.06) / 0.08));
      heroBits.style.opacity = String(1 - gone); heroBits.style.visibility = gone === 1 ? "hidden" : "visible";
    };
    const on = () => { raf ||= requestAnimationFrame(read); };
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting), { rootMargin: "10%" });
    const vis = () => setRunning(!document.hidden && el.getBoundingClientRect().bottom > 0);
    io.observe(el); read();
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", on); document.addEventListener("visibilitychange", vis);
    return () => { io.disconnect(); removeEventListener("scroll", on); removeEventListener("resize", on); document.removeEventListener("visibilitychange", vis); cancelAnimationFrame(raf); };
  }, [mode]);

  const lines = useCallback(() => [...(root.current?.querySelectorAll<HTMLElement>(".bleed-line") ?? [])].filter((e) => e.offsetParent !== null), []);
  const ready = useCallback(() => setLive(true), []);
  const canvas = mode === "full" || mode === "lite";

  return (
    <section ref={root} className="story dark-stage" style={{ height: "560svh" }} data-live={live || undefined} data-static={mode === "static" || undefined} aria-label="How matchmaking works">
      <div ref={stage} className="story-stage">
        {canvas && <div className="story-canvas"><RingScene progress={progress} lines={lines} onReady={ready} lite={mode === "lite"} running={running} /></div>}
        <div data-hero className="hero-frame absolute inset-0">{hero}</div>
        {steps.map((s, i) => <div key={i} data-step className="story-step">{s}</div>)}
      </div>
    </section>
  );
}
