export const t = (fd: FormData, k: string, max = 500): string => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};
export const tn = (fd: FormData, k: string, max = 500): string | null => t(fd, k, max) || null;
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 200;
export const isUuid = (v: string | null | undefined): v is string =>
  !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
/** Parses a non-negative money amount; returns null for empty, undefined for invalid. */
export function money(v: string): string | null | undefined {
  if (!v) return null;
  const n = Number(v);
  if (!isFinite(n) || n < 0 || n > 1e9) return undefined;
  return n.toFixed(2);
}
export function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}
