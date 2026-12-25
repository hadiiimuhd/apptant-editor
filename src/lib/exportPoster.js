import { computeDrawRect, traceRoundedRect } from "./imageTransform";

const FONT_STACK =
  'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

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

  const price = (details.price || "").trim();
  const shopName = (details.shopName || "").trim();
  const shopTagline = (details.shopTagline || "").trim();
  const location = (details.location || "").trim();
  const contact = (details.contact || "").trim();

  ctx.textBaseline = "top";

  // 1. Price badge overlapping bottom-right of jersey frame
  if (price && fields.priceBadge) {
    const pb = fields.priceBadge;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    traceRoundedRect(ctx, pb.x, pb.y, pb.width, pb.height, pb.borderRadius || 24);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.restore();

    // Subtle crisp white outline around price badge
    ctx.save();
    traceRoundedRect(ctx, pb.x, pb.y, pb.width, pb.height, pb.borderRadius || 22);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.fillStyle = "#60a5fa";
    ctx.font = `700 28px ${FONT_STACK}`;
    ctx.fillText(pb.label || "PRICE", pb.x + pb.width / 2, pb.y + 42);

    const fittedPrice = fitText(ctx, price, {
      weight: 800,
      maxSize: 108,
      minSize: 54,
      maxWidth: pb.width - 56,
    });
    ctx.fillStyle = "#ffffff";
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
      maxSize: sn.maxFontSize || 64,
      minSize: sn.minFontSize || 38,
      maxWidth: sn.width,
    });
    ctx.fillStyle = "#0f172a";
    ctx.font = `800 ${fitted.size}px ${FONT_STACK}`;
    const nameY = sn.y + ((sn.maxFontSize || 60) - fitted.size) * 0.35;
    ctx.fillText(fitted.text, sn.x, nameY);
  }

  if (shopTagline && fields.shopTagline) {
    const st = fields.shopTagline;
    ctx.fillStyle = "#64748b";
    ctx.font = `500 ${st.fontSize || 34}px ${FONT_STACK}`;
    ctx.fillText(truncateText(ctx, shopTagline, st.width), st.x, st.y);
  }

  // 3. Location & Contact (right footer card baked into template PNG)
  if (fields.detailsBox) {
    const db = fields.detailsBox;
    const tx = db.x + (db.paddingX || 42);
    const maxW = db.width - (db.paddingX || 42) * 2;

    if (location) {
      ctx.fillStyle = "#2563eb";
      ctx.font = `700 22px ${FONT_STACK}`;
      ctx.fillText("LOCATION", tx, db.locationLabelY);

      const fittedLoc = fitText(ctx, location, {
        weight: 600,
        maxSize: 34,
        minSize: 24,
        maxWidth: maxW,
      });
      ctx.fillStyle = "#0f172a";
      ctx.font = `600 ${fittedLoc.size}px ${FONT_STACK}`;
      ctx.fillText(fittedLoc.text, tx, db.locationValueY);
    }

    if (contact) {
      ctx.fillStyle = "#2563eb";
      ctx.font = `700 22px ${FONT_STACK}`;
      ctx.fillText("CONTACT", tx, db.contactLabelY);

      const fittedContact = fitText(ctx, contact, {
        weight: 600,
        maxSize: 32,
        minSize: 22,
        maxWidth: maxW,
      });
      ctx.fillStyle = "#0f172a";
      ctx.font = `600 ${fittedContact.size}px ${FONT_STACK}`;
      ctx.fillText(fittedContact.text, tx, db.contactValueY);
    }
  }
}

/**
 * Composes the full-resolution A4 poster (2480 × 3508 px) on an offscreen canvas
 * and triggers a PNG download in the browser.
 */
export async function exportPosterToPng(template, photosBySlot, details = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = template.width;
  canvas.height = template.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context for export.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Solid white paper base behind transparent cutout
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, template.width, template.height);

  // Load template PNG overlay in parallel with slot images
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

  // Draw user photos clipped inside each slot
  for (const entry of loadedSlots) {
    if (!entry) continue;
    const { slot, photo, img } = entry;
    const rect = computeDrawRect(slot, photo);

    ctx.save();
    traceRoundedRect(ctx, slot.x, slot.y, slot.width, slot.height, slot.borderRadius || 0);
    ctx.clip();
    ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height);
    ctx.restore();
  }

  // Draw fixed template artwork on top so cutout edges and typography stay razor sharp
  ctx.drawImage(templateImg, 0, 0, template.width, template.height);

  // Draw editable price badge, shop branding, location & contact details on top
  drawPosterDetails(ctx, template, details);

  const blob = await canvasToPngBlob(canvas);
  const downloadUrl = URL.createObjectURL(blob);

  try {
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = template.outputFilename || "sports-jersey-poster-a4.png";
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
