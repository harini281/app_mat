/** The brand mark: two linked rings with a heart. `gold` is the version for dark backgrounds. */
export function Mark({ className = "h-9 w-auto", tone = "burgundy" }: { className?: string; tone?: "burgundy" | "gold" }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={tone === "gold" ? "/logo-dark.webp" : "/logo.webp"} alt="" width={720} height={454} className={className} />;
}
