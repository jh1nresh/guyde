import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/http";
import { saveValidatedUpload, validateImageUpload } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const denied = requireAuth(req);
  if (denied) return denied;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data with a 'file' field." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing 'file' field in upload." }, { status: 400 });
  }

  const validation = validateImageUpload({
    buffer: Buffer.from(await file.arrayBuffer()),
    declaredMime: file.type || null,
    originalFilename: file.name || null,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: validation.status });
  }

  const saved = saveValidatedUpload(validation);
  return NextResponse.json(
    { url: saved.url, filename: saved.filename, mime: validation.mime, size: validation.buffer.length },
    { status: 201 }
  );
}
