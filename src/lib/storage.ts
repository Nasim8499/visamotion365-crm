import fs from "node:fs";
import path from "node:path";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { ALLOWED_EXT, MAX_FILE_BYTES } from "@/lib/constants";

/** Private storage root — NOT inside /public, so files can only be served through the authenticated file route. */
/**
 * Private storage root — NOT inside /public, so files can only be served through the
 * authenticated file route. On serverless hosts only /tmp is writable, so that is used
 * there (see DEPLOY notes: attach object storage for durable files).
 */
export const STORAGE_ROOT =
  process.env.STORAGE_DIR ??
  (process.env.VERCEL ? path.join("/tmp", ".storage") : path.join(process.cwd(), ".storage"));

let secretCache: string | null = null;
function secret(): string {
  if (secretCache) return secretCache;
  if (process.env.AUTH_SECRET) return (secretCache = process.env.AUTH_SECRET);
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
  const f = path.join(STORAGE_ROOT, ".secret");
  if (!fs.existsSync(f)) fs.writeFileSync(f, randomBytes(32).toString("hex"), { mode: 0o600 });
  return (secretCache = fs.readFileSync(f, "utf8").trim());
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function magicOk(ext: string, b: Buffer): boolean {
  if (ext === "pdf") return b.subarray(0, 4).toString("latin1") === "%PDF";
  if (ext === "png") return b.subarray(0, 4).toString("hex") === "89504e47";
  if (ext === "jpg" || ext === "jpeg") return b.subarray(0, 3).toString("hex") === "ffd8ff";
  if (ext === "docx") return b.subarray(0, 2).toString("latin1") === "PK";
  return false;
}

export type SavedFile = { storagePath: string; fileName: string; mimeType: string; size: number };

export async function saveFile(folder: string, file: File, onlyImages = false): Promise<SavedFile> {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!(ALLOWED_EXT as readonly string[]).includes(ext)) throw new Error("Unsupported file type. Allowed: PDF, JPG, JPEG, PNG, DOCX.");
  if (onlyImages && !["jpg", "jpeg", "png"].includes(ext)) throw new Error("Photograph must be a JPG or PNG image.");
  if (file.size === 0) throw new Error("The selected file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new Error("File is too large (maximum 20 MB).");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!magicOk(ext, buf)) throw new Error("File content does not match its extension.");
  const rel = `${folder}/${randomUUID()}.${ext}`;
  const full = path.join(STORAGE_ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, buf, { mode: 0o600 });
  const safeName = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 150);
  return { storagePath: rel, fileName: safeName, mimeType: MIME[ext], size: buf.length };
}

export function readFile(rel: string): Buffer | null {
  const full = path.resolve(STORAGE_ROOT, rel);
  if (!full.startsWith(STORAGE_ROOT + path.sep)) return null;
  try {
    return fs.readFileSync(full);
  } catch {
    return null;
  }
}

export function removeFile(rel: string) {
  const full = path.resolve(STORAGE_ROOT, rel);
  if (!full.startsWith(STORAGE_ROOT + path.sep)) return;
  try {
    fs.unlinkSync(full);
  } catch {
    /* already gone */
  }
}

function sign(id: string, exp: number): string {
  return createHmac("sha256", secret()).update(`${id}.${exp}`).digest("hex");
}

/** Time-limited signed URL (default 30 min). The file route additionally requires an authenticated session. */
export function signedUrl(id: string, ttlSeconds = 1800): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `/api/files/${id}?exp=${exp}&sig=${sign(id, exp)}`;
}

export function verifySignature(id: string, exp: string | null, sig: string | null): boolean {
  if (!exp || !sig) return false;
  const e = Number(exp);
  if (!Number.isFinite(e) || e < Date.now() / 1000) return false;
  const expected = Buffer.from(sign(id, e));
  const actual = Buffer.from(sig);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
