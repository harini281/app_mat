"use client";
import { useFormState } from "./form";
export function ConsentBoxes() {
  const e = useFormState()?.errors;
  const Box = ({ name, children }: { name: string; children: React.ReactNode }) => <div><label className="flex gap-3"><input type="checkbox" name={name} className="check" aria-invalid={Boolean(e?.[name])} /><span>{children}</span></label>{e?.[name] && <p className="error ml-9">{e[name]}</p>}</div>;
  return <div className="space-y-4">
    <Box name="privacy">I agree that approved members can see this profile, including my religion and any other sensitive details I chose to add, following my privacy settings. <a className="link" href="/privacy" target="_blank">Read the privacy policy</a></Box>
    <Box name="terms">Everything here is true, it is my own profile, and I accept the <a className="link" href="/terms" target="_blank">terms and conditions</a>.</Box></div>;
}
