// "use client";

// import { useEffect, useState } from "react";
// import { friendlyAuthError, useAuth } from "@/components/auth/AuthProvider";
// import { useToast } from "@/components/toast/ToastProvider";
// import { savePreferences } from "@/lib/firebase/account";
// import { SectionCard, primaryBtn } from "./Ui";

// export const PREFERENCE_OPTIONS = [
//   "Eco-friendly products",
//   "Fragrance-free",
//   "Pet friendly",
//   "Weekend mornings",
//   "Same cleaner each time",
//   "Text reminders",
// ];

// export default function Preferences() {
//   const { profile, refreshProfile } = useAuth();
//   const { showToast } = useToast();
//   const [selected, setSelected] = useState<string[]>([]);
//   const [saving, setSaving] = useState(false);
//   const [dirty, setDirty] = useState(false);

//   useEffect(() => {
//     if (profile) {
//       setSelected(profile.preferences);
//       setDirty(false);
//     }
//   }, [profile]);

//   const toggle = (p: string) => {
//     setSelected((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));
//     setDirty(true);
//   };

//   async function save() {
//     setSaving(true);
//     try {
//       await savePreferences(selected);
//       await refreshProfile();
//       showToast("Your cleaning preferences have been saved.", { type: "success" });
//     } catch (err) {
//       showToast(friendlyAuthError(err), { type: "error" });
//     } finally {
//       setSaving(false);
//     }
//   }

//   return (
//     <SectionCard title="Cleaning preferences" description="Tell us how you like your home cleaned.">
//       <div className="flex flex-wrap gap-2.5">
//         {PREFERENCE_OPTIONS.map((p) => {
//           const on = selected.includes(p);
//           return (
//             <label key={p}>
//               <input type="checkbox" checked={on} onChange={() => toggle(p)} className="peer sr-only" />
//               <span className={`block cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0E7C3A] peer-focus-visible:ring-offset-2 ${on ? "border-[#0E7C3A] bg-[#0E7C3A]" : "border-neutral-300 bg-white hover:border-[#0E7C3A]"}`}>
//                 <span className={on ? "text-white" : "text-neutral-700"}>{p}</span>
//               </span>
//             </label>
//           );
//         })}
//       </div>
//       <button type="button" onClick={save} disabled={saving || !dirty} className={`${primaryBtn} mt-6`}>
//         <span className="text-white">{saving ? "Saving..." : "Save preferences"}</span>
//       </button>
//     </SectionCard>
//   );
// }