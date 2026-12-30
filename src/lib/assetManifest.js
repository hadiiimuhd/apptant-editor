import { BUILT_IN_OBJECTS } from "./objectsLibrary";
import { slugifyHandle } from "./brandProfile";

/**
 * Builds a unified, lightweight asset catalog combining:
 * - Uploaded hero photos (currently in slots)
 * - Uploaded custom objects (logos, QR codes, stickers)
 * - Built-in SVG objects from objectsLibrary.js
 *
 * Notice we keep image bytes OUT of prompt strings — only short IDs, names, tags, and aspect ratios.
 */
export function buildAssetCatalog({
  photosBySlot = {},
  placedObjects = [],
  uploadedImages = [],
  assetMeta = {},
  brandLogo = null,
}) {
  const catalog = [];
  const seenHandles = new Set();
  const seenSrcs = new Set();

  const makeUniqueHandle = (raw, fallback) => {
    let base = slugifyHandle(raw || fallback);
    let candidate = base;
    let i = 2;
    while (seenHandles.has(candidate)) {
      candidate = `${base}-${i}`;
      i += 1;
    }
    seenHandles.add(candidate);
    return candidate;
  };

  // 0. Brand Kit store logo (always available to AI as @store-logo when uploaded)
  if (brandLogo?.dataUrl) {
    seenSrcs.add(brandLogo.dataUrl);
    const key = "brand:logo";
    const meta = assetMeta[key] || {};
    const handle = makeUniqueHandle(meta.handle || "store-logo", "store-logo");
    const ar =
      brandLogo.width && brandLogo.height
        ? Number((brandLogo.width / brandLogo.height).toFixed(2))
        : 1;

    catalog.push({
      key,
      id: handle,
      handle,
      source: "custom-object",
      name: meta.name || brandLogo.name || "Store Logo",
      tags: meta.tags || ["logo", "brand", "store"],
      aspectRatio: ar,
      width: brandLogo.width || 400,
      height: brandLogo.height || 400,
      src: brandLogo.dataUrl,
    });
  }

  // 1. Uploaded slot photos
  for (const [slotId, photo] of Object.entries(photosBySlot)) {
    if (!photo) continue;
    seenSrcs.add(photo.objectUrl);
    const key = `photo:${slotId}`;
    const meta = assetMeta[key] || {};
    const handle = makeUniqueHandle(meta.handle || photo.name, "hero-photo");
    const ar =
      photo.naturalWidth && photo.naturalHeight
        ? Number((photo.naturalWidth / photo.naturalHeight).toFixed(2))
        : 1;

    catalog.push({
      key,
      id: handle,
      handle,
      source: "custom-photo",
      slotId,
      name: meta.name || photo.name,
      tags: meta.tags || ["photo", "hero"],
      aspectRatio: ar,
      width: photo.naturalWidth,
      height: photo.naturalHeight,
      src: photo.objectUrl,
    });
  }

  // 2. Uploaded custom objects (deduplicated by object src URL)
  for (const obj of placedObjects) {
    if (!obj.isCustom || seenSrcs.has(obj.src)) continue;
    seenSrcs.add(obj.src);

    const key = `obj:${obj.id}`;
    const meta = assetMeta[key] || {};
    const handle = makeUniqueHandle(meta.handle || obj.name, "custom-object");
    const ar = obj.aspectRatio ? Number(obj.aspectRatio.toFixed(2)) : 1;

    catalog.push({
      key,
      id: handle,
      handle,
      source: "custom-object",
      objectId: obj.id,
      name: meta.name || obj.name,
      tags: meta.tags || ["object", "brand"],
      aspectRatio: ar,
      width: obj.width,
      height: obj.height,
      src: obj.src,
    });
  }

  // 2b. Uploaded library images (available to AI even before being placed!)
  for (const img of uploadedImages) {
    if (!img?.objectUrl || seenSrcs.has(img.objectUrl)) continue;
    seenSrcs.add(img.objectUrl);

    const key = `lib:${img.id}`;
    const meta = assetMeta[key] || {};
    const handle = makeUniqueHandle(meta.handle || img.name, "image");
    const ar =
      img.naturalWidth && img.naturalHeight
        ? Number((img.naturalWidth / img.naturalHeight).toFixed(2))
        : 1;

    catalog.push({
      key,
      id: handle,
      handle,
      source: "custom-object",
      name: meta.name || img.name,
      tags: meta.tags || ["uploaded", "image"],
      aspectRatio: ar,
      width: img.naturalWidth,
      height: img.naturalHeight,
      src: img.objectUrl,
    });
  }

  // 3. Built-in shapes & SVG badges
  for (const preset of BUILT_IN_OBJECTS) {
    seenHandles.add(preset.id);
    const ar = Number((preset.width / preset.height).toFixed(2));
    catalog.push({
      key: `builtin:${preset.id}`,
      id: preset.id,
      handle: preset.id,
      source: "builtin-object",
      kind: preset.kind || "image",
      preset,
      name: preset.name,
      tags: [preset.category.toLowerCase()],
      aspectRatio: ar,
      width: preset.width,
      height: preset.height,
      src: preset.src || null,
    });
  }

  return catalog;
}

/**
 * Compact text-only manifest:
 * - Full @handle + tags for user-uploaded assets & @store-logo
 * - Ultra-compact grouped IDs for built-in shapes & badges (cuts ~200 tokens per call!)
 */
export function formatManifestForPrompt(catalog = []) {
  if (!catalog.length) return "ASSETS: (none)";

  const customLines = [];
  const shapeIds = [];
  const badgeIds = [];

  for (const a of catalog) {
    if (a.source === "builtin-object") {
      if (a.kind === "shape") shapeIds.push(a.id);
      else badgeIds.push(a.id);
      continue;
    }
    const tagStr = a.tags && a.tags.length ? `[${a.tags.join(",")}]` : "";
    const kind = a.source === "custom-photo" ? "photo" : "obj";
    customLines.push(`@${a.id}(${kind},${a.aspectRatio})${a.name}${tagStr}`);
  }

  const sections = [];
  if (customLines.length) sections.push(`ASSETS: ${customLines.join("; ")}`);
  if (shapeIds.length) sections.push(`SHAPES: ${shapeIds.join(",")}`);
  if (badgeIds.length) sections.push(`BADGES: ${badgeIds.join(",")}`);
  return sections.join("\n");
}

/**
 * Extracts @handles mentioned in a user prompt.
 */
export function extractMentions(prompt = "", catalog = []) {
  const matches = prompt.match(/@([a-z0-9][a-z0-9-]*)/gi) || [];
  const rawHandles = [...new Set(matches.map((m) => m.slice(1).toLowerCase()))];
  return rawHandles
    .map((h) => catalog.find((a) => a.id.toLowerCase() === h))
    .filter(Boolean);
}
