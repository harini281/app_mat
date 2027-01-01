"use client";
import { useRef, type ReactNode } from "react";
/** Turns gently towards the pointer. Does nothing on touch screens or with reduced motion. */
export function Tilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = ref.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    ref.current!.style.transform = `perspective(900px) rotateX(${-y * 9}deg) rotateY(${x * 11}deg)`;
  };
  return <div ref={ref} className={`tilt ${className}`} onPointerMove={move} onPointerLeave={() => { ref.current!.style.transform = ""; }}>{children}</div>;
}
