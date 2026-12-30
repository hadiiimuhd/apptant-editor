import { computeDrawRect, traceRoundedRect } from "./imageTransform";
import { getStarPoints } from "./objectsLibrary";
import { getCanvasFontFamily, loadGoogleFont } from "./fontsLibrary";

const FONT_STACK =
  'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const DEFAULT_THEME = {
  priceBg: "#0f172a",
  priceBorder: "rgba(255, 255, 255, 0.92)",
  priceLabel: "#60a5fa",
  priceText: "#ffffff",
  priceShadow: "rgba(15, 23, 42, 0.28)",
  shopName: "#0f172a",
  shopTagline: "#64748b",
  detailLabel: "#2563eb",
  detailValue: "#0f172a",
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("blob:") && !src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not encode the canvas as a PNG image."));
          return;
        }
        resolve(blob);
      },
      "image/png",
      1
    );
  });
}

function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 0 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed ? `${trimmed}…` : "";
}

function fitText(ctx, text, { weight = 700, maxSize, minSize, maxWidth }) {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${FONT_STACK}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return { size, text };
    }
    size -= 2;
  }
  ctx.font = `${weight} ${minSize}px ${FONT_STACK}`;
  return { size: minSize, text: truncateText(ctx, text, maxWidth) };
}

function drawPosterDetails(ctx, template, details = {}) {
  const fields = template.fields;
  if (!fields) return;

  const theme = { ...DEFAULT_THEME, ...(template.theme || {}) };
  const price = (details.price || "").trim();
  const shopName = (details.shopName || "").trim();
  const shopTagline = (details.shopTagline || "").trim();
  const location = (details.location || "").trim();
  const contact = (details.contact || "").trim();

  ctx.textBaseline = "top";

  // 1. Price badge overlapping bottom-right of photo frame
  if (price && fields.priceBadge) {
    const pb = fields.priceBadge;
    ctx.save();
    ctx.shadowColor = theme.priceShadow;
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    traceRoundedRect(ctx, pb.x, pb.y, pb.width, pb.height, pb.borderRadius || 22);
    ctx.fillStyle = theme.priceBg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    traceRoundedRect(ctx, pb.x, pb.y, pb.width, pb.height, pb.borderRadius || 22);
    ctx.strokeStyle = theme.priceBorder;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.fillStyle = theme.priceLabel;
    ctx.font = `700 28px ${FONT_STACK}`;
    ctx.fillText(pb.label || "PRICE", pb.x + pb.width / 2, pb.y + 42);

    const fittedPrice = fitText(ctx, price, {
      weight: 800,
      maxSize: 108,
      minSize: 54,
      maxWidth: pb.width - 56,
    });
    ctx.fillStyle = theme.priceText;
    ctx.font = `800 ${fittedPrice.size}px ${FONT_STACK}`;
    const priceY = pb.y + 88 + (108 - fittedPrice.size) * 0.45;
    ctx.fillText(fittedPrice.text, pb.x + pb.width / 2, priceY);
    ctx.textAlign = "left";
  }

  // 2. Shop Branding (left footer)
  if (shopName && fields.shopName) {
    const sn = fields.shopName;
    const fitted = fitText(ctx, shopName, {
      weight: 800,
      maxSize: sn.maxFontSize || 60,
      minSize: sn.minFontSize || 36,
      maxWidth: sn.width,
    });
    ctx.fillStyle = theme.shopName;
    ctx.font = `800 ${fitted.size}px ${FONT_STACK}`;
    const nameY = sn.y + ((sn.maxFontSize || 60) - fitted.size) * 0.35;
    ctx.fillText(fitted.text, sn.x, nameY);
  }

  if (shopTagline && fields.shopTagline) {
    const st = fields.shopTagline;
    ctx.fillStyle = theme.shopTagline;
    ctx.font = `500 ${st.fontSize || 34}px ${FONT_STACK}`;
    ctx.fillText(truncateText(ctx, shopTagline, st.width), st.x, st.y);
  }

  // 3. Location & Contact (right footer card)
  if (fields.detailsBox) {
    const db = fields.detailsBox;
    const tx = db.x + (db.paddingX || 42);
    const maxW = db.width - (db.paddingX || 42) * 2;

    if (location) {
      ctx.fillStyle = theme.detailLabel;
      ctx.font = `700 22px ${FONT_STACK}`;
      ctx.fillText("LOCATION", tx, db.locationLabelY);

      const fittedLoc = fitText(ctx, location, {
        weight: 600,
        maxSize: 34,
        minSize: 24,
        maxWidth: maxW,
      });
      ctx.fillStyle = theme.detailValue;
      ctx.font = `600 ${fittedLoc.size}px ${FONT_STACK}`;
      ctx.fillText(fittedLoc.text, tx, db.locationValueY);
    }

    if (contact) {
      ctx.fillStyle = theme.detailLabel;
      ctx.font = `700 22px ${FONT_STACK}`;
      ctx.fillText("CONTACT", tx, db.contactLabelY);

      const fittedContact = fitText(ctx, contact, {
        weight: 600,
        maxSize: 32,
        minSize: 22,
        maxWidth: maxW,
      });
      ctx.fillStyle = theme.detailValue;
      ctx.font = `600 ${fittedContact.size}px ${FONT_STACK}`;
      ctx.fillText(fittedContact.text, tx, db.contactValueY);
    }
  }
}

