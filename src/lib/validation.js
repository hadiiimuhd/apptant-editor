import {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  LOW_RES_THRESHOLD_RATIO,
  MAX_FILE_SIZE_BYTES,
} from "./templateConfig";

function getFileExtension(filename = "") {
  const idx = filename.lastIndexOf(".");
  if (idx === -1) return "";
  return filename.slice(idx).toLowerCase();
}

export function validateImageFile(file) {
  if (!file) {
    return { valid: false, message: "No file was selected." };
  }

  const mime = (file.type || "").toLowerCase();
  const ext = getFileExtension(file.name);

  const hasValidMime = ALLOWED_MIME_TYPES.includes(mime);
  const hasValidExt = ALLOWED_EXTENSIONS.includes(ext);

  if (!hasValidMime && !(mime === "" && hasValidExt)) {
    return {
      valid: false,
      message: `Unsupported file type (${file.name}). Please upload a JPG, JPEG, or PNG image.`,
    };
  }

  if (!hasValidExt && !hasValidMime) {
    return {
      valid: false,
      message: `Unsupported file extension (${file.name}). Please upload a JPG, JPEG, or PNG image.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      message: `The selected file (${file.name}) appears to be empty.`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      message: `File is too large (${mb} MB). Please choose an image under 25 MB.`,
    };
  }

  return { valid: true, message: null };
}

export function getLowResWarning(slot, naturalWidth, naturalHeight) {
  if (!slot || !naturalWidth || !naturalHeight) return null;

  const minRecommendedW = Math.round(slot.width * LOW_RES_THRESHOLD_RATIO);
  const minRecommendedH = Math.round(slot.height * LOW_RES_THRESHOLD_RATIO);

  if (naturalWidth < minRecommendedW || naturalHeight < minRecommendedH) {
    return `This photo (${naturalWidth} × ${naturalHeight} px) is smaller than recommended for crisp A4 300 DPI printing. It will still work, but may appear slightly soft.`;
  }

  return null;
}

export function validateExportReady(slots, photosBySlot) {
  if (!slots || slots.length === 0) {
    return { ready: true, message: null };
  }

  const emptySlots = slots.filter((slot) => !photosBySlot[slot.id]);

  if (emptySlots.length > 0) {
    const names = emptySlots.map((s) => s.label).join(", ");
    return {
      ready: false,
      message: `Please add a photo to ${names} before downloading the poster.`,
    };
  }

  return { ready: true, message: null };
}
