import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { mimeFromFilename, resolveSafeUploadPath } from "@/lib/uploads";

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { filename } = await context.params;
  const resolvedPath = resolveSafeUploadPath(filename);

  if (!resolvedPath) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }

  if (!fs.existsSync(resolvedPath)) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const bytes = fs.readFileSync(resolvedPath);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": mimeFromFilename(filename),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
