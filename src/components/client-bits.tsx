"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, X, Download } from "lucide-react";
import { revealPassport } from "@/app/actions/applicants";

export function PassportReveal({ applicantId, masked, canReveal }: { applicantId: string; masked: string; canReveal: boolean }) {
  const [value, setValue] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-mono tracking-wide">{value ?? masked}</span>
      {canReveal && masked !== "—" && (
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[0.68rem] font-semibold text-indigo-700 hover:bg-indigo-100"
          disabled={pending}
          onClick={() => {
            if (value) return setValue(null);
            start(async () => {
              const r = await revealPassport(applicantId);
              if (r.error) setErr(r.error);
              else setValue(r.value || "—");
            });
          }}
        >
          {value ? <EyeOff size={12} /> : <Eye size={12} />}
          {value ? "Hide" : pending ? "…" : "Reveal (logged)"}
        </button>
      )}
      {err && <span className="text-xs text-red-600">{err}</span>}
    </span>
  );
}

export function PreviewButton({ url, mime, title }: { url: string; mime: string; title: string }) {
  const [open, setOpen] = useState(false);
  const isImg = mime.startsWith("image/");
  const isPdf = mime === "application/pdf";
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
        <Eye size={14} /> Preview
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center p-3 sm:p-8" role="dialog" aria-modal="true" aria-label={`Preview ${title}`}>
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-md" onClick={() => setOpen(false)} />
          <div className="glass relative flex h-full max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[1.75rem]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200/60 px-5 py-3">
              <p className="truncate font-semibold">{title}</p>
              <div className="flex gap-2">
                <a className="btn btn-sm" href={url + "&download=1"}>
                  <Download size={14} /> Download
                </a>
                <button className="btn btn-sm h-9 w-9 !p-0" onClick={() => setOpen(false)} aria-label="Close preview">
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-slate-50/70">
              {isPdf && <iframe src={url} title={title} className="h-full min-h-[60vh] w-full" />}
              {isImg && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={title} className="mx-auto max-h-full object-contain p-4" />
              )}
              {!isPdf && !isImg && (
                <div className="grid h-full min-h-[40vh] place-items-center p-8 text-center">
                  <div>
                    <p className="font-semibold">Preview is not available for Word documents</p>
                    <p className="mt-1 text-sm text-slate-500">Download the file to open it securely on your device.</p>
                    <a className="btn btn-primary mt-4" href={url + "&download=1"}>
                      <Download size={16} /> Download DOCX
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

type Country = { id: string; name: string; flag: string };
type Category = { id: string; countryId: string; name: string; purpose: string };

/** Dependent country → visa category selector. Only categories configured for the chosen country are offered. */
export function VisaPicker({
  countries, categories, defaultCountryId = "", defaultCategoryId = "", required = false,
}: { countries: Country[]; categories: Category[]; defaultCountryId?: string; defaultCategoryId?: string; required?: boolean }) {
  const [country, setCountry] = useState(defaultCountryId);
  const [cat, setCat] = useState(defaultCategoryId);
  const list = categories.filter((c) => c.countryId === country);
  return (
    <>
      <label className="block">
        <span className="label">Country</span>
        <select name="countryId" className="input" value={country} required={required} onChange={(e) => { setCountry(e.target.value); setCat(""); }}>
          <option value="">Select country…</option>
          {countries.map((c) => (
            <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="label">Visa category</span>
        <select name="visaCategoryId" className="input" value={cat} required={required} disabled={!country} onChange={(e) => setCat(e.target.value)}>
          <option value="">{country ? (list.length ? "Select visa category…" : "No visa categories configured") : "Choose a country first"}</option>
          {list.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
    </>
  );
}
