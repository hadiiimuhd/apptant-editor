import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEMPLATES_DIR = path.join(process.cwd(), "public", "templates");
const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

function isAllowedImageFilename(filename) {
  if (!filename || filename.startsWith(".")) return false;
  const ext = path.extname(filename).toLowerCase();
  return ALLOWED_EXTENSIONS.has(ext);
}

function prettifyTemplateName(filename) {
  const stem = filename.replace(/\.[^.]+$/, "");
  const cleaned = stem.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || "Custom Template";
}

function sanitizeUploadFilename(originalName, fallbackExt = ".png") {
  const base = path.basename(String(originalName || "template"));
  const rawExt = path.extname(base).toLowerCase();
  const ext = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : fallbackExt;
  const stem = base
    .slice(0, rawExt ? -rawExt.length : undefined)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 64);
  return `${stem || "custom-template"}${ext}`;
}

async function resolveUniqueFilename(desiredName) {
  const ext = path.extname(desiredName);
  const stem = desiredName.slice(0, -ext.length);
  let candidate = desiredName;
  let counter = 2;

  while (counter < 1000) {
    try {
      await fs.access(path.join(TEMPLATES_DIR, candidate));
      candidate = `${stem}-${counter}${ext}`;
      counter += 1;
    } catch {
      return candidate;
    }
  }
  return `${stem}-${Date.now()}${ext}`;
}

function parsePngDimensions(buf) {
  // PNG signature (8 bytes) + IHDR length (4) + "IHDR" (4) + width (4) + height (4)
  if (buf.length < 24) return null;
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < pngSig.length; i += 1) {
    if (buf[i] !== pngSig[i]) return null;
  }
  if (buf.toString("ascii", 12, 16) !== "IHDR") return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (!width || !height) return null;
  return { width, height };
}

function parseJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    // Standalone markers without length
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      offset += 2;
      continue;
    }
    // Padding 0xFF bytes
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2) return null;
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 9 <= buf.length) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      if (width > 0 && height > 0) return { width, height };
      return null;
    }
    offset += 2 + segLen;
  }
  return null;
}

function parseWebpDimensions(buf) {
  if (buf.length < 30) return null;
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    return null;
  }
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X" && buf.length >= 30) {
    const width = 1 + buf.readUIntLE(24, 3);
    const height = 1 + buf.readUIntLE(27, 3);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunk === "VP8 " && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return width > 0 && height > 0 ? { width, height } : null;
  }
  return null;
}

function getImageDimensions(buf, ext) {
  if (ext === ".png") return parsePngDimensions(buf);
  if (ext === ".jpg" || ext === ".jpeg") return parseJpegDimensions(buf);
  if (ext === ".webp") return parseWebpDimensions(buf);
  return parsePngDimensions(buf) || parseJpegDimensions(buf) || parseWebpDimensions(buf);
}

async function readImageDimensionsFromFile(filePath, ext) {
  // Reading first 64 KB is enough for PNG IHDR, WebP headers, and virtually all JPEG SOF markers
  const handle = await fs.open(filePath, "r");
  try {
    const buf = Buffer.alloc(65536);
    const { bytesRead } = await handle.read(buf, 0, buf.length, 0);
    return getImageDimensions(buf.subarray(0, bytesRead), ext);
  } finally {
    await handle.close();
  }
}