function drawVectorShape(ctx, obj) {
  const w = obj.width || 100;
  const h = obj.height || 100;
  const hw = w / 2;
  const hh = h / 2;
  const fill = obj.noFill ? null : obj.fillColor || "#2563eb";
  const strokeW = Math.max(0, Number(obj.strokeWidth) || 0);
  const stroke = strokeW > 0 ? obj.strokeColor || "#0f172a" : null;
  const half = strokeW / 2;

  const rad = ((obj.rotation || 0) * Math.PI) / 180;
  const alpha = Math.min(1, Math.max(0.05, obj.opacity ?? 1));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(obj.x, obj.y);
  ctx.rotate(rad);

  if (obj.shapeType === "line") {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(hw, 0);
    ctx.strokeStyle = obj.fillColor || obj.strokeColor || "#0f172a";
    ctx.lineWidth = Math.max(4, strokeW || 16);
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  if (obj.shapeType === "circle") {
    ctx.ellipse(0, 0, Math.max(1, hw - half), Math.max(1, hh - half), 0, 0, Math.PI * 2);
  } else if (
    obj.shapeType === "rectangle" ||
    obj.shapeType === "rounded-rect" ||
    obj.shapeType === "square"
  ) {
    traceRoundedRect(
      ctx,
      -hw + half,
      -hh + half,
      Math.max(1, w - strokeW),
      Math.max(1, h - strokeW),
      Math.min(obj.cornerRadius || 0, Math.min(w, h) / 2)
    );
  } else if (obj.shapeType === "triangle") {
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, hh);
    ctx.lineTo(-hw, hh);
    ctx.closePath();
  } else if (obj.shapeType === "diamond") {
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(-hw, 0);
    ctx.closePath();
  } else if (obj.shapeType === "star") {
    const pts = getStarPoints(w, h);
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px - hw, py - hh);
      else ctx.lineTo(px - hw, py - hh);
    });
    ctx.closePath();
  } else if (obj.shapeType === "arrow") {
    const yTop = h * 0.28 - hh;
    const yBot = h * 0.72 - hh;
    const shaftEnd = w * 0.6 - hw;
    ctx.moveTo(-hw, yTop);
    ctx.lineTo(shaftEnd, yTop);
    ctx.lineTo(shaftEnd, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(shaftEnd, hh);
    ctx.lineTo(shaftEnd, yBot);
    ctx.lineTo(-hw, yBot);
    ctx.closePath();
  }

  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  ctx.restore();
}

async function drawPlacedObjects(ctx, objects = []) {
  if (!objects.length) return;

  for (const obj of objects) {
    if (obj.kind === "shape") {
      drawVectorShape(ctx, obj);
      continue;
    }

    try {
      const img = await loadImage(obj.src);
      const rad = ((obj.rotation || 0) * Math.PI) / 180;
      const alpha = Math.min(1, Math.max(0.05, obj.opacity ?? 1));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(obj.x, obj.y);
      ctx.rotate(rad);
      ctx.drawImage(img, -obj.width / 2, -obj.height / 2, obj.width, obj.height);
      ctx.restore();
    } catch {
      // Skip unreadable images safely
    }
  }
}

