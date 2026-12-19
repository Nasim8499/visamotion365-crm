import type { ReactNode } from "react";
import { Sparkles, ShieldCheck, Globe2, FolderLock } from "lucide-react";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-blue-400/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-violet-400/25 blur-3xl" />
      <div className="rise relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] glass lg:grid-cols-[1.05fr_1fr]">
        <div className="relative hidden flex-col justify-between bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 p-10 text-white lg:flex">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/20 backdrop-blur"><Sparkles size={20} /></span>
              <span className="text-xl font-semibold tracking-tight">VisaMOTION365</span>
            </div>
            <h2 className="mt-12 text-4xl font-semibold leading-tight tracking-tight">Every visa file,<br />in beautiful order.</h2>
            <p className="mt-4 max-w-sm text-white/80">Global visa & immigration CRM for Serbia, Singapore, Moldova, Malaysia, Australia, New Zealand and Saudi Arabia.</p>
          </div>
          <ul className="space-y-3 text-sm text-white/90">
            <li className="flex items-center gap-3"><ShieldCheck size={18} /> Role-based access & full audit trail</li>
            <li className="flex items-center gap-3"><FolderLock size={18} /> Private document vault with signed links</li>
            <li className="flex items-center gap-3"><Globe2 size={18} /> Country workspaces & configurable checklists</li>
          </ul>
        </div>
        <div className="bg-white/50 p-6 sm:p-10">
          <div className="mb-2 flex items-center gap-2 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white"><Sparkles size={17} /></span>
            <span className="font-semibold">Visa<span className="gradient-text">MOTION</span>365</span>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>
          {children}
          {footer && <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
