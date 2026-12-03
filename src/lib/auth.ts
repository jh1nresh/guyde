import crypto from "crypto";
import { NextRequest } from "next/server";
import { findApiTokenByHash, touchApiTokenUsage } from "./db";

export const STUDIO_COOKIE_NAME = "guyde_studio_session";
const DEFAULT_DEV_API_TOKEN = "guyde_dev_local_token";

function getSessionSecret(): string {
  return (
    process.env.GUYDE_SESSION_SECRET ||
    process.env.GUYDE_API_TOKEN ||
    "guyde-local-dev-session-secret-v1"
  );
}

export function getConfiguredApiToken(): string {
  return process.env.GUYDE_API_TOKEN?.trim() || DEFAULT_DEV_API_TOKEN;
}

export function hashApiToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateApiToken(): { rawToken: string; tokenHash: string; tokenPrefix: string } {
  const random = crypto.randomBytes(24).toString("hex");
  const rawToken = `guyde_tok_${random}`;
  return {
    rawToken,
    tokenHash: hashApiToken(rawToken),
    tokenPrefix: rawToken.slice(0, 16),
  };
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createStudioSessionToken(ttlSeconds = 60 * 60 * 24 * 7): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const nonce = crypto.randomBytes(12).toString("hex");
  const payload = `studio.${exp}.${nonce}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyStudioSessionToken(token: string | undefined | null): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "studio") return false;

  const [, expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const payload = `studio.${expStr}.${nonce}`;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");

  return timingSafeEqualString(sig, expected);
}

export function extractBearerToken(req: Request | NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const custom = req.headers.get("x-guyde-token");
  if (custom && custom.trim()) return custom.trim();
  return null;
}

export function verifyApiToken(rawToken: string | null): boolean {
  if (!rawToken) return false;

  // 1. Check static GUYDE_API_TOKEN env var (or dev default when env not explicitly blanked)
  const configured = process.env.GUYDE_API_TOKEN?.trim();
  if (configured && timingSafeEqualString(rawToken, configured)) {
    return true;
  }

  // 2. Check database api_tokens table
  const hash = hashApiToken(rawToken);
  const found = findApiTokenByHash(hash);
  if (found) {
    touchApiTokenUsage(found.id);
    return true;
  }

  return false;
}

export interface AuthResult {
  authenticated: boolean;
  method?: "api_token" | "studio_session";
  error?: string;
}

/**
 * Authenticates mutating API requests.
 * Accepts either:
 *  - Authorization: Bearer <token> / X-Guyde-Token header (env GUYDE_API_TOKEN or DB api_tokens)
 *  - Signed HttpOnly guyde_studio_session cookie (unless requireApiTokenOnly is true)
 */
export function authenticateRequest(
  req: NextRequest,
  options: { requireApiTokenOnly?: boolean } = {}
): AuthResult {
  const bearer = extractBearerToken(req);
  if (bearer) {
    if (verifyApiToken(bearer)) {
      return { authenticated: true, method: "api_token" };
    }
    return { authenticated: false, error: "Invalid API token." };
  }

  if (!options.requireApiTokenOnly) {
    const cookieVal = req.cookies.get(STUDIO_COOKIE_NAME)?.value;
    if (verifyStudioSessionToken(cookieVal)) {
      return { authenticated: true, method: "studio_session" };
    }
  }

  return {
    authenticated: false,
    error: options.requireApiTokenOnly
      ? "Missing or invalid API token. Pass Authorization: Bearer <token>."
      : "Unauthorized. Provide an Authorization: Bearer <token> header or an active Studio session.",
  };
}

export function verifyStudioPassword(candidate: string | undefined): boolean {
  const configured = process.env.GUYDE_STUDIO_PASSWORD;
  if (!configured) return true;
  if (!candidate) return false;
  return timingSafeEqualString(candidate, configured);
}
