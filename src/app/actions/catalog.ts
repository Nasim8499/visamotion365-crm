"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { countries, documentRequirements, visaCategories } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { DOC_CATEGORIES, PURPOSES } from "@/lib/constants";
import { isUniqueViolation, isUuid, money, t, tn } from "@/lib/forms";
import { flagEmoji } from "@/lib/utils";
import type { FormState } from "@/components/form";

function parseLinks(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [label, ...rest] = l.split("|");
      const url = (rest.join("|") || label).trim();
      return { label: rest.length ? label.trim() : url, url };
    })
    .filter((l) => /^https?:\/\//i.test(l.url))
    .slice(0, 12);
}

export async function createCountry(fd: FormData): Promise<FormState> {
  const user = await requireStaff("catalog.manage");
  const code = t(fd, "code", 2).toLowerCase();
  const name = t(fd, "name", 80);
  if (!/^[a-z]{2}$/.test(code)) return { error: "Use the 2-letter ISO country code (e.g. AE)." };
  if (name.length < 2) return { error: "Country name is required." };
  try {
    await db.insert(countries).values({ code, name, flag: flagEmoji(code), sortOrder: 100 });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That country already exists." };
    throw e;
  }
  await audit(user, "country.create", "country", code, { name });
  revalidatePath("/", "layout");
  redirect(`/countries/${code}`);
}

export async function saveCountry(fd: FormData): Promise<FormState> {
  const user = await requireStaff("catalog.manage");
  const id = t(fd, "id");
  if (!isUuid(id)) return { error: "Invalid country." };
  const name = t(fd, "name", 80);
  if (name.length < 2) return { error: "Country name is required." };
  await db
    .update(countries)
    .set({ name, overview: tn(fd, "overview", 3000), notes: tn(fd, "notes", 4000), officialLinks: parseLinks(t(fd, "links", 2000)), active: fd.get("active") === "on" })
    .where(eq(countries.id, id));
  await audit(user, "country.update", "country", id, { name });
  revalidatePath("/", "layout");
  return { ok: "Country workspace saved." };
}

export async function saveVisaCategory(fd: FormData): Promise<FormState> {
  const user = await requireStaff("catalog.manage");
  const id = t(fd, "id");
  const countryId = t(fd, "countryId");
  const purpose = t(fd, "purpose");
  const name = t(fd, "name", 150);
  if (!isUuid(countryId)) return { error: "Invalid country." };
  if (!PURPOSES.some((p) => p.key === purpose)) return { error: "Choose a visa purpose." };
  if (name.length < 2) return { error: "Visa category name is required." };
  const gov = money(t(fd, "govFee"));
  const agency = money(t(fd, "agencyFee"));
  if (gov === undefined || agency === undefined) return { error: "Fees must be valid non-negative numbers." };
  const url = t(fd, "officialUrl", 300);
  if (url && !/^https?:\/\//i.test(url)) return { error: "Official link must start with http:// or https://" };
  const values = { purpose, name, eligibility: tn(fd, "eligibility", 3000), processingTime: tn(fd, "processingTime", 100), govFee: gov, agencyFee: agency, currency: t(fd, "currency", 5).toUpperCase() || "USD", officialUrl: url || null, notes: tn(fd, "notes", 2000), active: fd.get("active") === "on" };
  if (id) {
    if (!isUuid(id)) return { error: "Invalid category." };
    await db.update(visaCategories).set(values).where(eq(visaCategories.id, id));
    await audit(user, "visa_category.update", "visa_category", id, { name });
  } else {
    const [c] = await db.insert(visaCategories).values({ ...values, countryId }).returning();
    await audit(user, "visa_category.create", "visa_category", c.id, { name });
  }
  revalidatePath("/", "layout");
  return { ok: "Visa category saved." };
}

export async function deleteVisaCategory(fd: FormData): Promise<void> {
  const user = await requireStaff("catalog.manage");
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  try {
    await db.delete(visaCategories).where(eq(visaCategories.id, id));
    await audit(user, "visa_category.delete", "visa_category", id);
  } catch {
    // Categories used by applications cannot be deleted; deactivate instead.
    await db.update(visaCategories).set({ active: false }).where(eq(visaCategories.id, id));
    await audit(user, "visa_category.deactivate", "visa_category", id, { reason: "in use by applications" });
  }
  revalidatePath("/", "layout");
}

export async function saveRequirement(fd: FormData): Promise<FormState> {
  const user = await requireStaff("catalog.manage");
  const id = t(fd, "id");
  const visaCategoryId = t(fd, "visaCategoryId");
  const category = t(fd, "category");
  const name = t(fd, "name", 150);
  if (!isUuid(visaCategoryId)) return { error: "Invalid visa category." };
  if (!(DOC_CATEGORIES as readonly string[]).includes(category)) return { error: "Choose a document category." };
  if (name.length < 2) return { error: "Checklist item name is required." };
  const values = { category, name, description: tn(fd, "description", 500), required: fd.get("required") === "on" };
  if (id && isUuid(id)) await db.update(documentRequirements).set(values).where(eq(documentRequirements.id, id));
  else await db.insert(documentRequirements).values({ ...values, visaCategoryId, sortOrder: 50 });
  await audit(user, "checklist.save", "visa_category", visaCategoryId, { name });
  revalidatePath("/", "layout");
  return { ok: "Checklist saved." };
}

export async function deleteRequirement(fd: FormData): Promise<void> {
  const user = await requireStaff("catalog.manage");
  const id = t(fd, "id");
  if (!isUuid(id)) return;
  await db.delete(documentRequirements).where(eq(documentRequirements.id, id));
  await audit(user, "checklist.delete", "requirement", id);
  revalidatePath("/", "layout");
}
