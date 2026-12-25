import { MAX_ZOOM, MIN_ZOOM } from "./templateConfig";

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function clampZoom(zoom) {
  return clamp(Number.isFinite(zoom) ? zoom : MIN_ZOOM, MIN_ZOOM, MAX_ZOOM);
}

/**
 * Returns the maximum allowed pan offsets (in template pixels) so the image
 * always completely covers the slot with no blank gaps.
 */
export function getPanLimits(slot, naturalWidth, naturalHeight, zoom) {
  if (!naturalWidth || !naturalHeight) {
    return { maxX: 0, maxY: 0, renderedWidth: slot.width, renderedHeight: slot.height };
  }

  const safeZoom = clampZoom(zoom);
  const baseScale = Math.max(slot.width / naturalWidth, slot.height / naturalHeight);
  const renderedWidth = naturalWidth * baseScale * safeZoom;
  const renderedHeight = naturalHeight * baseScale * safeZoom;

  return {
    maxX: Math.max(0, (renderedWidth - slot.width) / 2),
    maxY: Math.max(0, (renderedHeight - slot.height) / 2),
    renderedWidth,
    renderedHeight,
  };
}

export function clampOffsets(slot, photo, offsetX, offsetY, zoom = photo.zoom) {
  const { maxX, maxY } = getPanLimits(slot, photo.naturalWidth, photo.naturalHeight, zoom);
  return {
    offsetX: clamp(offsetX, -maxX, maxX),
    offsetY: clamp(offsetY, -maxY, maxY),
  };
}

/**
 * Computes the canonical draw rectangle (in template px coordinates, e.g. 2480×3508)
 * used identically by both the live preview and the 300 DPI offscreen export canvas.
 */
export function computeDrawRect(slot, photo) {
  const safeZoom = clampZoom(photo.zoom);
  const { maxX, maxY, renderedWidth, renderedHeight } = getPanLimits(
    slot,
    photo.naturalWidth,
    photo.naturalHeight,
    safeZoom
  );

  const clampedX = clamp(photo.offsetX || 0, -maxX, maxX);
  const clampedY = clamp(photo.offsetY || 0, -maxY, maxY);

  const x = slot.x + (slot.width - renderedWidth) / 2 + clampedX;
  const y = slot.y + (slot.height - renderedHeight) / 2 + clampedY;

  return {
    x,
    y,
    width: renderedWidth,
    height: renderedHeight,
    offsetX: clampedX,
    offsetY: clampedY,
  };
}

/**
 * Traces a rounded-rectangle path on a 2D canvas context.
 */
export function traceRoundedRect(ctx, x, y, width, height, radius = 0) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  if (r === 0) {
    ctx.rect(x, y, width, height);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }
  ctx.closePath();
}
