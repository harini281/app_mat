/** Single-series bar chart. One hue, baseline anchored, hover titles, and the numbers in a table below. */
export function DailyBars({ data, label }: { data: { day: string; n: number }[]; label: string }) {
  const max = Math.max(4, ...data.map((d) => d.n)), W = 720, H = 190, w = W / data.length, top = Math.ceil(max / 2) * 2;
  return <figure><svg viewBox={`-30 -8 ${W + 34} ${H + 34}`} className="w-full" role="img" aria-label={label}>{[0, top / 2, top].map((v) => <g key={v}><line x1="0" x2={W} y1={H - (v / top) * H} y2={H - (v / top) * H} stroke="#e6d8c8" /><text x="-8" y={H - (v / top) * H + 4} textAnchor="end" fontSize="12" fill="#6a5c5c">{v}</text></g>)}
    {data.map((d, i) => { const h = (d.n / top) * H, bw = Math.min(w - 2, 18), x = i * w + (w - bw) / 2, r = Math.min(4, h); return <g key={d.day}><title>{`${d.day}: ${d.n}`}</title><rect x={i * w} y="0" width={w} height={H} fill="transparent" />{h > 0 && <path d={`M${x} ${H}V${H - h + r}q0 ${-r} ${r} ${-r}H${x + bw - r}q${r} 0 ${r} ${r}V${H}z`} fill="#8a2a48" />}{i % 7 === 0 && <text x={i * w + w / 2} y={H + 18} textAnchor="middle" fontSize="12" fill="#6a5c5c">{d.day}</text>}</g>; })}</svg>
    <details className="mt-2"><summary className="link list-none text-sm">Show as a table</summary><table className="table mt-2 max-w-xs"><thead><tr><th>Day</th><th>New accounts</th></tr></thead><tbody>{data.filter((d) => d.n).map((d) => <tr key={d.day}><td>{d.day}</td><td className="num">{d.n}</td></tr>)}</tbody></table></details></figure>;
}
export function ShareBars({ data }: { data: { label: string; n: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.n)), sum = data.reduce((a, d) => a + d.n, 0);
  return <dl className="space-y-3">{data.map((d) => <div key={d.label} title={`${d.label}: ${d.n}`}><div className="flex justify-between"><dt>{d.label}</dt><dd className="num font-semibold">{d.n}<span className="font-normal text-muted"> ({sum ? Math.round((d.n / sum) * 100) : 0}%)</span></dd></div><div className="mt-1 h-2.5 rounded-r bg-ivory-deep"><div className="h-full rounded-r bg-[#8a2a48]" style={{ width: `${(d.n / max) * 100}%` }} /></div></div>)}</dl>;
}
