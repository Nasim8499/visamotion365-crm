import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function Forbidden() {
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="card max-w-md text-center">
        <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-red-100 text-red-600"><ShieldAlert /></span>
        <h1 className="text-xl font-semibold">Access restricted</h1>
        <p className="mt-1 text-sm text-slate-500">Your role does not have permission to open this area. Contact an administrator if you need access.</p>
        <Link href="/" className="btn btn-primary mt-5">Back to home</Link>
      </div>
    </div>
  );
}
