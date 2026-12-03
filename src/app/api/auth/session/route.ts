import { NextRequest, NextResponse } from "next/server";
import {
  authenticateRequest,
  createStudioSessionToken,
  STUDIO_COOKIE_NAME,
  verifyStudioPassword,
} from "@/lib/auth";
import { resolveEnterpriseEntitlements } from "@ee/index";

export async function GET(req: NextRequest) {
  const auth = authenticateRequest(req);
  const passwordRequired = Boolean(process.env.GUYDE_STUDIO_PASSWORD);
  const ee = resolveEnterpriseEntitlements();
  return NextResponse.json({
    authenticated: auth.authenticated,
    method: auth.method ?? null,
    passwordRequired,
    edition: ee.tier,
    features: ee.features,
  });
}

export async function POST(req: NextRequest) {
  // Enforce same-origin browser request when issuing a studio session cookie
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json({ error: "Cross-origin session creation rejected." }, { status: 403 });
  }

  let password: string | undefined;
  try {
    const body = (await req.json()) as { password?: string };
    password = typeof body?.password === "string" ? body.password : undefined;
  } catch {
    password = undefined;
  }

  if (!verifyStudioPassword(password)) {
    return NextResponse.json({ error: "Invalid Studio password." }, { status: 401 });
  }

  const token = createStudioSessionToken();
  const res = NextResponse.json({ authenticated: true });
  res.cookies.set(STUDIO_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(STUDIO_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return res;
}
