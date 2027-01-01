"use client";
import { Input, useFormState } from "./form";
export function RegisterFields() {
  const s = useFormState();
  return (
    <>
      <Input name="full_name" label="Full name" autoComplete="name" maxLength={100} hint="You choose later how your name appears to others." />
      <Input name="email" label="Email" type="email" autoComplete="email" />
      <Input name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="077 123 4567" />
      <Input name="whatsapp" label="WhatsApp number, if different" type="tel" inputMode="tel" />
      <Input name="password" label="Password" type="password" autoComplete="new-password" hint="At least 10 characters" />
      <label className="flex gap-3"><input type="checkbox" name="whatsapp_consent" className="check" /><span>Send me profile, interest and membership updates on WhatsApp. I can turn this off at any time.</span></label>
      <div><label className="flex gap-3"><input type="checkbox" name="adult" className="check" aria-invalid={Boolean(s?.errors?.adult)} aria-describedby="adult-e" /><span>I am 18 or older and I agree to the <a href="/terms" target="_blank" className="link">terms</a> and <a href="/privacy" target="_blank" className="link">privacy policy</a>.</span></label>
        {s?.errors?.adult && <p id="adult-e" className="error">{s.errors.adult}</p>}</div>
    </>
  );
}
