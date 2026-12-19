import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { ensureCatalog } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function Home() {
  await ensureCatalog();
  const [{ n }] = await db.select({ n: count() }).from(users);
  if (n === 0) redirect("/setup");
  const u = await getUser();
  if (!u) redirect("/login");
  redirect(u.role === "client" ? "/portal" : "/dashboard");
}
