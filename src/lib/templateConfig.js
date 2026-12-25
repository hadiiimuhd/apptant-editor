import spec from "./templateSpec.json";

export const TEMPLATE = spec;

export const MAX_ZOOM = 3;
export const MIN_ZOOM = 1;
export const ZOOM_STEP = 0.05;

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png"];
export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png"];
export const LOW_RES_THRESHOLD_RATIO = 0.5;
