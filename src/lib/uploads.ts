import crypto from "crypto";
import fs from "fs";
import path from "path";

export const ALLOWED_IMAGE_MIMES = new Map<string, { ext: string; mime: string }>([
  ["image/png", { ext: "png", mime: "image/png" }],
  ["image/jpeg", { ext: "jpg", mime: "image/jpeg" }],
  ["image/webp", { ext: "webp", mime: "image/webp" }],
]);

export const DEFAULT_MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const TRAVERSAL_RE = /\.\.|[/\\\0]/;

export function getUploadDir(): string {
  const defaultDir = process.env.VERCEL
    ? path.join("/tmp", "guyde", "uploads")
    : path.join(process.cwd(), "data", "uploads");
  const resolved = path.resolve(process.env.GUYDE_UPLOAD_DIR || defaultDir);
  if (process.env.VERCEL && !process.env.GUYDE_UPLOAD_DIR) {
    fs.mkdirSync(resolved, { recursive: true });
  }
  return resolved;
}

export function getMaxUploadBytes(): number {
  const parsed = Number(process.env.GUYDE_MAX_UPLOAD_BYTES);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_UPLOAD_BYTES;
}

export function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return null;
}

export type UploadValidationResult =
  | { ok: true; mime: string; ext: string; buffer: Buffer }
  | { ok: false; error: string; status: number };

export function validateImageUpload(params: {
  buffer: Buffer;
  declaredMime?: string | null;
  originalFilename?: string | null;
  maxBytes?: number;
}): UploadValidationResult {
  const maxBytes = params.maxBytes ?? getMaxUploadBytes();
  if (params.originalFilename && TRAVERSAL_RE.test(params.originalFilename)) {
    return { ok: false, error: "Invalid filename: path traversal characters rejected.", status: 400 };
  }
  if (!params.buffer?.length) {
    return { ok: false, error: "Uploaded file is empty.", status: 400 };
  }
  if (params.buffer.length > maxBytes) {
    return { ok: false, error: `File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))}MB.`, status: 413 };
  }
  if (params.declaredMime && !ALLOWED_IMAGE_MIMES.has(params.declaredMime)) {
    return { ok: false, error: `Unsupported MIME type "${params.declaredMime}". Only PNG, JPEG, and WebP are allowed.`, status: 415 };
  }
  const detectedMime = detectImageMimeFromMagicBytes(params.buffer);
  if (!detectedMime || !ALLOWED_IMAGE_MIMES.has(detectedMime)) {
    return { ok: false, error: "File signature does not match a valid PNG, JPEG, or WebP image.", status: 415 };
  }
  if (params.declaredMime && params.declaredMime !== detectedMime) {
    return { ok: false, error: `Declared MIME "${params.declaredMime}" does not match image content "${detectedMime}".`, status: 415 };
  }
  const info = ALLOWED_IMAGE_MIMES.get(detectedMime)!;
  return { ok: true, mime: info.mime, ext: info.ext, buffer: params.buffer };
}

export function parseAndValidateDataUrl(dataUrl: string, maxBytes?: number): UploadValidationResult {
  const limit = maxBytes ?? getMaxUploadBytes();
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) {
    return { ok: false, error: "Screenshot must be a valid base64 data URL with PNG, JPEG, or WebP MIME type.", status: 415 };
  }
  const base64Body = match[2].replace(/\s+/g, "");
  if (base64Body.length > Math.ceil((limit * 4) / 3) + 4) {
    return { ok: false, error: `File exceeds maximum allowed size of ${Math.round(limit / (1024 * 1024))}MB.`, status: 413 };
  }
  return validateImageUpload({ buffer: Buffer.from(base64Body, "base64"), declaredMime: match[1], maxBytes: limit });
}

export function saveValidatedUpload(validated: { buffer: Buffer; ext: string }): {
  filename: string;
  url: string;
  filePath: string;
} {
  const uploadDir = getUploadDir();
  fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${validated.ext}`;
  const filePath = resolveSafeUploadPath(filename);
  if (!filePath) throw new Error("Failed to resolve safe upload path.");
  fs.writeFileSync(filePath, validated.buffer, { mode: 0o644 });
  return { filename, url: `/api/uploads/${filename}`, filePath };
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!filename || typeof filename !== "string" || TRAVERSAL_RE.test(filename)) return null;
  if (!/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp)$/.test(filename)) return null;
  const uploadDir = getUploadDir();
  const resolved = path.resolve(uploadDir, filename);
  const relative = path.relative(uploadDir, resolved);
  return relative.startsWith("..") || path.isAbsolute(relative) ? null : resolved;
}

export function mimeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return "application/octet-stream";
}
