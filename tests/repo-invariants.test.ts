import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { getDbPath } from "@/lib/db";
import { getUploadDir } from "@/lib/uploads";
import * as embedJsRoute from "@/app/embed.js/route";
import { canRemoveWatermark } from "@ee/index";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("Executable Repository & Agent-Instruction Invariants", () => {
  it("keeps .gitignore anchored for /data/ and /uploads/ and ignores secrets & sqlite artifacts", () => {
    const gi = read(".gitignore");
    expect(gi).toContain("/data/");
    expect(gi).toContain("/uploads/");
    expect(gi).not.toMatch(/^uploads\/$/m);
    for (const pat of [".env", ".env.local", "*.db", "*.db-shm", "*.db-wal", "*.sqlite"]) {
      expect(gi, `.gitignore must ignore ${pat}`).toContain(pat);
    }
  });

  it("tracks zero .env files or SQLite database files in git", () => {
    const tracked = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
    const forbidden = tracked.filter(
      (f) =>
        /(^|\/)\.env($|\.(?!example$))/.test(f) ||
        /\.(db|db-shm|db-wal|sqlite|sqlite3)$/.test(f) ||
        f.startsWith("data/")
    );
    expect(forbidden).toEqual([]);
    // Anchored /uploads/ must NOT ignore API route source files
    expect(tracked).toContain("src/app/api/uploads/route.ts");
  });

  it("ships the full AGPL-3.0 LICENSE text", () => {
    const license = read("LICENSE");
    expect(license.length).toBeGreaterThan(30_000);
    expect(license).toContain("GNU AFFERO GENERAL PUBLIC LICENSE");
    expect(license).toContain("Version 3, 19 November 2007");
  });

  it("enforces Vercel /tmp runtime paths, standalone toggle, and Node 22.x engine pin", () => {
    const pkg = JSON.parse(read("package.json")) as { engines?: { node?: string } };
    expect(pkg.engines?.node).toBe("22.x");

    const nextCfg = read("next.config.ts");
    expect(nextCfg).toContain('process.env.VERCEL ? undefined : "standalone"');
    expect(nextCfg).toContain('"/samples/:path*"');
    expect(nextCfg).toContain('"/images/:path*"');
    expect(nextCfg).toContain("frame-ancestors *");

    const prevVercel = process.env.VERCEL;
    const prevDb = process.env.GUYDE_DB_PATH;
    const prevUp = process.env.GUYDE_UPLOAD_DIR;
    try {
      process.env.VERCEL = "1";
      delete process.env.GUYDE_DB_PATH;
      delete process.env.GUYDE_UPLOAD_DIR;
      expect(getDbPath()).toBe(path.resolve("/tmp/guyde/guyde.db"));
      expect(getUploadDir()).toBe(path.resolve("/tmp/guyde/uploads"));
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = prevVercel;
      if (prevDb === undefined) delete process.env.GUYDE_DB_PATH; else process.env.GUYDE_DB_PATH = prevDb;
      if (prevUp === undefined) delete process.env.GUYDE_UPLOAD_DIR; else process.env.GUYDE_UPLOAD_DIR = prevUp;
    }
  });

  it("maintains a valid Manifest V3 Chrome extension with all referenced files present", () => {
    const manifest = JSON.parse(read("extension/manifest.json"));
    expect(manifest.manifest_version).toBe(3);
    expect(typeof manifest.name).toBe("string");
    expect(typeof manifest.version).toBe("string");
    expect(manifest.background?.service_worker).toBe("background.js");
    expect(manifest.action?.default_popup).toBe("popup.html");
    expect(Array.isArray(manifest.content_scripts)).toBe(true);

    const referencedFiles = [
      manifest.background.service_worker,
      manifest.action.default_popup,
      ...Object.values(manifest.icons as Record<string, string>),
      ...Object.values(manifest.action.default_icon as Record<string, string>),
      ...manifest.content_scripts.flatMap((c: { js?: string[] }) => c.js ?? []),
    ];
    for (const rel of referencedFiles) {
      expect(fs.existsSync(path.join(ROOT, "extension", rel)), `Missing extension file: ${rel}`).toBe(true);
    }
  });

  it("enforces optical unslop design tokens and /polish CSS/viewport guarantees", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("--ink-bg: #0b0d14");
    expect(css).toContain("--graphite-bg: #141415");
    expect(css).toContain("--accent-optical: #38bdf8");
    expect(css).toContain("cubic-bezier(0.22, 1, 0.36, 1)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media (hover: hover)");
    expect(css).toContain("@media (pointer: coarse)");
    expect(css).toContain("touch-action: manipulation");
    expect(css).toContain("-webkit-tap-highlight-color: transparent");

    const layout = read("src/app/layout.tsx");
    expect(layout).toContain('viewportFit: "cover"');
    expect(layout).not.toContain("userScalable: false");
    expect(layout).not.toContain("maximumScale: 1");

    const landing = read("src/app/page.tsx");
    expect(landing).not.toMatch(/from-purple-|via-pink-|animate-bounce|animate-ping/);
  });

  it("enforces the ee/ watermark boundary and /embed.js ETag + Cache-Control caching", async () => {
    expect(canRemoveWatermark(undefined)).toBe(false);
    expect(canRemoveWatermark("invalid")).toBe(false);

    const demoRouteSrc = read("src/app/api/demos/[id]/route.ts");
    expect(demoRouteSrc).toContain("canRemoveWatermark");
    expect(demoRouteSrc).toContain("status: 403");

    const r1 = await embedJsRoute.GET(new NextRequest("http://localhost:3103/embed.js"));
    expect(r1.status).toBe(200);
    const etag = r1.headers.get("etag");
    expect(etag).toBeTruthy();
    expect(r1.headers.get("cache-control")).toContain("max-age=300");

    const r304 = await embedJsRoute.GET(
      new NextRequest("http://localhost:3103/embed.js", { headers: { "if-none-match": etag! } })
    );
    expect(r304.status).toBe(304);
  });
});
