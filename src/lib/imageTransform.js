import { MAX_ZOOM, MIN_ZOOM } from "./templateConfig";

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function clampZoom(zoom) {
  return clamp(Number.isFinite(zoom) ? zoom : 1, MIN_ZOOM, MAX_ZOOM);
}

/**
 * Returns the zoom multiplier (relative to cover-fit baseline = 1) where the entire
 * image fits inside the slot without cropping any edge ("contain" / Fit mode).
 */
export function getContainZoom(slot, naturalWidth, naturalHeight) {
  if (!naturalWidth || !naturalHeight || !slot?.width || !slot?.height) return 1;
  const coverScale = Math.max(slot.width / naturalWidth, slot.height / naturalHeight);
  const containScale = Math.min(slot.width / naturalWidth, slot.height / naturalHeight);
  return clampZoom(containScale / coverScale);
}

/**
 * Returns the allowed pan range (in template pixels).
 * - When the image is larger than the slot, locks edges so no accidental gap appears.
 * - When the image is smaller than the slot (e.g. Fit / zoomed out), lets you position
 *   it freely from edge to edge inside the frame without losing it off-screen.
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
    maxX: Math.abs(renderedWidth - slot.width) / 2,
    maxY: Math.abs(renderedHeight - slot.height) / 2,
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
    centerX: x + renderedWidth / 2,
    centerY: y + renderedHeight / 2,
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
