import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { saveValidatedUpload, validateImageUpload } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with a 'file' field." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing 'file' field in upload." }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const validation = validateImageUpload({
    buffer,
    declaredMime: file.type || null,
    originalFilename: file.name || null,
  });

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: validation.status });
  }

  const saved = saveValidatedUpload(validation);
  return NextResponse.json(
    {
      url: saved.url,
      filename: saved.filename,
      mime: validation.mime,
      size: validation.buffer.length,
    },
    { status: 201 }
  );
}
