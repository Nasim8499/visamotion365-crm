import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { can, getUser } from "@/lib/auth";
import { applicantFor } from "@/lib/access";
import { audit } from "@/lib/audit";
import { isUuid } from "@/lib/forms";
import { readFile, verifySignature } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Private document delivery: requires a session, a valid time-limited signature AND per-applicant access. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  if (!verifySignature(id, url.searchParams.get("exp"), url.searchParams.get("sig"))) return new Response("Link expired or invalid", { status: 403 });
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc) return new Response("Not found", { status: 404 });
  if (user.role !== "client" && !can(user, "documents.view")) return new Response("Forbidden", { status: 403 });
  const applicant = await applicantFor(user, doc.applicantId);
  if (!applicant) return new Response("Forbidden", { status: 403 });
  const buf = readFile(doc.storagePath);
  if (!buf) return new Response("File missing", { status: 404 });
  const download = url.searchParams.get("download") === "1";
  await audit(user, download ? "document.download" : "document.view", "document", doc.id, { title: doc.title });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(buf.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${encodeURIComponent(doc.fileName)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