export async function GET() {
  try {
    await fs.mkdir(TEMPLATES_DIR, { recursive: true });
    const entries = await fs.readdir(TEMPLATES_DIR, { withFileTypes: true });
    const templates = [];

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!isAllowedImageFilename(entry.name)) continue;

      const filePath = path.join(TEMPLATES_DIR, entry.name);
      const ext = path.extname(entry.name).toLowerCase();
      try {
        const stat = await fs.stat(filePath);
        const dims = await readImageDimensionsFromFile(filePath, ext);
        templates.push({
          filename: entry.name,
          src: `/templates/${encodeURIComponent(entry.name)}`,
          name: prettifyTemplateName(entry.name),
          width: dims?.width || null,
          height: dims?.height || null,
          sizeBytes: stat.size,
        });
      } catch {
        // Skip unreadable files rather than failing the entire directory listing
      }
    }

    templates.sort((a, b) => a.filename.localeCompare(b.filename));
    return NextResponse.json({ templates });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Failed to list templates.", templates: [] },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { persisted: false, error: "No image file provided." },
        { status: 400 }
      );
    }

    const rawName = String(file.name || "custom-template.png");
    const rawExt = path.extname(rawName).toLowerCase();
    const mime = String(file.type || "").toLowerCase();
    const isAllowedMime =
      mime === "image/png" || mime === "image/jpeg" || mime === "image/webp" || mime === "";
    const hasAllowedExt = ALLOWED_EXTENSIONS.has(rawExt);

    if (!hasAllowedExt && !["image/png", "image/jpeg", "image/webp"].includes(mime)) {
      return NextResponse.json(
        { persisted: false, error: "Only PNG, JPG, or WebP template files are supported." },
        { status: 400 }
      );
    }

    if (!isAllowedMime && !hasAllowedExt) {
      return NextResponse.json(
        { persisted: false, error: "Unsupported template image type." },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { persisted: false, error: "Template file exceeds the 25 MB limit." },
        { status: 413 }
      );
    }

    const fallbackExt =
      mime === "image/jpeg" ? ".jpg" : mime === "image/webp" ? ".webp" : ".png";
    const safeName = sanitizeUploadFilename(rawName, fallbackExt);
    const buf = Buffer.from(await file.arrayBuffer());
    const ext = path.extname(safeName).toLowerCase();
    const dims = getImageDimensions(buf, ext);

    try {
      await fs.mkdir(TEMPLATES_DIR, { recursive: true });
      const finalFilename = await resolveUniqueFilename(safeName);
      const targetPath = path.join(TEMPLATES_DIR, finalFilename);
      await fs.writeFile(targetPath, buf);

      return NextResponse.json({
        persisted: true,
        template: {
          filename: finalFilename,
          src: `/templates/${encodeURIComponent(finalFilename)}`,
          name: prettifyTemplateName(finalFilename),
          width: dims?.width || null,
          height: dims?.height || null,
          sizeBytes: buf.length,
        },
      });
    } catch (fsErr) {
      if (fsErr?.code === "EROFS" || fsErr?.code === "EACCES") {
        return NextResponse.json(
          {
            persisted: false,
            error: "Template folder is read-only in this environment. Loaded for current session only.",
          },
          { status: 503 }
        );
      }
      throw fsErr;
    }
  } catch (err) {
    return NextResponse.json(
      { persisted: false, error: err?.message || "Failed to save template." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requested = searchParams.get("file");

    if (!requested) {
      return NextResponse.json({ error: "Missing file parameter." }, { status: 400 });
    }

    const safeBase = path.basename(requested);
    if (safeBase !== requested || !isAllowedImageFilename(safeBase)) {
      return NextResponse.json({ error: "Invalid template filename." }, { status: 400 });
    }

    const resolvedDir = path.resolve(TEMPLATES_DIR);
    const targetPath = path.resolve(TEMPLATES_DIR, safeBase);
    if (!targetPath.startsWith(`${resolvedDir}${path.sep}`)) {
      return NextResponse.json({ error: "Invalid template path." }, { status: 400 });
    }

    try {
      await fs.unlink(targetPath);
      return NextResponse.json({ ok: true, filename: safeBase });
    } catch (fsErr) {
      if (fsErr?.code === "ENOENT") {
        return NextResponse.json({ error: "Template file not found." }, { status: 404 });
      }
      if (fsErr?.code === "EROFS" || fsErr?.code === "EACCES") {
        return NextResponse.json(
          { error: "Template folder is read-only in this environment." },
          { status: 503 }
        );
      }
      throw fsErr;
    }
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Failed to delete template." },
      { status: 500 }
    );
  }
}
