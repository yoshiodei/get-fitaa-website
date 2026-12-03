"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth, friendlyAuthError } from "@/components/auth/AuthProvider";
import { SubmitButton, TextField } from "@/components/auth/AuthFields";
import { focusFirstError, isGhanaPhone } from "@/lib/auth/validation";
import { useToast } from "@/components/toast/ToastProvider";
import { isLocked, lockedUntil, updateDetails } from "@/lib/firebase/account";
import LockNotice from "./LockNotice";
import { SectionCard } from "./Ui";

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

type Errors = Partial<Record<"firstName" | "lastName" | "phone", string>>;

export default function ProfileDetails() {
  const { profile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [values, setValues] = useState({ firstName: "", lastName: "", phone: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // fill the form from the signed-in person's Firebase profile
  useEffect(() => {
    if (profile) setValues({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone });
  }, [profile]);

  // locked for a week after the account was created or the details were last changed
  const until = lockedUntil(profile?.detailsUpdatedAt ?? profile?.createdAt);
  const locked = isLocked(until);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setErrors((p) => ({ ...p, [key]: undefined }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (locked) return;
    const next: Errors = {};
    if (!values.firstName.trim()) next.firstName = "Enter your first name.";
    if (!values.lastName.trim()) next.lastName = "Enter your last name.";
    if (!isGhanaPhone(values.phone)) next.phone = "Use a valid number, e.g. 024 123 4567 or +233 24 123 4567.";
    setErrors(next);
    if (Object.keys(next).length) return focusFirstError(Object.keys(next));

    setSaving(true);
    try {
      await updateDetails(values);
      await refreshProfile();
      showToast("Your details have been updated. You can change them again in 7 days.", { type: "success" });
    } catch (err) {
      showToast(friendlyAuthError(err), { type: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard title="Personal details" description="Update your name and phone number.">
      {locked && until && <div className="mb-5"><LockNotice until={until} what="details" /></div>}

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField id="firstName" label="First name" autoComplete="given-name" value={values.firstName} onChange={set("firstName")} error={errors.firstName} />
          <TextField id="lastName" label="Last name" autoComplete="family-name" value={values.lastName} onChange={set("lastName")} error={errors.lastName} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField id="email" label="Email address" type="email" value={profile?.email ?? ""} onChange={() => {}} hint="Your email is your login and can't be changed here." />
          <TextField id="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" value={values.phone} onChange={set("phone")} error={errors.phone} />
        </div>

        {!locked && <p className="text-xs text-neutral-500">After you save, your details are locked for 7 days.</p>}
        <div className="sm:max-w-[220px]">
          <SubmitButton loading={saving}>{saving ? "Saving..." : "Save changes"}</SubmitButton>
        </div>
      </form>
    </SectionCard>
  );
}