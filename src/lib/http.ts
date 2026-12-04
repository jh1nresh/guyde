import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "./auth";
import { isSlugTaken } from "./db";
import { slugifyTitle, validateSlug } from "./validation";

export function getAppOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL ? "https://guyde.jeezlabs.io" : "http://localhost:3103")
  );
}

export function requireAuth(
  req: NextRequest,
  opts?: { requireApiTokenOnly?: boolean; headers?: HeadersInit }
): NextResponse | null {
  const auth = authenticateRequest(req, { requireApiTokenOnly: opts?.requireApiTokenOnly });
  return auth.authenticated
    ? null
    : NextResponse.json({ error: auth.error }, { status: 401, headers: opts?.headers });
}

export async function readJsonBody(
  req: NextRequest,
  headers?: HeadersInit
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, data: await req.json() };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON payload." }, { status: 400, headers }),
    };
  }
}

export function resolveNewSlug(
  rawSlug: string | undefined,
  fallbackTitle: string,
  headers?: HeadersInit
): { ok: true; slug: string } | { ok: false; response: NextResponse } {
  if (rawSlug && rawSlug.trim()) {
    const check = validateSlug(rawSlug);
    if (!check.ok) {
      return { ok: false, response: NextResponse.json({ error: check.error }, { status: 400, headers }) };
    }
    if (isSlugTaken(check.slug)) {
      return {
        ok: false,
        response: NextResponse.json({ error: `Slug "${check.slug}" is already taken.` }, { status: 409, headers }),
      };
    }
    return { ok: true, slug: check.slug };
  }
  const base = slugifyTitle(fallbackTitle);
  let candidate = base;
  let suffix = 2;
  while (isSlugTaken(candidate)) candidate = `${base.slice(0, 56)}-${suffix++}`;
  return { ok: true, slug: candidate };
}
