/**
 * Pure pixel-mask connected-component detector (exported separately for testing).
 * Finds contiguous transparent regions (alpha < alphaThreshold) inside an RGBA buffer
 * of size width × height, ignoring tiny specks and full-canvas empty backgrounds.
 */
export function detectCutoutsFromRgba(
  data,
  width,
  height,
  {
    alphaThreshold = 40,
    minAreaRatio = 0.012, // ignore specks smaller than 1.2% of canvas
    maxAreaRatio = 0.92,  // ignore nearly-empty full-transparent images
    maxSlots = 4,
  } = {}
) {
  const totalPixels = width * height;
  if (!totalPixels || !data || data.length < totalPixels * 4) return [];

  const minArea = Math.floor(totalPixels * minAreaRatio);
  const maxArea = Math.floor(totalPixels * maxAreaRatio);

  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const regions = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const startIdx = y * width + x;
      if (visited[startIdx]) continue;
      if (data[startIdx * 4 + 3] >= alphaThreshold) continue;

      // BFS flood-fill this contiguous transparent region
      let head = 0;
      let tail = 0;
      queue[tail++] = startIdx;
      visited[startIdx] = 1;

      let area = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let touchesTop = false;
      let touchesBottom = false;
      let touchesLeft = false;
      let touchesRight = false;

      while (head < tail) {
        const idx = queue[head++];
        const cx = idx % width;
        const cy = (idx - cx) / width;
        area += 1;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (cy === 0) touchesTop = true;
        if (cy === height - 1) touchesBottom = true;
        if (cx === 0) touchesLeft = true;
        if (cx === width - 1) touchesRight = true;

        // 4-connected neighbors
        if (cx > 0) {
          const n = idx - 1;
          if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx < width - 1) {
          const n = idx + 1;
          if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = idx - width;
          if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy < height - 1) {
          const n = idx + width;
          if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      if (area < minArea || area > maxArea) continue;
      // Ignore an empty outer canvas border that wraps around all 4 edges
      if (touchesTop && touchesBottom && touchesLeft && touchesRight) continue;

      regions.push({
        minX,
        minY,
        maxX,
        maxY,
        width: maxX - minX + 1,
        height: maxY - minY + 1,
        area,
      });
    }
  }

  // Keep the largest valid cutout regions, then sort naturally top-to-bottom, left-to-right
  return regions
    .sort((a, b) => b.area - a.area)
    .slice(0, maxSlots)
    .sort((a, b) => {
      const rowTolerance = height * 0.12;
      if (Math.abs(a.minY - b.minY) > rowTolerance) return a.minY - b.minY;
      return a.minX - b.minX;
    });
}

/**
 * Loads an image URL onto a small offscreen canvas and auto-detects its transparent
 * photo cutout window(s), returning exact slot boxes in natural pixel coordinates.
 */
export async function detectTemplateCutouts(imageUrl, naturalWidth, naturalHeight) {
  const maxSampleDim = 320;
  const scale = Math.min(1, maxSampleDim / Math.max(naturalWidth, naturalHeight));
  const sw = Math.max(16, Math.round(naturalWidth * scale));
  const sh = Math.max(16, Math.round(naturalHeight * scale));

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load template image for cutout detection."));
    el.src = imageUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, 0, 0, sw, sh);
  const { data } = ctx.getImageData(0, 0, sw, sh);

  const regions = detectCutoutsFromRgba(data, sw, sh);
  if (regions.length === 0) return [];

  const invX = naturalWidth / sw;
  const invY = naturalHeight / sh;
  // Tiny outward pad (in sample px) so anti-aliased cutout rims never show gaps
  const padX = Math.max(2, Math.round(invX * 1.25));
  const padY = Math.max(2, Math.round(invY * 1.25));

  return regions.map((r, idx) => {
    const x = Math.max(0, Math.floor(r.minX * invX) - padX);
    const y = Math.max(0, Math.floor(r.minY * invY) - padY);
    const right = Math.min(naturalWidth, Math.ceil((r.maxX + 1) * invX) + padX);
    const bottom = Math.min(naturalHeight, Math.ceil((r.maxY + 1) * invY) + padY);
    const width = Math.max(1, right - x);
    const height = Math.max(1, bottom - y);

    return {
      id: regions.length === 1 ? "hero-photo" : `slot-${idx + 1}`,
      label: regions.length === 1 ? "Photo Slot" : `Photo Slot ${idx + 1}`,
      x,
      y,
      width,
      height,
      borderRadius: 0, // PNG's own transparent cutout edge handles any shape (rounded, circle, arch!)
    };
  });
}
