import Link from "next/link";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { STATUSES, REVIEW_STATUSES, accentFor, docStatusLabel, purposeIcon, purposeLabel, statusIndex, statusLabel } from "@/lib/constants";
import { initials } from "@/lib/utils";

export type Tone = "slate" | "blue" | "violet" | "green" | "amber" | "red";

export function Badge({ tone = "slate", children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span className={`badge tone-${tone}`} title={title}>
      {children}
    </span>
  );
}

export function statusTone(status: string, outcome?: string | null): Tone {
  if (status === "completed" || status === "decision_received") return outcome === "approved" ? "green" : outcome === "rejected" ? "red" : "slate";
  if (status === "additional_info") return "amber";
  if (["submission", "processing"].includes(status)) return "blue";
  if (REVIEW_STATUSES.includes(status) || ["client_approval", "application_preparation"].includes(status)) return "violet";
  return "slate";
}

export function StatusBadge({ status, outcome }: { status: string; outcome?: string | null }) {
  return <Badge tone={statusTone(status, outcome)}>{statusLabel(status)}</Badge>;
}

export function OutcomeBadge({ outcome }: { outcome: string | null }) {
  if (!outcome) return null;
  const t: Tone = outcome === "approved" ? "green" : outcome === "rejected" ? "red" : "slate";
  return <Badge tone={t}>{outcome === "approved" ? "Approved" : outcome === "rejected" ? "Refused" : "Withdrawn"}</Badge>;
}

export function DocStatusBadge({ status }: { status: string }) {
  const tone: Tone =
    status === "verified" ? "green" : status === "rejected" ? "red" : status === "resubmission_required" ? "amber" : status === "under_review" ? "violet" : status === "uploaded" ? "blue" : "slate";
  return <Badge tone={tone}>{docStatusLabel(status)}</Badge>;
}

export function CountryBadge({ flag, name }: { flag: string; name: string }) {
  return (
    <span className="badge tone-blue" style={{ fontSize: "0.75rem" }}>
      <span className="text-sm leading-none">{flag}</span>
      {name}
    </span>
  );
}

export function PurposeBadge({ purpose, name }: { purpose: string; name?: string }) {
  return (
    <span className="badge tone-violet" title={name}>
      <span>{purposeIcon(purpose)}</span>
      {purposeLabel(purpose)}
    </span>
  );
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`card ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-[1.02rem] font-semibold tracking-tight text-slate-900">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="rise mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-1 inline-block text-xs font-semibold text-indigo-600 hover:underline">
            ← {back.label}
          </Link>
        )}
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-indigo-200/70 bg-white/40 px-6 py-10 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-blue-100 to-violet-100 text-lg">✦</div>
      <p className="font-semibold text-slate-800">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, href, icon }: { label: string; value: number | string; hint?: string; href?: string; icon?: ReactNode }) {
  const body = (
    <div className={`card h-full ${href ? "card-hover" : ""}`} style={{ padding: "1rem 1.1rem" }}>
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        {icon && <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-blue-100 to-violet-100 text-indigo-600">{icon}</span>}
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} width={size} height={size} className="rounded-full object-cover ring-2 ring-white" style={{ width: size, height: size }} />;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-500 font-semibold text-white ring-2 ring-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}

export function Field({ label, children, hint, className = "" }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.7rem] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-800">{children || "—"}</dd>
    </div>
  );
}

export function ProgressTracker({ status, outcome }: { status: string; outcome?: string | null }) {
  const idx = statusIndex(status);
  const pct = Math.round((idx / (STATUSES.length - 1)) * 100);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">
          Step {idx + 1} of {STATUSES.length} · {statusLabel(status)}
        </span>
        <span className="font-semibold text-indigo-600">{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200/70">
        <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-700" style={{ width: `${Math.max(pct, 4)}%` }} />
      </div>
      <ol className="no-scrollbar mt-4 flex gap-1 overflow-x-auto pb-1">
        {STATUSES.map((s, i) => {
          const done = i < idx || (i === idx && status === "completed");
          const cur = i === idx;
          return (
            <li key={s.key} className="flex min-w-[78px] flex-1 flex-col items-center text-center">
              <span
                className={`grid h-7 w-7 place-items-center rounded-full text-[0.65rem] font-bold transition ${
                  done ? "bg-indigo-600 text-white" : cur ? "bg-white text-indigo-600 ring-2 ring-indigo-500" : "bg-slate-100 text-slate-400"
                }`}
              >
                {done ? <Check size={14} /> : i + 1}
              </span>
              <span className={`mt-1.5 text-[0.62rem] leading-tight ${cur ? "font-semibold text-slate-900" : "text-slate-400"}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>
      {outcome && status !== "new_lead" && (
        <p className="mt-2 text-xs text-slate-500">
          Recorded outcome: <OutcomeBadge outcome={outcome} />
        </p>
      )}
    </div>
  );
}

export function CountryCardBg({ code }: { code: string }) {
  const [a, b] = accentFor(code);
  return <div className="absolute inset-0 -z-10 opacity-[0.14]" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} />;
}

export function Select({ name, options, defaultValue, placeholder, className = "" }: { name: string; options: { value: string; label: string }[]; defaultValue?: string; placeholder?: string; className?: string }) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} className={`input ${className}`}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Tabs({ tabs, active, base }: { tabs: { key: string; label: string }[]; active: string; base: string }) {
  return (
    <div className="no-scrollbar mb-5 flex gap-1 overflow-x-auto rounded-full bg-white/60 p-1 ring-1 ring-indigo-100 backdrop-blur">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={`${base}?tab=${t.key}`}
          className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
            active === t.key ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow" : "text-slate-600 hover:bg-white"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
