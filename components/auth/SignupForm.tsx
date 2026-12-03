"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormAlert, SubmitButton, TextField } from "./AuthFields";
import { friendlyAuthError, homeFor, safeNext, useAuth } from "./AuthProvider";
import { focusFirstError, isEmail, isGhanaPhone } from "@/lib/auth/validation";

const FIELDS = ["firstName", "lastName", "email", "phone", "password", "confirm", "terms"] as const;
type Field = (typeof FIELDS)[number];
type Errors = Partial<Record<Field, string>>;

export default function SignupForm() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [values, setValues] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", confirm: "" });
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const set =
    (key: keyof typeof values) => (e: { target: { value: string } }) => {
      setValues((v) => ({ ...v, [key]: e.target.value }));
      setErrors((p) => ({ ...p, [key]: undefined }));
    };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    const next: Errors = {};
    if (!values.firstName.trim()) next.firstName = "Enter your first name.";
    if (!values.lastName.trim()) next.lastName = "Enter your last name.";
    if (!values.email.trim()) next.email = "Enter your email address.";
    else if (!isEmail(values.email)) next.email = "Enter a valid email address.";
    if (!values.phone.trim()) next.phone = "Enter your phone number.";
    else if (!isGhanaPhone(values.phone)) next.phone = "Use a valid number, e.g. 024 123 4567 or +233 24 123 4567.";
    if (values.password.length < 8) next.password = "Password must be at least 8 characters.";
    if (values.confirm !== values.password) next.confirm = "Passwords do not match.";
    if (!terms) next.terms = "Please accept the terms to continue.";
    setErrors(next);
    if (Object.keys(next).length) return focusFirstError(Object.keys(next));

    setLoading(true);
    try {
      await signUp({ firstName: values.firstName, lastName: values.lastName, email: values.email, phone: values.phone, password: values.password });
      const next = safeNext(new URLSearchParams(window.location.search).get("next"));
      router.push(next ?? homeFor("customer"));
    } catch (err) {
      setFormError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {formError && <FormAlert>{formError}</FormAlert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField id="firstName" label="First name" autoComplete="given-name" placeholder="Ama"
          value={values.firstName} onChange={set("firstName")} error={errors.firstName} />
        <TextField id="lastName" label="Last name" autoComplete="family-name" placeholder="Serwaa"
          value={values.lastName} onChange={set("lastName")} error={errors.lastName} />
      </div>

      <TextField id="email" label="Email address" type="email" inputMode="email" autoComplete="email"
        placeholder="you@example.com" value={values.email} onChange={set("email")} error={errors.email} />

      <TextField id="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel"
        placeholder="024 123 4567" value={values.phone} onChange={set("phone")} error={errors.phone} />

      <TextField id="password" label="Password" type="password" autoComplete="new-password"
        placeholder="At least 8 characters" hint="Use at least 8 characters."
        value={values.password} onChange={set("password")} error={errors.password} />

      <TextField id="confirm" label="Confirm password" type="password" autoComplete="new-password"
        placeholder="Re-enter your password" value={values.confirm} onChange={set("confirm")} error={errors.confirm} />

      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-neutral-700">
          <input
            id="terms"
            type="checkbox"
            checked={terms}
            onChange={(e) => {
              setTerms(e.target.checked);
              setErrors((p) => ({ ...p, terms: undefined }));
            }}
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={errors.terms ? "terms-error" : undefined}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-neutral-300 accent-[#0E7C3A]"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="font-semibold text-[#0E7C3A] hover:underline">Terms of Service</Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-semibold text-[#0E7C3A] hover:underline">Privacy Policy</Link>.
          </span>
        </label>
        {errors.terms && (
          <p id="terms-error" className="mt-1.5 text-xs font-medium text-red-600">{errors.terms}</p>
        )}
      </div>

      <SubmitButton loading={loading}>{loading ? "Creating account..." : "Create Account"}</SubmitButton>
    </form>
  );
}