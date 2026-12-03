"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { collection, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { FormAlert, SubmitButton } from "@/components/auth/AuthFields";
import { useAuth } from "@/components/auth/AuthProvider";
import { db } from "@/lib/firebase/client";
import { isEmail, isGhanaPhone } from "@/lib/auth/validation";

const SUBURBS = [
  "Accra Central", "Adabraka", "Adenta", "Airport Residential", "Ashaiman", "Ashaley Botwe",
  "Ashongman", "Dansoman", "Dome", "East Legon", "Gbawe", "Haatso", "Kaneshie",
  "Kasoa", "Klagon", "Labadi", "Lashibi", "Madina", "McCarthy Hill", "Nungua",
  "Osu", "Spintex", "Tema", "Teshie", "Weija", "Other",
];

const fieldClass = "block w-full rounded-lg border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-[#0E7C3A] focus:ring-2 focus:ring-[#0E7C3A]/20";

type Values = { firstName: string; lastName: string; phone: string; email: string; suburb: string; otherSuburb: string };
type Errors = Partial<Record<keyof Values, string>>;

export default function JoinSection() {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const [values, setValues] = useState<Values>({
    firstName: profile?.firstName ?? "", lastName: profile?.lastName ?? "",
    phone: profile?.phone ?? "", email: profile?.email ?? user?.email ?? "", suburb: "", otherSuburb: "",
  });
  const [showForm, setShowForm] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setValues((current) => ({
      ...current,
      firstName: current.firstName || profile.firstName,
      lastName: current.lastName || profile.lastName,
      phone: current.phone || profile.phone,
      email: current.email || profile.email || user?.email || "",
    }));
  }, [profile?.firstName, profile?.lastName, profile?.phone, profile?.email, user?.email]);

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const next: Errors = {};
    if (values.firstName.trim().length < 2) next.firstName = "Enter your first name.";
    if (values.lastName.trim().length < 2) next.lastName = "Enter your last name.";
    if (!isGhanaPhone(values.phone)) next.phone = "Enter a valid Ghana phone number.";
    if (!isEmail(values.email)) next.email = "Enter a valid email address.";
    if (!values.suburb) next.suburb = "Choose the area you live in.";
    if (values.suburb === "Other" && values.otherSuburb.trim().length < 2) next.otherSuburb = "Enter your area or suburb.";
    setErrors(next);
    if (Object.keys(next).length) return;
    if (!user || !profile) {
      router.push(`/login?next=${encodeURIComponent("/join")}`);
      return;
    }
    if (profile.role === "cleaner") {
      setFormError("Your account is already part of the getFitaa cleaning crew.");
      return;
    }

    setLoading(true);
    try {
      const applicationRef = doc(db, "cleanerApplications", user.uid);
      // Generate a unique admin notification ID before the transaction so the
      // application and its notification are committed together.
      const notificationRef = doc(collection(db, "adminNotifications"));
      const area = values.suburb === "Other" ? values.otherSuburb.trim() : values.suburb;
      await runTransaction(db, async (tx) => {
        const existing = await tx.get(applicationRef);
        if (existing.exists()) {
          const data = existing.data();
          if (data.status === "pending") throw new Error("Your cleaner application is already under review. You can check its status from your profile.");
          if (data.status === "approved") throw new Error("Your cleaner application has already been approved.");
          const appliedAt = data.appliedAt?.toDate?.() as Date | undefined;
          const unlockAt = appliedAt ? new Date(appliedAt.getTime() + 14 * 24 * 60 * 60 * 1000) : null;
          if (unlockAt && Date.now() < unlockAt.getTime()) {
            throw new Error(`You can reapply on ${unlockAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`);
          }
        }
        const fullName = `${values.firstName.trim()} ${values.lastName.trim()}`;
        tx.set(applicationRef, {
          uid: user.uid,
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          fullName,
          phone: values.phone.trim(),
          email: values.email.trim().toLowerCase(),
          area,
          role: "cleaner",
          status: "pending",
          appliedAt: serverTimestamp(),
          declineNote: "",
          updatedAt: serverTimestamp(),
        });

        tx.set(notificationRef, {
          type: "cleaner_application",
          title: "New cleaner application",
          message: `${fullName} has applied to join the getFitaa cleaning crew.`,
          applicantUid: user.uid,
          applicationId: user.uid,
          applicantName: fullName,
          applicantEmail: values.email.trim().toLowerCase(),
          applicantPhone: values.phone.trim(),
          area,
          status: "unread",
          isRead: false,
          createdAt: serverTimestamp(),
          readAt: null,
          link: `/admin/applications?applicationId=${encodeURIComponent(user.uid)}`,
        });
      });
      setDone(true);
    } catch (err) {
      console.error("Cleaner application submission failed:", err);
      setFormError(err instanceof Error ? err.message : "We couldn't submit your application. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (authLoading) {
    return <section id="apply" className="bg-white px-4 py-14 text-center text-sm text-neutral-600">Checking your sign-in status…</section>;
  }

  if (!user || !profile) {
    return (
      <section id="apply" className="bg-white px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-2xl rounded-2xl border border-neutral-200 bg-[#F7FCF7] p-8 text-center sm:p-10">
          <h2 className="text-2xl font-extrabold text-neutral-900">Apply to join the cleaning crew</h2>
          <p className="mt-3 text-sm leading-6 text-neutral-600">Please sign in to your getFitaa account before applying. This lets you track your application and receive your hiring decision on your profile.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={`/login?next=${encodeURIComponent("/join")}`} className="rounded-lg bg-[#0E7C3A] px-5 py-3 text-sm font-bold text-white hover:bg-[#0B6430]">Sign in to apply</Link>
            <Link href={`/signup?next=${encodeURIComponent("/join")}`} className="rounded-lg border border-neutral-300 bg-white px-5 py-3 text-sm font-bold text-neutral-800 hover:border-[#0E7C3A]">Create account</Link>
          </div>
        </div>
      </section>
    );
  }

  if (profile.role === "cleaner") {
    return (
      <section id="apply" className="bg-white px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-2xl rounded-2xl bg-[#E3F4E8] p-8 text-center">
          <h2 className="text-2xl font-extrabold text-[#0B3D22]">You’re already part of the getFitaa cleaning crew</h2>
          <p className="mt-3 text-sm text-neutral-700">Your cleaner profile and jobs are available from your cleaner dashboard.</p>
          <Link href="/cleaner/profile" className="mt-5 inline-flex rounded-lg bg-[#0E7C3A] px-5 py-3 text-sm font-bold text-white">Open cleaner dashboard</Link>
        </div>
      </section>
    );
  }

  if (done) {
    return (
      <section id="apply" className="bg-white px-4 py-12 sm:px-6 sm:py-16">
        <div role="status" className="mx-auto max-w-2xl rounded-2xl bg-[#E3F4E8] px-6 py-12 text-center sm:px-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0E7C3A] text-2xl font-bold text-white">✓</span>
          <h2 className="mt-5 text-2xl font-extrabold text-[#0B3D22]">Application submitted</h2>
          <p className="mt-3 text-sm leading-6 text-neutral-700">Your cleaner application is now pending approval. You can check your hiring status from your getFitaa profile.</p>
          <Link href="/profile" className="mt-6 inline-flex rounded-lg bg-[#0E7C3A] px-5 py-3 text-sm font-bold text-white hover:bg-[#0B6430]">View application status</Link>
        </div>
      </section>
    );
  }

  return (
    <section id="apply" aria-labelledby="apply-heading" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <p className="text-sm font-bold uppercase tracking-wide text-[#0E7C3A]">Cleaner application</p>
          <h2 id="apply-heading" className="mt-2 text-2xl font-extrabold text-neutral-900 sm:text-3xl">Join the getFitaa cleaning crew</h2>
          <p className="mt-3 text-sm leading-6 text-neutral-600">Your account details will be filled in automatically. You only need to tell us your location.</p>
        </div>
        {formError && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</div>}
        {!showForm ? (
          <div className="rounded-2xl border border-neutral-200 bg-[#F7FCF7] p-6 text-center sm:p-8">
            <p className="text-sm leading-6 text-neutral-600">We’ll use the name, email address and phone number saved in your getFitaa account so your application details stay consistent.</p>
            <button type="button" onClick={() => setShowForm(true)} className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#0E7C3A] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#0B6430]">Fill Application Form</button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-2xl border border-neutral-200 bg-[#F7FCF7] p-5 sm:p-8">
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label htmlFor="join-firstName" className="mb-1.5 block text-sm font-semibold text-neutral-800">First name</label><input id="join-firstName" value={values.firstName} readOnly aria-readonly="true" className={`${fieldClass} cursor-not-allowed bg-neutral-100 text-neutral-600`} />{errors.firstName && <p className="mt-1 text-xs text-red-600">{errors.firstName}</p>}</div>
              <div><label htmlFor="join-lastName" className="mb-1.5 block text-sm font-semibold text-neutral-800">Last name</label><input id="join-lastName" value={values.lastName} readOnly aria-readonly="true" className={`${fieldClass} cursor-not-allowed bg-neutral-100 text-neutral-600`} />{errors.lastName && <p className="mt-1 text-xs text-red-600">{errors.lastName}</p>}</div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label htmlFor="join-phone" className="mb-1.5 block text-sm font-semibold text-neutral-800">Phone number</label><input id="join-phone" type="tel" value={values.phone} readOnly aria-readonly="true" className={`${fieldClass} cursor-not-allowed bg-neutral-100 text-neutral-600`} />{errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}</div>
              <div><label htmlFor="join-email" className="mb-1.5 block text-sm font-semibold text-neutral-800">Email address</label><input id="join-email" type="email" value={values.email} readOnly aria-readonly="true" className={`${fieldClass} cursor-not-allowed bg-neutral-100 text-neutral-600`} />{errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}</div>
            </div>
            <div><label htmlFor="join-suburb" className="mb-1.5 block text-sm font-semibold text-neutral-800">Where do you stay?</label><select id="join-suburb" value={values.suburb} onChange={(e) => set("suburb", e.target.value)} className={fieldClass} aria-invalid={!!errors.suburb}><option value="">Select your area or suburb</option>{SUBURBS.map((s) => <option key={s} value={s}>{s}</option>)}</select>{errors.suburb && <p className="mt-1 text-xs text-red-600">{errors.suburb}</p>}</div>
            {values.suburb === "Other" && <div><label htmlFor="join-otherSuburb" className="mb-1.5 block text-sm font-semibold text-neutral-800">Enter your area</label><input id="join-otherSuburb" value={values.otherSuburb} onChange={(e) => set("otherSuburb", e.target.value)} className={fieldClass} aria-invalid={!!errors.otherSuburb} />{errors.otherSuburb && <p className="mt-1 text-xs text-red-600">{errors.otherSuburb}</p>}</div>}
            <p className="text-xs leading-5 text-neutral-500">By submitting, you allow getFitaa to use your account details and location to process this cleaner application. See our <Link href="/privacy" className="font-semibold text-[#0E7C3A] underline">Privacy Policy</Link> and <Link href="/terms" className="font-semibold text-[#0E7C3A] underline">Terms</Link>.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => { setShowForm(false); setFormError(""); }} className="rounded-lg border border-neutral-300 bg-white px-5 py-3 text-sm font-bold text-neutral-800 hover:border-[#0E7C3A]">Back</button>
              <div className="flex-1"><SubmitButton loading={loading}>{loading ? "Submitting application…" : "Submit cleaner application"}</SubmitButton></div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
