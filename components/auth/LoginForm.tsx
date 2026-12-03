"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormAlert, SubmitButton, TextField } from "./AuthFields";
import { friendlyAuthError, homeFor, safeNext, useAuth } from "./AuthProvider";
import { focusFirstError, isEmail } from "@/lib/auth/validation";

type Errors = Partial<Record<"email" | "password", string>>;

export default function LoginForm() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    const next: Errors = {};
    if (!email.trim()) next.email = "Enter your email address.";
    else if (!isEmail(email)) next.email = "Enter a valid email address.";
    if (!password) next.password = "Enter your password.";
    setErrors(next);
    if (Object.keys(next).length) return focusFirstError(Object.keys(next));

    setLoading(true);
    try {
      const profile = await signIn(email, password, true);
      // go back to the page they were trying to open, otherwise to their own home page
      const next = safeNext(new URLSearchParams(window.location.search).get("next"));
      router.push(next ?? homeFor(profile?.role));
    } catch (err) {
      setFormError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {formError && <FormAlert>{formError}</FormAlert>}

      <TextField
        id="email"
        label="Email address"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setErrors((p) => ({ ...p, email: undefined }));
        }}
        error={errors.email}
      />

      <TextField
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setErrors((p) => ({ ...p, password: undefined }));
        }}
        error={errors.password}
        labelAction={
          <Link href="/forgot-password" className="text-xs font-semibold text-[#0E7C3A] hover:underline">
            Forgot password?
          </Link>
        }
      />

      <SubmitButton loading={loading}>{loading ? "Logging in..." : "Log In"}</SubmitButton>
    </form>
  );
}