"use client";

import { useState, type ChangeEvent } from "react";
import { Notice, SectionCard, inputClass } from "@/components/profile/Ui";
import { DOCS, type Doc } from "./data";
import { Badge, ic } from "./Shared";

const TYPES = ["Ghana Card (national ID)", "Background check", "Cleaning certification", "First aid certificate", "Other"];

export default function Documents() {
  const [docs, setDocs] = useState<Doc[]>(DOCS);
  const [type, setType] = useState(TYPES[3]);
  const [error, setError] = useState("");
  const [uploaded, setUploaded] = useState("");

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setError("");
    setUploaded("");
    if (!file) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return setError("Upload a PDF, JPG or PNG file.");
    if (file.size > 5 * 1024 * 1024) return setError("File must be smaller than 5 MB.");

    // TODO: upload the file to your storage and save a record through your API
    setDocs((l) => [{ id: `d${Date.now()}`, name: type, status: "Pending review", detail: `Uploaded ${file.name}` }, ...l.filter((d) => !(d.name === type && d.status === "Pending review"))]);
    setUploaded(`${file.name} was uploaded and is waiting for review.`);
    e.target.value = "";
  }

  return (
    <SectionCard title="Documents & certifications" description="Keep your documents up to date so you can keep receiving jobs.">
      <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E3F4E8] text-[#0E7C3A]">
              <svg {...ic}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" /><path d="M14 3v5h5M9 14l2 2 4-4" /></svg>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-neutral-900">{d.name}</p>
              <p className="text-xs text-neutral-500">{d.detail}</p>
            </div>
            <Badge>{d.status}</Badge>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-xl bg-[#F7FCF7] p-4 sm:p-5">
        <h3 className="text-sm font-bold text-neutral-900">Upload a document</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="doc-type" className="mb-1.5 block text-sm font-semibold text-neutral-800">Document type</label>
            <select id="doc-type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="doc-file" className="mb-1.5 block text-sm font-semibold text-neutral-800">File <span className="font-normal text-neutral-500">(PDF, JPG or PNG, up to 5 MB)</span></label>
            <input id="doc-file" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={onFile} className="block w-full cursor-pointer rounded-lg border border-neutral-300 bg-white text-sm text-neutral-700 file:mr-4 file:cursor-pointer file:border-0 file:bg-[#E3F4E8] file:px-4 file:py-3 file:text-sm file:font-semibold file:text-[#0B3D22] hover:file:bg-[#D9F7D5]" />
          </div>
        </div>
        {error && <p className="mt-3 text-xs font-medium text-red-600">{error}</p>}
        {uploaded && <div className="mt-3"><Notice>{uploaded}</Notice></div>}
      </div>
    </SectionCard>
  );
}