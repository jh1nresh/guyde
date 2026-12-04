import crypto from "crypto";
import { NextRequest } from "next/server";
import { findApiTokenByHash, touchApiTokenUsage } from "./db";

export const STUDIO_COOKIE_NAME = "guyde_studio_session";

function getSessionSecret(): string {
  return process.env.GUYDE_SESSION_SECRET || process.env.GUYDE_API_TOKEN || "guyde-local-dev-session-secret-v1";
}

export function hashApiToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateApiToken(): { rawToken: string; tokenHash: string; tokenPrefix: string } {
  const rawToken = `guyde_tok_${crypto.randomBytes(24).toString("hex")}`;
  return { rawToken, tokenHash: hashApiToken(rawToken), tokenPrefix: rawToken.slice(0, 16) };
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function createStudioSessionToken(ttlSeconds = 60 * 60 * 24 * 7): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `studio.${exp}.${crypto.randomBytes(12).toString("hex")}`;
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyStudioSessionToken(token: string | undefined | null): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "studio" || !/^\d+$/.test(parts[1])) return false;
  const exp = Number(parts[1]);
  if (!Number.isSafeInteger(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto.createHmac("sha256", getSessionSecret()).update(`studio.${parts[1]}.${parts[2]}`).digest("hex");
  return timingSafeEqualString(parts[3], expected);
}

export function extractBearerToken(req: Request | NextRequest): string | null {
  const auth = req.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  const custom = req.headers.get("x-guyde-token")?.trim();
  return custom || null;
}

export function verifyApiToken(rawToken: string | null): boolean {
  if (!rawToken) return false;
  const configured = process.env.GUYDE_API_TOKEN?.trim();
  if (configured && timingSafeEqualString(rawToken, configured)) return true;
  const found = findApiTokenByHash(hashApiToken(rawToken));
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

export function authenticateRequest(
  req: NextRequest,
  options: { requireApiTokenOnly?: boolean } = {}
): AuthResult {
  const bearer = extractBearerToken(req);
  if (bearer) {
    return verifyApiToken(bearer)
      ? { authenticated: true, method: "api_token" }
      : { authenticated: false, error: "Invalid API token." };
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
  return Boolean(candidate && timingSafeEqualString(candidate, configured));
}