async function drawPlacedTexts(ctx, textItems = []) {
  if (!textItems.length) return;

  // Ensure every selected Google Font is fully loaded before drawing to the 300 DPI canvas
  await Promise.allSettled(
    textItems.map((item) => (item.fontFamily ? loadGoogleFont(item.fontFamily) : null))
  );
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly if fonts API is unavailable
    }
  }

  for (const item of textItems) {
    const raw = item.text || "";
    if (!raw.trim()) continue;

    const lines = raw.split("\n");
    const fontSize = Math.max(16, item.fontSize || 72);
    const fontWeight = item.fontWeight || "700";
    const fontFamily = item.fontFamily ? getCanvasFontFamily(item.fontFamily) : FONT_STACK;
    const lineHeight = fontSize * 1.18;
    const align = item.align || "center";
    const rad = ((item.rotation || 0) * Math.PI) / 180;
    const alpha = Math.min(1, Math.max(0.05, item.opacity ?? 1));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(item.x, item.y);
    ctx.rotate(rad);
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.textBaseline = "middle";

    let maxLineW = 0;
    for (const line of lines) {
      const w = ctx.measureText(line).width;
      if (w > maxLineW) maxLineW = w;
    }

    const totalH = lines.length * lineHeight;
    const padX = item.bgColor ? fontSize * 0.42 : 0;
    const padY = item.bgColor ? fontSize * 0.22 : 0;

    if (item.bgColor) {
      const boxW = maxLineW + padX * 2;
      const boxH = totalH + padY * 2;
      traceRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, Math.min(boxH / 2, fontSize * 0.28));
      ctx.fillStyle = item.bgColor;
      ctx.fill();
    }

    ctx.fillStyle = item.color || "#0f172a";
    ctx.textAlign = align;
    const xAnchor =
      align === "left" ? -maxLineW / 2 : align === "right" ? maxLineW / 2 : 0;

    lines.forEach((line, idx) => {
      const y = -totalH / 2 + lineHeight * (idx + 0.5);
      ctx.fillText(line, xAnchor, y);
    });

    ctx.restore();
  }
}

/**
 * Composes the full-resolution A4 poster (2480 × 3508 px) on an offscreen canvas
 * and triggers a PNG download in the browser.
 */
export async function exportPosterToPng(
  template,
  photosBySlot,
  details = {},
  objects = [],
  textItems = []
) {
  const canvas = document.createElement("canvas");
  canvas.width = template.width;
  canvas.height = template.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context for export.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, template.width, template.height);

  const templatePromise = loadImage(template.src);
  const slotImagePromises = template.slots.map(async (slot) => {
    const photo = photosBySlot[slot.id];
    if (!photo) return null;
    const img = await loadImage(photo.objectUrl);
    return { slot, photo, img };
  });

  const [templateImg, loadedSlots] = await Promise.all([
    templatePromise,
    Promise.all(slotImagePromises),
  ]);

  for (const entry of loadedSlots) {
    if (!entry) continue;
    const { slot, photo, img } = entry;
    const rect = computeDrawRect(slot, photo);
    const rad = ((photo.rotation || 0) * Math.PI) / 180;
    const flipX = photo.flipX ? -1 : 1;

    ctx.save();
    traceRoundedRect(ctx, slot.x, slot.y, slot.width, slot.height, slot.borderRadius || 0);
    ctx.clip();

    if (photo.bgColor) {
      ctx.fillStyle = photo.bgColor;
      ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
    }

    ctx.translate(rect.centerX, rect.centerY);
    if (rad !== 0) ctx.rotate(rad);
    if (flipX !== 1) ctx.scale(flipX, 1);
    ctx.drawImage(img, -rect.width / 2, -rect.height / 2, rect.width, rect.height);
    ctx.restore();
  }

  ctx.drawImage(templateImg, 0, 0, template.width, template.height);

  drawPosterDetails(ctx, template, details);

  // Draw objects & custom text layers together in unified z-index order
  const unifiedLayers = [
    ...objects.map((obj, idx) => ({
      kind: "object",
      z: typeof obj.zIndex === "number" ? obj.zIndex : idx + 1,
      order: idx,
      data: obj,
    })),
    ...textItems.map((item, idx) => ({
      kind: "text",
      z: typeof item.zIndex === "number" ? item.zIndex : 1000 + idx + 1,
      order: 1000 + idx,
      data: item,
    })),
  ].sort((a, b) => (a.z !== b.z ? a.z - b.z : a.order - b.order));

  for (const layer of unifiedLayers) {
    if (layer.kind === "object") {
      await drawPlacedObjects(ctx, [layer.data]);
    } else {
      await drawPlacedTexts(ctx, [layer.data]);
    }
  }

  const blob = await canvasToPngBlob(canvas);
  const downloadUrl = URL.createObjectURL(blob);

  try {
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = template.outputFilename || "apptant-poster-a4.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);
  }

  return {
    width: canvas.width,
    height: canvas.height,
    bytes: blob.size,
  };
}
