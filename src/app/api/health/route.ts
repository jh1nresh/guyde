import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { resolveEnterpriseEntitlements } from "@ee/index";

export async function GET() {
  try {
    getDb().prepare("SELECT 1").get();
    return NextResponse.json({
      ok: true, service: "guyde", storage: "sqlite",
      edition: resolveEnterpriseEntitlements().tier, timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Database error" }, { status: 500 });
  }
}
