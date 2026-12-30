import { clamp, clampZoom } from "./imageTransform";
import { sanitizeFontFamily } from "./fontsLibrary";

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function sanitizeColor(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : null;
}

/**
 * Validates and clamps an AI JSON patch against the active template's real dimensions
 * (works for BOTH built-in A4 templates AND any custom uploaded PNG size!).
 */
export function normalizeAiPatch(
  patch,
  { templates, assetCatalog, activeTemplate, placedObjects = [], placedTexts = [] }
) {
  if (!patch || typeof patch !== "object") {
    return { valid: false, reason: "AI did not return a valid patch object." };
  }

  const next = {
    templateId: null,
    themePatch: null,
    detailsPatch: null,
    setSlotPhotos: [],
    adjustPhotos: [],
    updateSlots: [],
    addObjects: [],
    updateObjects: [],
    removeObjectIds: [],
    addTexts: [],
    updateTexts: [],
    removeTextIds: [],
    summary: [],
  };

  // 1. Template switch
  if (patch.templateId && templates.some((t) => t.id === patch.templateId)) {
    next.templateId = patch.templateId;
    const tpl = templates.find((t) => t.id === patch.templateId);
    if (patch.templateId !== activeTemplate.id) {
      next.summary.push(`template → ${tpl?.name || patch.templateId}`);
    }
  }

  const targetTemplate =
    (next.templateId && templates.find((t) => t.id === next.templateId)) || activeTemplate;
  const W = targetTemplate.width || 2480;
  const H = targetTemplate.height || 3508;
  const padX = Math.min(80, Math.round(W * 0.04));
  const padY = Math.min(80, Math.round(H * 0.04));

  const minFont = Math.max(14, Math.round(W * 0.014));
  const maxFont = Math.max(80, Math.round(W * 0.14));
  const minObj = Math.max(24, Math.round(W * 0.02));

  // 2. Theme colors
  if (patch.theme && typeof patch.theme === "object") {
    const allowedKeys = [
      "priceBg",
      "priceLabel",
      "priceText",
      "shopName",
      "shopTagline",
      "detailLabel",
      "detailValue",
    ];
    const cleanTheme = {};
    for (const key of allowedKeys) {
      const hex = sanitizeColor(patch.theme[key]);
      if (hex) cleanTheme[key] = hex;
    }
    if (Object.keys(cleanTheme).length > 0) {
      next.themePatch = cleanTheme;
      next.summary.push("updated theme colors");
    }
  }

  // 3. Built-in details fields
  if (patch.details && typeof patch.details === "object") {
    const allowedDetails = ["price", "shopName", "shopTagline", "location", "contact"];
    const cleanDetails = {};
    for (const key of allowedDetails) {
      if (typeof patch.details[key] === "string") {
        cleanDetails[key] = patch.details[key].slice(0, 64);
      }
    }
    if (Object.keys(cleanDetails).length > 0 && targetTemplate.fields) {
      next.detailsPatch = cleanDetails;
      next.summary.push("updated poster details");
    }
  }

  // 4. Assign uploaded images into detected cutout slot(s)
  if (Array.isArray(patch.setSlotPhotos) && targetTemplate.slots?.length > 0) {
    for (const sp of patch.setSlotPhotos.slice(0, 4)) {
      if (!sp || typeof sp.id !== "string") continue;
      const cleanId = sp.id.replace(/^@/, "").toLowerCase();
      const asset = assetCatalog.find((a) => a.id.toLowerCase() === cleanId);
      if (!asset || !asset.src || asset.kind === "shape") continue;

      const slot =
        targetTemplate.slots.find((s) => s.id === sp.slotId) || targetTemplate.slots[0];
      if (!slot) continue;

      next.setSlotPhotos.push({ slotId: slot.id, asset });
    }
    if (next.setSlotPhotos.length > 0) {
      next.summary.push(`placed ${next.setSlotPhotos.length} slot photo(s)`);
    }
  }

  // 4b. Adjust framing / fit / zoom / rotation of placed photo(s)
  if (Array.isArray(patch.adjustPhotos) && targetTemplate.slots?.length > 0) {
    for (const ap of patch.adjustPhotos.slice(0, 4)) {
      if (!ap || typeof ap !== "object") continue;
      const slot =
        targetTemplate.slots.find((s) => s.id === ap.slotId) || targetTemplate.slots[0];
      if (!slot) continue;

      const clean = {};
      if (["fit", "fill", "center"].includes(ap.fitMode)) clean.fitMode = ap.fitMode;
      if (Number.isFinite(Number(ap.zoom))) clean.zoom = clampZoom(Number(ap.zoom));
      if (Number.isFinite(Number(ap.offsetX))) {
        clean.offsetX = Math.round(clamp(Number(ap.offsetX), -W, W));
      }
      if (Number.isFinite(Number(ap.offsetY))) {
        clean.offsetY = Math.round(clamp(Number(ap.offsetY), -H, H));
      }
      if (Number.isFinite(Number(ap.rotation))) {
        clean.rotation = Math.round(clamp(Number(ap.rotation), -180, 180));
      }
      if (typeof ap.flipX === "boolean") clean.flipX = ap.flipX;
      if (ap.bgColor === "") clean.bgColor = "";
      else if (sanitizeColor(ap.bgColor)) clean.bgColor = sanitizeColor(ap.bgColor);

      if (Object.keys(clean).length > 0) {
        next.adjustPhotos.push({ slotId: slot.id, patch: clean });
      }
    }
    if (next.adjustPhotos.length > 0) {
      next.summary.push(`framed ${next.adjustPhotos.length} photo(s)`);
    }
  }

  // 4c. Adjust template cutout slot area bounds (move/resize/round the upload opening)
  if (Array.isArray(patch.updateSlots) && targetTemplate.slots?.length > 0) {
    for (const us of patch.updateSlots.slice(0, 4)) {
      if (!us || typeof us !== "object") continue;
      const slot =
        targetTemplate.slots.find((s) => s.id === us.slotId) || targetTemplate.slots[0];
      if (!slot) continue;

      const clean = {};
      if (Number.isFinite(Number(us.x))) clean.x = Math.round(clamp(Number(us.x), 0, W - 40));
      if (Number.isFinite(Number(us.y))) clean.y = Math.round(clamp(Number(us.y), 0, H - 40));
      if (Number.isFinite(Number(us.width))) clean.width = Math.round(clamp(Number(us.width), 80, W));
      if (Number.isFinite(Number(us.height))) clean.height = Math.round(clamp(Number(us.height), 80, H));
      if (Number.isFinite(Number(us.borderRadius))) {
        clean.borderRadius = Math.round(clamp(Number(us.borderRadius), 0, 400));
      }
      if (Object.keys(clean).length > 0) {
        next.updateSlots.push({ slotId: slot.id, patch: clean });
      }
    }
    if (next.updateSlots.length > 0) {
      next.summary.push(`adjusted ${next.updateSlots.length} slot area(s)`);
    }
  }

  // 5. Add objects
  if (Array.isArray(patch.addObjects)) {
    for (const o of patch.addObjects.slice(0, 8)) {
      if (!o || typeof o.id !== "string") continue;
      const cleanId = o.id.replace(/^@/, "").toLowerCase();
      const asset = assetCatalog.find((a) => a.id.toLowerCase() === cleanId);
      if (!asset) continue;

      const ar = asset.aspectRatio || 1;
      const isShape = asset.kind === "shape" && asset.preset;
      const defaultW = Math.round(W * (isShape ? 0.28 : 0.18));
      const w = Math.round(clamp(Number(o.width) || defaultW, minObj, W));
      const h =
        Number(o.height) > 0 && isShape
          ? Math.round(clamp(Number(o.height), 12, H))
          : Math.round(w / ar);

      const x = Math.round(clamp(Number(o.x) || W * 0.78, padX, W - padX));
      const y = Math.round(clamp(Number(o.y) || H * 0.22, padY, H - padY));

      next.addObjects.push(
        isShape
          ? {
              kind: "shape",
              shapeType: asset.preset.shapeType,
              name: asset.name,
              isCustom: false,
              x,
              y,
              width: w,
              height: h,
              aspectRatio: w / Math.max(1, h),
              lockAspect: Boolean(asset.preset.lockAspect),
              fillColor: sanitizeColor(o.fillColor) || asset.preset.fillColor || "#2563eb",
              noFill: typeof o.noFill === "boolean" ? o.noFill : Boolean(asset.preset.noFill),
              strokeColor: sanitizeColor(o.strokeColor) || asset.preset.strokeColor || "#0f172a",
              strokeWidth:
                o.strokeWidth !== undefined
                  ? Math.round(clamp(Number(o.strokeWidth) || 0, 0, 80))
                  : asset.preset.strokeWidth || 0,
              cornerRadius:
                o.cornerRadius !== undefined
                  ? Math.round(clamp(Number(o.cornerRadius) || 0, 0, 300))
                  : asset.preset.cornerRadius || 0,
              rotation: Math.round(clamp(Number(o.rotation) || 0, -180, 180)),
              opacity: clamp(Number(o.opacity ?? 1), 0.1, 1),
            }
          : {
              kind: "image",
              name: asset.name,
              src: asset.src,
              isCustom: asset.source !== "builtin-object",
              x,
              y,
              width: w,
              height: h,
              aspectRatio: ar,
              lockAspect: true,
              rotation: Math.round(clamp(Number(o.rotation) || 0, -180, 180)),
              opacity: clamp(Number(o.opacity ?? 1), 0.1, 1),
            }
      );
    }
    if (next.addObjects.length > 0) {
      next.summary.push(`added ${next.addObjects.length} object(s)`);
    }
  }

  // 6. Update existing placed objects/shapes
  if (Array.isArray(patch.updateObjects)) {
    const existingIds = new Set(placedObjects.map((o) => o.id));
    for (const u of patch.updateObjects.slice(0, 10)) {
      if (!u || typeof u.id !== "string" || !existingIds.has(u.id)) continue;
      const clean = {};
      if (Number.isFinite(Number(u.x))) clean.x = Math.round(clamp(Number(u.x), 0, W));
      if (Number.isFinite(Number(u.y))) clean.y = Math.round(clamp(Number(u.y), 0, H));
      if (Number.isFinite(Number(u.width))) clean.width = Math.round(clamp(Number(u.width), minObj, W));
      if (Number.isFinite(Number(u.height))) clean.height = Math.round(clamp(Number(u.height), 12, H));
      if (sanitizeColor(u.fillColor)) {
        clean.fillColor = sanitizeColor(u.fillColor);
        clean.noFill = false;
      }
      if (typeof u.noFill === "boolean") clean.noFill = u.noFill;
      if (sanitizeColor(u.strokeColor)) clean.strokeColor = sanitizeColor(u.strokeColor);
      if (Number.isFinite(Number(u.strokeWidth))) {
        clean.strokeWidth = Math.round(clamp(Number(u.strokeWidth), 0, 80));
      }
      if (Number.isFinite(Number(u.cornerRadius))) {
        clean.cornerRadius = Math.round(clamp(Number(u.cornerRadius), 0, 300));
      }
      if (Number.isFinite(Number(u.rotation))) {
        clean.rotation = Math.round(clamp(Number(u.rotation), -180, 180));
      }
      if (Number.isFinite(Number(u.opacity))) {
        clean.opacity = clamp(Number(u.opacity), 0.1, 1);
      }
      if (Object.keys(clean).length > 0) {
        next.updateObjects.push({ id: u.id, patch: clean });
      }
    }
    if (next.updateObjects.length > 0) {
      next.summary.push(`updated ${next.updateObjects.length} object(s)`);
    }
  }

  // 7. Remove objects
  if (Array.isArray(patch.removeObjectIds)) {
    const existingIds = new Set(placedObjects.map((o) => o.id));
    next.removeObjectIds = patch.removeObjectIds.filter(
      (id) => typeof id === "string" && existingIds.has(id)
    );
    if (next.removeObjectIds.length > 0) {
      next.summary.push(`removed ${next.removeObjectIds.length} object(s)`);
    }
  }

  // 8. Add text boxes
  if (Array.isArray(patch.addTexts)) {
    for (const t of patch.addTexts.slice(0, 6)) {
      if (!t || typeof t.text !== "string" || !t.text.trim()) continue;
      const fontSize = clamp(Number(t.fontSize) || Math.round(W * 0.045), minFont, maxFont);
      const validWeight = ["400", "600", "800"].includes(String(t.fontWeight))
        ? String(t.fontWeight)
        : "800";
      const validAlign = ["left", "center", "right"].includes(t.align) ? t.align : "center";

      next.addTexts.push({
        text: t.text.trim().slice(0, 160),
        x: Math.round(clamp(Number(t.x) || W / 2, padX, W - padX)),
        y: Math.round(clamp(Number(t.y) || H * 0.35, padY, H - padY)),
        fontFamily: sanitizeFontFamily(t.fontFamily) || "Inter",
        fontSize: Math.round(fontSize),
        fontWeight: validWeight,
        color: sanitizeColor(t.color) || targetTemplate.theme?.shopName || "#0f172a",
        bgColor: sanitizeColor(t.bgColor) || "",
        align: validAlign,
        rotation: Math.round(clamp(Number(t.rotation) || 0, -180, 180)),
        opacity: clamp(Number(t.opacity ?? 1), 0.1, 1),
      });
    }
    if (next.addTexts.length > 0) {
      next.summary.push(`added ${next.addTexts.length} text layer(s)`);
    }
  }

  // 9. Update existing text layers
  if (Array.isArray(patch.updateTexts)) {
    const existingIds = new Set(placedTexts.map((t) => t.id));
    for (const u of patch.updateTexts.slice(0, 8)) {
      if (!u || typeof u.id !== "string" || !existingIds.has(u.id)) continue;
      const clean = {};
      if (typeof u.text === "string") clean.text = u.text.slice(0, 160);
      if (sanitizeFontFamily(u.fontFamily)) clean.fontFamily = sanitizeFontFamily(u.fontFamily);
      if (Number.isFinite(Number(u.x))) clean.x = Math.round(clamp(Number(u.x), 0, W));
      if (Number.isFinite(Number(u.y))) clean.y = Math.round(clamp(Number(u.y), 0, H));
      if (Number.isFinite(Number(u.fontSize))) {
        clean.fontSize = Math.round(clamp(Number(u.fontSize), minFont, maxFont));
      }
      if (["400", "600", "800"].includes(String(u.fontWeight))) {
        clean.fontWeight = String(u.fontWeight);
      }
      if (sanitizeColor(u.color)) clean.color = sanitizeColor(u.color);
      if (u.bgColor === "") clean.bgColor = "";
      else if (sanitizeColor(u.bgColor)) clean.bgColor = sanitizeColor(u.bgColor);
      if (["left", "center", "right"].includes(u.align)) clean.align = u.align;
      if (Number.isFinite(Number(u.rotation))) {
        clean.rotation = Math.round(clamp(Number(u.rotation), -180, 180));
      }
      if (Number.isFinite(Number(u.opacity))) {
        clean.opacity = clamp(Number(u.opacity), 0.1, 1);
      }
      if (Object.keys(clean).length > 0) {
        next.updateTexts.push({ id: u.id, patch: clean });
      }
    }
    if (next.updateTexts.length > 0) {
      next.summary.push(`updated ${next.updateTexts.length} text layer(s)`);
    }
  }

  // 10. Remove text layers
  if (Array.isArray(patch.removeTextIds)) {
    const existingIds = new Set(placedTexts.map((t) => t.id));
    next.removeTextIds = patch.removeTextIds.filter(
      (id) => typeof id === "string" && existingIds.has(id)
    );
    if (next.removeTextIds.length > 0) {
      next.summary.push(`removed ${next.removeTextIds.length} text layer(s)`);
    }
  }

  if (next.summary.length === 0) {
    return { valid: false, reason: "AI returned no applicable poster changes." };
  }

  return { valid: true, patch: next };
}
