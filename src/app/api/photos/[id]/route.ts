import { getUser } from "@/lib/auth";
import { applicantFor } from "@/lib/access";
import { readFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const a = await applicantFor(user, id);
  if (!a || !a.photoPath) return new Response("Not found", { status: 404 });
  const buf = readFile(a.photoPath);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": a.photoPath.endsWith(".png") ? "image/png" : "image/jpeg",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
