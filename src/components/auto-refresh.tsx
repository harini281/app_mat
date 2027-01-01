"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export function AutoRefresh({ seconds = 4 }: { seconds?: number }) { const r = useRouter(); useEffect(() => { const t = setInterval(() => r.refresh(), seconds * 1000), end = setTimeout(() => clearInterval(t), 300_000); return () => { clearInterval(t); clearTimeout(end); }; }, [r, seconds]); return null; }
export const PrintButton = () => <button type="button" className="btn btn-primary no-print" onClick={() => window.print()}>Print or save as PDF</button>;
