"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_DETAILS, DEFAULT_TEMPLATE, TEMPLATES } from "@/lib/templateConfig";
import { clampOffsets, clampZoom, getContainZoom } from "@/lib/imageTransform";
import { validateExportReady, validateImageFile } from "@/lib/validation";
import { exportPosterToPng } from "@/lib/exportPoster";
import {
  DEFAULT_BRAND_PROFILES,
  loadStoredBrandProfiles,
  saveStoredBrandProfiles,
} from "@/lib/brandProfile";
import { buildAssetCatalog } from "@/lib/assetManifest";
import { normalizeAiPatch } from "@/lib/applyAiPatch";
import {
  buildMinimalCopyPayload,
  composeLocalPosterLayout,
  extractLocalCopyFromBrief,
  mergeAiCopy,
} from "@/lib/localPosterBuilder";
import { detectTemplateCutouts } from "@/lib/detectCutouts";
import TemplatePicker from "./TemplatePicker";
import PosterCanvas from "./PosterCanvas";
import ControlPanel from "./ControlPanel";
import ContextMenu from "./ContextMenu";
import BrandKitModal from "./BrandKitModal";

async function urlToInlineData(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  const [meta, base64] = String(dataUrl).split(",");
  const mimeMatch = meta.match(/data:([^;]+);base64/);
  return { mimeType: mimeMatch ? mimeMatch[1] : blob.type || "image/png", base64 };
}

async function dataUrlToFile(dataUrl, filename = "ai-generated.png") {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: blob.type || "image/png" });
}

const MAX_HISTORY_STEPS = 50;
const COALESCE_WINDOW_MS = 750;

function decodeImageDimensions(objectUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
        if (!img.naturalWidth || !img.naturalHeight) {
          reject(new Error("Image dimensions are invalid."));
          return;
        }
        resolve({ naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("The selected file could not be decoded as an image."));
    img.src = objectUrl;
  });
}

function buildCustomTemplate(
  fileName,
  srcUrl,
  naturalWidth,
  naturalHeight,
  detectedSlots,
  options = {}
) {
  const cleanName =
    options.name ||
    String(fileName || "custom-template")
      .replace(/\.[^.]+$/, "")
      .replace(/[-_]+/g, " ")
      .trim() ||
    "Custom Template";
  const baseSlug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28) || "custom";

  const base = DEFAULT_TEMPLATE;
  const hasCutouts = Array.isArray(detectedSlots) && detectedSlots.length > 0;

  return {
    id: options.id || `custom-${Date.now()}`,
    name: cleanName,
    category: "Custom",
    description: hasCutouts
      ? `${detectedSlots.length} photo slot${detectedSlots.length > 1 ? "s" : ""} (${naturalWidth} × ${naturalHeight} px)`
      : `Full background PNG (${naturalWidth} × ${naturalHeight} px)`,
    src: srcUrl,
    filename: options.filename || null,
    persisted: Boolean(options.persisted),
    outputFilename: `${baseSlug}.png`,
    dpi: base.dpi,
    width: naturalWidth,
    height: naturalHeight,
    isCustom: true,
    theme: base.theme,
    slots: hasCutouts ? detectedSlots : [],
    fields: null,
  };
}

function getTemplateFilenameFromSrc(src) {
  if (typeof src !== "string" || !src.startsWith("/templates/")) return null;
  const raw = src.slice("/templates/".length).split("?")[0];
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function createInitialDetails() {
  return {
    price: DEFAULT_DETAILS?.price || "",
    shopName: DEFAULT_DETAILS?.shopName || "",
    shopTagline: DEFAULT_DETAILS?.shopTagline || "",
    location: DEFAULT_DETAILS?.location || "",
    contact: DEFAULT_DETAILS?.contact || "",
  };
}

function getLayerZBounds(objects = [], texts = []) {
  const values = [];
  objects.forEach((o, i) => values.push(typeof o.zIndex === "number" ? o.zIndex : i + 1));
  texts.forEach((t, i) => values.push(typeof t.zIndex === "number" ? t.zIndex : 1000 + i + 1));
  if (values.length === 0) return { minZ: 0, maxZ: 0 };
  return {
    minZ: Math.min(...values),
    maxZ: Math.max(...values),
  };
}

export default function PosterEditor() {
  const [leftTab, setLeftTab] = useState("templates");
  const [customTemplates, setCustomTemplates] = useState([]);
  const [missingTemplateSrcs, setMissingTemplateSrcs] = useState(() => new Set());
  const [activeTemplateId, setActiveTemplateId] = useState(DEFAULT_TEMPLATE.id);
  const [photosBySlot, setPhotosBySlot] = useState({});
  const [placedObjects, setPlacedObjects] = useState([]);
  const [selectedObjectId, setSelectedObjectId] = useState(null);
  const [placedTexts, setPlacedTexts] = useState([]);
  const [selectedTextId, setSelectedTextId] = useState(null);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [details, setDetails] = useState(createInitialDetails);
  const [selectedSlotId, setSelectedSlotId] = useState(DEFAULT_TEMPLATE.slots[0]?.id || null);
  const [mode, setMode] = useState("edit");
  const [status, setStatus] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);

  // Brand Kit & AI state
  const [brandProfiles, setBrandProfiles] = useState(DEFAULT_BRAND_PROFILES);
  const [activeBrandId, setActiveBrandId] = useState(DEFAULT_BRAND_PROFILES[0].id);
  const [brandKitOpen, setBrandKitOpen] = useState(false);
  const [assetMeta, setAssetMeta] = useState({});
  const [themeOverride, setThemeOverride] = useState(null);
  const [slotOverrides, setSlotOverrides] = useState({});
  const [isAiBusy, setIsAiBusy] = useState(false);
  const brandLoadedRef = useRef(false);

  // Undo / Redo availability state (history arrays live in ref to avoid extra re-renders)
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const historyRef = useRef({
    past: [],
    future: [],
    lastKey: null,
    lastTime: 0,
  });

  // Always-fresh snapshot ref so async/event handlers can push accurate pre-edit states
  const currentDocRef = useRef({
    activeTemplateId: DEFAULT_TEMPLATE.id,
    themeOverride: null,
    slotOverrides: {},
    photosBySlot: {},
    placedObjects: [],
    placedTexts: [],
    details: createInitialDetails(),
  });

  currentDocRef.current = {
    activeTemplateId,
    themeOverride,
    slotOverrides,
    photosBySlot,
    placedObjects,
    placedTexts,
    details,
  };

  // Load saved Brand Kit profiles from localStorage after mount
  useEffect(() => {
    const stored = loadStoredBrandProfiles();
    setBrandProfiles(stored.profiles);
    setActiveBrandId(stored.activeId);
    brandLoadedRef.current = true;
  }, []);

  // Persist Brand Kit changes to localStorage
  useEffect(() => {
    if (!brandLoadedRef.current) return;
    saveStoredBrandProfiles(brandProfiles, activeBrandId);
  }, [brandProfiles, activeBrandId]);

  const fileInputRef = useRef(null);
  const templateInputRef = useRef(null);
  const objectInputRef = useRef(null);
  const libraryInputRef = useRef(null);
  const textInputRef = useRef(null);
  const pendingUploadSlotRef = useRef(DEFAULT_TEMPLATE.slots[0]?.id || null);
  const objectUrlsRef = useRef(new Set());

  const allTemplates = useMemo(
    () => [
      ...TEMPLATES.filter((t) => !missingTemplateSrcs.has(t.src)),
      ...customTemplates,
    ],
    [customTemplates, missingTemplateSrcs]
  );

  const baseActiveTemplate = useMemo(
    () =>
      allTemplates.find((t) => t.id === activeTemplateId) ||
      allTemplates[0] ||
      DEFAULT_TEMPLATE,
    [allTemplates, activeTemplateId]
  );

  // Auto-discover templates in public/templates/ (and hide any deleted built-in entries)
  useEffect(() => {
    let cancelled = false;

    async function syncDiskTemplates() {
      try {
        const res = await fetch("/api/templates", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const diskItems = Array.isArray(data.templates) ? data.templates : [];
        if (cancelled) return;

        const diskFilenames = new Set(diskItems.map((item) => item.filename));
        const builtInFilenames = new Set(
          TEMPLATES.map((t) => getTemplateFilenameFromSrc(t.src)).filter(Boolean)
        );

        const missing = new Set();
        for (const tpl of TEMPLATES) {
          const fname = getTemplateFilenameFromSrc(tpl.src);
          if (fname && !diskFilenames.has(fname)) {
            missing.add(tpl.src);
          }
        }
        setMissingTemplateSrcs(missing);

        const extraItems = diskItems.filter((item) => !builtInFilenames.has(item.filename));
        const discovered = [];

        for (const item of extraItems) {
          if (cancelled) return;
          try {
            let naturalWidth = item.width;
            let naturalHeight = item.height;
            if (!naturalWidth || !naturalHeight) {
              const decoded = await decodeImageDimensions(item.src);
              naturalWidth = decoded.naturalWidth;
              naturalHeight = decoded.naturalHeight;
            }
            const isPng = item.filename.toLowerCase().endsWith(".png");
            const detectedSlots = isPng
              ? await detectTemplateCutouts(item.src, naturalWidth, naturalHeight)
              : [];
            discovered.push(
              buildCustomTemplate(
                item.filename,
                item.src,
                naturalWidth,
                naturalHeight,
                detectedSlots,
                {
                  id: `disk-${item.filename}`,
                  filename: item.filename,
                  persisted: true,
                  name: item.name,
                }
              )
            );
          } catch {
            // Skip unreadable image files without blocking other templates
          }
        }

        if (cancelled) return;

        if (discovered.length > 0) {
          setCustomTemplates((prev) => {
            const existingFilenames = new Set(
              prev.map((t) => t.filename).filter(Boolean)
            );
            const toAdd = discovered.filter((d) => !existingFilenames.has(d.filename));
            return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
          });
        }

        // If the currently active built-in template was deleted from disk, switch cleanly
        const activeBuiltIn = TEMPLATES.find((t) => t.id === currentDocRef.current.activeTemplateId);
        if (activeBuiltIn && missing.has(activeBuiltIn.src)) {
          const fallback =
            TEMPLATES.find((t) => !missing.has(t.src)) || discovered[0] || null;
          if (fallback) {
            setActiveTemplateId(fallback.id);
            setSelectedSlotId(fallback.slots[0]?.id || null);
          }
        }
      } catch {
        // Ignore network errors (e.g., offline) and keep configured templates
      }
    }

    syncDiskTemplates();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeTemplate = useMemo(() => {
    const mergedSlots = (baseActiveTemplate.slots || []).map((s) => {
      const ov = slotOverrides[`${baseActiveTemplate.id}:${s.id}`];
      return ov ? { ...s, ...ov } : s;
    });
    return {
      ...baseActiveTemplate,
      slots: mergedSlots,
      theme: themeOverride
        ? { ...(baseActiveTemplate.theme || {}), ...themeOverride }
        : baseActiveTemplate.theme,
    };
  }, [baseActiveTemplate, themeOverride, slotOverrides]);

  const activeBrandProfile = useMemo(
    () => brandProfiles.find((p) => p.id === activeBrandId) || brandProfiles[0],
    [brandProfiles, activeBrandId]
  );

  const assetCatalog = useMemo(
    () =>
      buildAssetCatalog({
        photosBySlot,
        placedObjects,
        uploadedImages,
        assetMeta,
        brandLogo: activeBrandProfile?.logo || null,
      }),
    [photosBySlot, placedObjects, uploadedImages, assetMeta, activeBrandProfile?.logo]
  );

  const uploadedAssets = useMemo(
    () => assetCatalog.filter((a) => a.source !== "builtin-object"),
    [assetCatalog]
  );

  const selectedObject = useMemo(
    () => placedObjects.find((o) => o.id === selectedObjectId) || null,
    [placedObjects, selectedObjectId]
  );

  const selectedText = useMemo(
    () => placedTexts.find((t) => t.id === selectedTextId) || null,
    [placedTexts, selectedTextId]
  );

  // Revoke all session object URLs only when the editor unmounts (so Undo/Redo keeps images valid)
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyRef.current.past.length > 0);
    setCanRedo(historyRef.current.future.length > 0);
  }, []);

  /**
   * Records the current document snapshot onto the undo stack before applying an edit.
   * Rapid consecutive edits sharing the same `coalesceKey` collapse into a single undo step.
   */
  const recordHistory = useCallback(
    (coalesceKey = null) => {
      const h = historyRef.current;
      const now = Date.now();
      const shouldCoalesce =
        coalesceKey &&
        h.lastKey === coalesceKey &&
        now - h.lastTime < COALESCE_WINDOW_MS &&
        h.past.length > 0;

      if (!shouldCoalesce) {
        const snapshot = { ...currentDocRef.current };
        h.past = [...h.past.slice(-(MAX_HISTORY_STEPS - 1)), snapshot];
      }

      h.future = [];
      h.lastKey = coalesceKey;
      h.lastTime = now;
      syncHistoryFlags();
    },
    [syncHistoryFlags]
  );

  const applySnapshot = useCallback(
    (snapshot) => {
      const validTemplate = allTemplates.find((t) => t.id === snapshot.activeTemplateId);
      const nextTemplate = validTemplate || DEFAULT_TEMPLATE;

      setActiveTemplateId(nextTemplate.id);
      setThemeOverride(snapshot.themeOverride || null);
      setSlotOverrides(snapshot.slotOverrides || {});
      setPhotosBySlot(snapshot.photosBySlot);
      setPlacedObjects(snapshot.placedObjects);
      setPlacedTexts(snapshot.placedTexts || []);
      setDetails(snapshot.details);
      setSelectedSlotId(nextTemplate.slots[0]?.id || null);

      // Clear selection if the restored state no longer contains that object or text
      setSelectedObjectId((prevId) =>
        prevId && snapshot.placedObjects.some((o) => o.id === prevId) ? prevId : null
      );
      setSelectedTextId((prevId) =>
        prevId && (snapshot.placedTexts || []).some((t) => t.id === prevId) ? prevId : null
      );
    },
    [allTemplates]
  );

  const handleUndo = useCallback(() => {
    const h = historyRef.current;
    if (h.past.length === 0) return;

    const previous = h.past[h.past.length - 1];
    h.past = h.past.slice(0, -1);
    h.future = [{ ...currentDocRef.current }, ...h.future.slice(0, MAX_HISTORY_STEPS - 1)];
    h.lastKey = null;
    h.lastTime = 0;

    applySnapshot(previous);
    syncHistoryFlags();
    setStatus({ type: "info", message: "Undid last change." });
  }, [applySnapshot, syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    const h = historyRef.current;
    if (h.future.length === 0) return;

    const next = h.future[0];
    h.future = h.future.slice(1);
    h.past = [...h.past.slice(-(MAX_HISTORY_STEPS - 1)), { ...currentDocRef.current }];
    h.lastKey = null;
    h.lastTime = 0;

    applySnapshot(next);
    syncHistoryFlags();
    setStatus({ type: "info", message: "Redid change." });
  }, [applySnapshot, syncHistoryFlags]);

  // Global keyboard shortcuts: Cmd/Ctrl+Z (Undo) and Cmd/Ctrl+Shift+Z or Ctrl+Y (Redo)
  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target;
      const isTextInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable) &&
        target.type !== "range";

      if (isTextInput) return;

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const getSlotById = useCallback(
    (slotId, template = activeTemplate) => {
      if (!template.slots || template.slots.length === 0) return null;
      return template.slots.find((s) => s.id === slotId) || template.slots[0];
    },
    [activeTemplate]
  );

  // --- Template handlers ---
  const handleSelectTemplate = useCallback(
    (templateId) => {
      const next = allTemplates.find((t) => t.id === templateId);
      if (!next || next.id === activeTemplateId) return;

      recordHistory();
      setActiveTemplateId(next.id);
      setThemeOverride(null);
      setSelectedSlotId(next.slots[0]?.id || null);

      setPhotosBySlot((prev) => {
        const updated = { ...prev };
        for (const slot of next.slots) {
          const photo = updated[slot.id];
          if (photo) {
            const clamped = clampOffsets(slot, photo, photo.offsetX, photo.offsetY, photo.zoom);
            updated[slot.id] = { ...photo, ...clamped };
          }
        }
        return updated;
      });

      setStatus({
        type: "info",
        message: next.isCustom
          ? `Switched to custom template "${next.name}".`
          : `Switched to "${next.name}" (${next.category}) template.`,
      });
    },
    [allTemplates, activeTemplateId, recordHistory]
  );

  const triggerCustomTemplateUpload = useCallback(() => {
    if (templateInputRef.current) {
      templateInputRef.current.value = "";
      templateInputRef.current.click();
    }
  }, []);

  const handleCustomTemplateChange = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      const isPng =
        file.type.toLowerCase() === "image/png" ||
        file.name.toLowerCase().endsWith(".png");

      if (!isPng) {
        setStatus({
          type: "error",
          message: "Custom templates must be PNG files with a transparent photo area.",
        });
        return;
      }

      const tempUrl = URL.createObjectURL(file);
      try {
        const { naturalWidth, naturalHeight } = await decodeImageDimensions(tempUrl);
        const detectedSlots = await detectTemplateCutouts(tempUrl, naturalWidth, naturalHeight);

        let finalSrc = tempUrl;
        let filename = null;
        let persisted = false;
        let displayName = null;

        try {
          const formData = new FormData();
          formData.append("file", file);
          const res = await fetch("/api/templates", { method: "POST", body: formData });
          const data = await res.json();
          if (res.ok && data?.persisted && data?.template?.src) {
            finalSrc = data.template.src;
            filename = data.template.filename;
            displayName = data.template.name;
            persisted = true;
            URL.revokeObjectURL(tempUrl);
          } else {
            objectUrlsRef.current.add(tempUrl);
          }
        } catch {
          objectUrlsRef.current.add(tempUrl);
        }

        const customTpl = buildCustomTemplate(
          file.name,
          finalSrc,
          naturalWidth,
          naturalHeight,
          detectedSlots,
          {
            id: persisted ? `disk-${filename}` : `custom-${Date.now()}`,
            filename,
            persisted,
            name: displayName || undefined,
          }
        );

        recordHistory();
        setCustomTemplates((prev) => [...prev, customTpl]);
        setActiveTemplateId(customTpl.id);
        setThemeOverride(null);
        setSelectedSlotId(customTpl.slots[0]?.id || null);
        setMode("edit");

        const savedNote = persisted
          ? " Saved to public/templates/ so it stays after refresh."
          : " Loaded for this session only.";
        setStatus({
          type: detectedSlots.length > 0 ? "success" : "info",
          message:
            detectedSlots.length === 1
              ? `Detected 1 photo cutout in "${customTpl.name}".${savedNote}`
              : detectedSlots.length > 1
              ? `Detected ${detectedSlots.length} photo cutouts in "${customTpl.name}".${savedNote}`
              : `Loaded "${customTpl.name}" as a full poster background.${savedNote}`,
        });
      } catch {
        URL.revokeObjectURL(tempUrl);
        setStatus({
          type: "error",
          message: `Could not open "${file.name}". Please choose a valid PNG template file.`,
        });
      }
    },
    [recordHistory]
  );

  const handleRemoveCustomTemplate = useCallback(
    async (templateId) => {
      const target = customTemplates.find((t) => t.id === templateId);
      const remaining = allTemplates.filter((t) => t.id !== templateId);

      if (target?.persisted && target?.filename) {
        try {
          const res = await fetch(
            `/api/templates?file=${encodeURIComponent(target.filename)}`,
            { method: "DELETE" }
          );
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            setStatus({
              type: "error",
              message: errData.error || `Could not delete "${target.name}" from public/templates/.`,
            });
            return;
          }
        } catch {
          setStatus({
            type: "error",
            message: `Could not delete "${target.name}" from public/templates/.`,
          });
          return;
        }
      }

      if (activeTemplateId === templateId) {
        recordHistory();
        const fallback = remaining[0] || DEFAULT_TEMPLATE;
        setActiveTemplateId(fallback.id);
        setSelectedSlotId(fallback.slots[0]?.id || null);
      }
      setCustomTemplates((prev) => prev.filter((t) => t.id !== templateId));
      setStatus({
        type: "info",
        message: target?.persisted
          ? `Deleted "${target.name}" from public/templates/.`
          : "Custom template removed.",
      });
    },
    [activeTemplateId, allTemplates, customTemplates, recordHistory]
  );

  // --- Objects handlers ---
  const handleAddBuiltInObject = useCallback(
    (preset) => {
      recordHistory();
      const { maxZ } = getLayerZBounds(
        currentDocRef.current.placedObjects,
        currentDocRef.current.placedTexts
      );
      const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const offset = (placedObjects.length % 5) * 60;
      const newObj =
        preset.kind === "shape"
          ? {
              id,
              kind: "shape",
              shapeType: preset.shapeType,
              name: preset.name,
              isCustom: false,
              x: Math.round(activeTemplate.width / 2) + offset,
              y: Math.round(activeTemplate.height * 0.38) + offset,
              width: preset.width,
              height: preset.height,
              aspectRatio: preset.width / preset.height,
              lockAspect: Boolean(preset.lockAspect),
              fillColor: preset.fillColor || "#2563eb",
              noFill: Boolean(preset.noFill),
              strokeColor: preset.strokeColor || "#0f172a",
              strokeWidth: preset.strokeWidth || 0,
              cornerRadius: preset.cornerRadius || 0,
              rotation: 0,
              opacity: 1,
              zIndex: maxZ + 1,
            }
          : {
              id,
              kind: "image",
              name: preset.name,
              src: preset.src,
              isCustom: false,
              x: Math.round(activeTemplate.width / 2) + offset,
              y: Math.round(activeTemplate.height * 0.34) + offset,
              width: preset.width,
              height: preset.height,
              aspectRatio: preset.width / preset.height,
              lockAspect: preset.lockAspect !== false,
              rotation: 0,
              opacity: 1,
              zIndex: maxZ + 1,
            };
      setPlacedObjects((prev) => [...prev, newObj]);
      setSelectedObjectId(id);
      setSelectedTextId(null);
      setMode("edit");
      setStatus({
        type: "success",
        message: `Added "${preset.name}". Drag to move or resize from the corner handle.`,
      });
    },
    [activeTemplate, placedObjects.length, recordHistory]
  );

  // --- Shared Images Library helper ---
  const addToImageLibrary = useCallback((entry) => {
    setUploadedImages((prev) => {
      if (
        prev.some(
          (item) =>
            item.objectUrl === entry.objectUrl ||
            (item.name === entry.name && item.size === entry.size && entry.size > 0)
        )
      ) {
        return prev;
      }
      return [entry, ...prev];
    });
  }, []);

  const handleUploadLibraryFiles = useCallback(
    async (filesInput) => {
      if (!filesInput) {
        if (libraryInputRef.current) {
          libraryInputRef.current.value = "";
          libraryInputRef.current.click();
        }
        return;
      }

      const files = Array.from(filesInput);
      if (files.length === 0) return;

      let addedCount = 0;
      const addedEntries = [];
      let lastError = null;

      for (const file of files) {
        const check = validateImageFile(file);
        if (!check.valid) {
          lastError = check.message;
          continue;
        }
        const tempUrl = URL.createObjectURL(file);
        try {
          const { naturalWidth, naturalHeight } = await decodeImageDimensions(tempUrl);
          objectUrlsRef.current.add(tempUrl);
          const entry = {
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            size: file.size || 0,
            file,
            objectUrl: tempUrl,
            naturalWidth,
            naturalHeight,
          };
          addToImageLibrary(entry);
          addedEntries.push(entry);
          addedCount += 1;
        } catch {
          URL.revokeObjectURL(tempUrl);
          lastError = `Could not open "${file.name}".`;
        }
      }

      if (addedCount > 0) {
        setStatus({
          type: lastError ? "warning" : "success",
          message: lastError
            ? `Added ${addedCount} image(s) to library. Note: ${lastError}`
            : `Added ${addedCount} image${addedCount > 1 ? "s" : ""} to your library. Click "To Slot" or "+ Layer" to use.`,
        });
      } else if (lastError) {
        setStatus({ type: "error", message: lastError });
      }
      return addedEntries;
    },
    [addToImageLibrary]
  );

  const handleUseLibraryImageInSlot = useCallback(
    (img) => {
      const slot = getSlotById(selectedSlotId);
      if (!slot) {
        setStatus({
          type: "warning",
          message: "This template has no photo cutout slot. Use '+ Layer' instead!",
        });
        return;
      }
      recordHistory();
      setPhotosBySlot((prev) => ({
        ...prev,
        [slot.id]: {
          file: img.file,
          name: img.name,
          objectUrl: img.objectUrl,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
        },
      }));
      setSelectedSlotId(slot.id);
      setSelectedObjectId(null);
      setSelectedTextId(null);
      setMode("edit");
      setStatus({
        type: "success",
        message: `Placed "${img.name}" into ${slot.label}. Use Fit All / Fill Area or drag corners to resize.`,
      });
    },
    [getSlotById, selectedSlotId, recordHistory]
  );

  const handleAddLibraryImageAsLayer = useCallback(
    (img) => {
      recordHistory();
      const { maxZ } = getLayerZBounds(
        currentDocRef.current.placedObjects,
        currentDocRef.current.placedTexts
      );
      const ar = img.naturalWidth / Math.max(1, img.naturalHeight);
      const targetW = Math.min(620, Math.max(280, Math.round(activeTemplate.width * 0.24)));
      const targetH = Math.round(targetW / ar);
      const cleanName = img.name.replace(/\.[^.]+$/, "").trim() || "Image Layer";
      const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      setPlacedObjects((prev) => [
        ...prev,
        {
          id,
          kind: "image",
          name: cleanName,
          src: img.objectUrl,
          isCustom: true,
          x: Math.round(activeTemplate.width / 2),
          y: Math.round(activeTemplate.height * 0.36),
          width: targetW,
          height: targetH,
          aspectRatio: ar,
          lockAspect: true,
          rotation: 0,
          opacity: 1,
          zIndex: maxZ + 1,
        },
      ]);
      setSelectedObjectId(id);
      setSelectedTextId(null);
      setMode("edit");
      setStatus({
        type: "success",
        message: `Added "${cleanName}" as a movable layer on the poster.`,
      });
    },
    [activeTemplate, recordHistory]
  );

  const handleRemoveLibraryImage = useCallback((imageId) => {
    setUploadedImages((prev) => prev.filter((item) => item.id !== imageId));
    setStatus({ type: "info", message: "Image removed from library." });
  }, []);

  const triggerCustomObjectUpload = useCallback(() => {
    if (objectInputRef.current) {
      objectInputRef.current.value = "";
      objectInputRef.current.click();
    }
  }, []);

  const handleCustomObjectChange = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      const check = validateImageFile(file);
      if (!check.valid) {
        setStatus({ type: "error", message: check.message });
        return;
      }

      const tempUrl = URL.createObjectURL(file);
      try {
        const { naturalWidth, naturalHeight } = await decodeImageDimensions(tempUrl);
        objectUrlsRef.current.add(tempUrl);
        addToImageLibrary({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: file.size || 0,
          file,
          objectUrl: tempUrl,
          naturalWidth,
          naturalHeight,
        });

        recordHistory();
        const aspectRatio = naturalWidth / naturalHeight;
        const targetWidth = Math.min(540, Math.max(280, Math.round(activeTemplate.width * 0.2)));
        const targetHeight = Math.round(targetWidth / aspectRatio);
        const cleanName = file.name.replace(/\.[^.]+$/, "").trim() || "Custom Object";
        const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        const { maxZ } = getLayerZBounds(
          currentDocRef.current.placedObjects,
          currentDocRef.current.placedTexts
        );
        setPlacedObjects((prev) => [
          ...prev,
          {
            id,
            kind: "image",
            name: cleanName,
            src: tempUrl,
            isCustom: true,
            x: Math.round(activeTemplate.width / 2),
            y: Math.round(activeTemplate.height * 0.35),
            width: targetWidth,
            height: targetHeight,
            aspectRatio,
            lockAspect: true,
            rotation: 0,
            opacity: 1,
            zIndex: maxZ + 1,
          },
        ]);
        setSelectedObjectId(id);
        setSelectedTextId(null);
        setMode("edit");
        setStatus({
          type: "success",
          message: `Added object "${cleanName}". Drag to position or resize.`,
        });
      } catch {
        URL.revokeObjectURL(tempUrl);
        setStatus({
          type: "error",
          message: `Could not load "${file.name}". Please choose a valid JPG or PNG file.`,
        });
      }
    },
    [activeTemplate, recordHistory, addToImageLibrary]
  );

  const handleUpdateObject = useCallback(
    (objectId, patch) => {
      const patchKey = Object.keys(patch).sort().join("-");
      recordHistory(`obj-${objectId}-${patchKey}`);
      setPlacedObjects((prev) =>
        prev.map((obj) => (obj.id === objectId ? { ...obj, ...patch } : obj))
      );
    },
    [recordHistory]
  );

  const handleMoveObjectLayer = useCallback(
    (objectId, direction) => {
      recordHistory();
      const { minZ, maxZ } = getLayerZBounds(
        currentDocRef.current.placedObjects,
        currentDocRef.current.placedTexts
      );
      const nextZ = direction === "front" ? maxZ + 1 : minZ - 1;
      setPlacedObjects((prev) =>
        prev.map((obj) => (obj.id === objectId ? { ...obj, zIndex: nextZ } : obj))
      );
      setStatus({
        type: "info",
        message: direction === "front" ? "Moved object to front." : "Sent object to back.",
      });
    },
    [recordHistory]
  );

  const handleDuplicateObject = useCallback(
    (objectId) => {
      recordHistory();
      const { maxZ } = getLayerZBounds(
        currentDocRef.current.placedObjects,
        currentDocRef.current.placedTexts
      );
      setPlacedObjects((prev) => {
        const target = prev.find((o) => o.id === objectId);
        if (!target) return prev;
        const copyId = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const copy = {
          ...target,
          id: copyId,
          x: Math.min(2300, target.x + 70),
          y: Math.min(3300, target.y + 70),
          zIndex: maxZ + 1,
        };
        setSelectedObjectId(copyId);
        return [...prev, copy];
      });
    },
    [recordHistory]
  );

  const handleRemoveObject = useCallback(
    (objectId) => {
      recordHistory();
      setPlacedObjects((prev) => prev.filter((o) => o.id !== objectId));
      if (selectedObjectId === objectId) {
        setSelectedObjectId(null);
      }
      setStatus({ type: "info", message: "Object removed from poster." });
    },
    [selectedObjectId, recordHistory]
  );

  // --- Text layer handlers ---
  const handleAddText = useCallback(
    (preset) => {
      recordHistory();
      const { maxZ } = getLayerZBounds(
        currentDocRef.current.placedObjects,
        currentDocRef.current.placedTexts
      );
      const id = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const offset = (placedTexts.length % 5) * 60;
      const defaultTextColor =
        preset.colorOverride || activeTemplate.theme?.shopName || "#0f172a";

      const newItem = {
        id,
        text: preset.sample || "Your Text Here",
        x: Math.round(activeTemplate.width / 2),
        y: Math.round(activeTemplate.height * 0.42) + offset,
        fontSize: preset.fontSize || 96,
        fontFamily: preset.fontFamily || "Inter",
        fontWeight: preset.fontWeight || "700",
        color: defaultTextColor,
        bgColor: preset.bgColor || "",
        align: preset.align || "center",
        rotation: 0,
        opacity: 1,
        zIndex: maxZ + 1,
      };
      setPlacedTexts((prev) => [...prev, newItem]);
      setSelectedTextId(id);
      setSelectedObjectId(null);
      setMode("edit");
      setStatus({
        type: "success",
        message: "Added text box. Drag to move or edit wording in the right panel.",
      });
      setTimeout(() => textInputRef.current?.focus(), 60);
    },
    [activeTemplate, placedTexts.length, recordHistory]
  );

  const handleUpdateText = useCallback(
    (textId, patch) => {
      const patchKey = Object.keys(patch).sort().join("-");
      recordHistory(`txt-${textId}-${patchKey}`);
      setPlacedTexts((prev) =>
        prev.map((item) => (item.id === textId ? { ...item, ...patch } : item))
      );
    },
    [recordHistory]
  );

  const handleMoveTextLayer = useCallback(
    (textId, direction) => {
      recordHistory();
      const { minZ, maxZ } = getLayerZBounds(
        currentDocRef.current.placedObjects,
        currentDocRef.current.placedTexts
      );
      const nextZ = direction === "front" ? maxZ + 1 : minZ - 1;
      setPlacedTexts((prev) =>
        prev.map((item) => (item.id === textId ? { ...item, zIndex: nextZ } : item))
      );
      setStatus({
        type: "info",
        message: direction === "front" ? "Moved text to front." : "Sent text to back.",
      });
    },
    [recordHistory]
  );

  const handleDuplicateText = useCallback(
    (textId) => {
      recordHistory();
      const { maxZ } = getLayerZBounds(
        currentDocRef.current.placedObjects,
        currentDocRef.current.placedTexts
      );
      setPlacedTexts((prev) => {
        const target = prev.find((t) => t.id === textId);
        if (!target) return prev;
        const copyId = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const copy = {
          ...target,
          id: copyId,
          x: Math.min(2300, target.x + 60),
          y: Math.min(3300, target.y + 80),
          zIndex: maxZ + 1,
        };
        setSelectedTextId(copyId);
        return [...prev, copy];
      });
    },
    [recordHistory]
  );

  const handleRemoveText = useCallback(
    (textId) => {
      recordHistory();
      setPlacedTexts((prev) => prev.filter((t) => t.id !== textId));
      if (selectedTextId === textId) setSelectedTextId(null);
      setStatus({ type: "info", message: "Text layer removed from poster." });
    },
    [selectedTextId, recordHistory]
  );

  // --- Photo slot handlers ---
  const handleFileForSlot = useCallback(
    async (slotId, file) => {
      const check = validateImageFile(file);
      if (!check.valid) {
        setStatus({ type: "error", message: check.message });
        return;
      }

      const tempUrl = URL.createObjectURL(file);
      try {
        const { naturalWidth, naturalHeight } = await decodeImageDimensions(tempUrl);
        objectUrlsRef.current.add(tempUrl);
        addToImageLibrary({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: file.size || 0,
          file,
          objectUrl: tempUrl,
          naturalWidth,
          naturalHeight,
        });

        recordHistory();
        setPhotosBySlot((prev) => ({
          ...prev,
          [slotId]: {
            file,
            name: file.name,
            objectUrl: tempUrl,
            naturalWidth,
            naturalHeight,
            zoom: 1,
            offsetX: 0,
            offsetY: 0,
          },
        }));

        setSelectedSlotId(slotId);
        setSelectedObjectId(null);
        setMode("edit");
        setStatus({
          type: "success",
          message: `Loaded "${file.name}". Drag to frame your photo or scroll/slide to zoom.`,
        });
      } catch {
        URL.revokeObjectURL(tempUrl);
        setStatus({
          type: "error",
          message: `Could not open "${file.name}". The file may be corrupted or unsupported.`,
        });
      }
    },
    [recordHistory]
  );

  const triggerUpload = useCallback(
    (slotId = selectedSlotId) => {
      pendingUploadSlotRef.current = slotId;
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
        fileInputRef.current.click();
      }
    },
    [selectedSlotId]
  );

  const handleFileInputChange = useCallback(
    (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      handleFileForSlot(pendingUploadSlotRef.current, file);
    },
    [handleFileForSlot]
  );

  const handleRemovePhoto = useCallback(
    (slotId) => {
      if (!currentDocRef.current.photosBySlot[slotId]) return;
      recordHistory();
      setPhotosBySlot((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
      setMode("edit");
      setStatus({ type: "info", message: "Photo removed from the slot." });
    },
    [recordHistory]
  );

  const handlePan = useCallback(
    (slotId, nextOffsetX, nextOffsetY) => {
      const slot = getSlotById(slotId);
      const photo = currentDocRef.current.photosBySlot[slotId];
      if (!photo) return;
      const clamped = clampOffsets(slot, photo, nextOffsetX, nextOffsetY, photo.zoom);
      if (clamped.offsetX === photo.offsetX && clamped.offsetY === photo.offsetY) {
        return;
      }

      recordHistory(`pan-${slotId}`);
      setPhotosBySlot((prev) => {
        const current = prev[slotId];
        if (!current) return prev;
        return {
          ...prev,
          [slotId]: { ...current, ...clamped },
        };
      });
    },
    [getSlotById, recordHistory]
  );

  const handleZoomChange = useCallback(
    (slotId, rawZoom) => {
      const slot = getSlotById(slotId);
      const photo = currentDocRef.current.photosBySlot[slotId];
      if (!photo) return;
      const nextZoom = clampZoom(rawZoom);
      if (nextZoom === photo.zoom) return;

      recordHistory(`zoom-${slotId}`);
      const clamped = clampOffsets(slot, photo, photo.offsetX, photo.offsetY, nextZoom);
      setPhotosBySlot((prev) => {
        const current = prev[slotId];
        if (!current) return prev;
        return {
          ...prev,
          [slotId]: {
            ...current,
            zoom: nextZoom,
            ...clamped,
          },
        };
      });
    },
    [getSlotById, recordHistory]
  );

  const handleResetFit = useCallback(
    (slotId) => {
      if (!currentDocRef.current.photosBySlot[slotId]) return;
      recordHistory();
      setPhotosBySlot((prev) => {
        const photo = prev[slotId];
        if (!photo) return prev;
        return {
          ...prev,
          [slotId]: {
            ...photo,
            zoom: 1,
            offsetX: 0,
            offsetY: 0,
            rotation: 0,
            flipX: false,
            bgColor: "#ffffff",
          },
        };
      });
      setStatus({ type: "info", message: "Photo position, zoom, and rotation reset." });
    },
    [recordHistory]
  );

  const handleFitPhoto = useCallback(
    (slotId, fitMode) => {
      const slot = getSlotById(slotId);
      const photo = currentDocRef.current.photosBySlot[slotId];
      if (!slot || !photo) return;

      recordHistory();
      if (fitMode === "fit") {
        const nextZoom = getContainZoom(slot, photo.naturalWidth, photo.naturalHeight);
        setPhotosBySlot((prev) => ({
          ...prev,
          [slotId]: { ...prev[slotId], zoom: nextZoom, offsetX: 0, offsetY: 0 },
        }));
        setStatus({ type: "info", message: "Fitted entire photo inside the frame." });
      } else if (fitMode === "fill") {
        setPhotosBySlot((prev) => ({
          ...prev,
          [slotId]: { ...prev[slotId], zoom: 1, offsetX: 0, offsetY: 0 },
        }));
        setStatus({ type: "info", message: "Filled the entire frame with photo." });
      } else if (fitMode === "center") {
        setPhotosBySlot((prev) => ({
          ...prev,
          [slotId]: { ...prev[slotId], offsetX: 0, offsetY: 0 },
        }));
      }
    },
    [getSlotById, recordHistory]
  );

  const handleRotatePhoto = useCallback(
    (slotId, degrees) => {
      if (!currentDocRef.current.photosBySlot[slotId]) return;
      recordHistory(`rotate-${slotId}`);
      setPhotosBySlot((prev) => {
        const photo = prev[slotId];
        if (!photo) return prev;
        return { ...prev, [slotId]: { ...photo, rotation: degrees } };
      });
    },
    [recordHistory]
  );

  const handleFlipPhoto = useCallback(
    (slotId) => {
      if (!currentDocRef.current.photosBySlot[slotId]) return;
      recordHistory();
      setPhotosBySlot((prev) => {
        const photo = prev[slotId];
        if (!photo) return prev;
        return { ...prev, [slotId]: { ...photo, flipX: !photo.flipX } };
      });
    },
    [recordHistory]
  );

  const handlePhotoBackdropChange = useCallback(
    (slotId, bgColor) => {
      if (!currentDocRef.current.photosBySlot[slotId]) return;
      recordHistory();
      setPhotosBySlot((prev) => {
        const photo = prev[slotId];
        if (!photo) return prev;
        return { ...prev, [slotId]: { ...photo, bgColor } };
      });
    },
    [recordHistory]
  );

  const handleUpdateSlot = useCallback(
    (slotId, patch) => {
      recordHistory(`slot-${activeTemplateId}-${slotId}`);
      const key = `${activeTemplateId}:${slotId}`;
      setSlotOverrides((prev) => ({
        ...prev,
        [key]: { ...(prev[key] || {}), ...patch },
      }));
    },
    [activeTemplateId, recordHistory]
  );

  const handleResetSlot = useCallback(
    (slotId) => {
      const key = `${activeTemplateId}:${slotId}`;
      recordHistory();
      setSlotOverrides((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setStatus({ type: "info", message: "Upload area reset to template default." });
    },
    [activeTemplateId, recordHistory]
  );

  const handleDetailChange = useCallback(
    (field, value) => {
      recordHistory(`detail-${field}`);
      setDetails((prev) => ({ ...prev, [field]: value }));
    },
    [recordHistory]
  );

  const handleCanvasContextMenu = useCallback(
    (e, target) => {
      const x = e.clientX;
      const y = e.clientY;

      if (target.type === "text") {
        const textItem = placedTexts.find((t) => t.id === target.id);
        if (!textItem) return;
        const snippet = (textItem.text || "").replace(/\n/g, " ").trim().slice(0, 22) || "Text Layer";
        setSelectedTextId(textItem.id);
        setSelectedObjectId(null);
        setContextMenu({
          x,
          y,
          title: `Text · ${snippet}`,
          items: [
            {
              label: "Edit Text",
              onClick: () => setTimeout(() => textInputRef.current?.focus(), 40),
            },
            {
              label: "Duplicate",
              onClick: () => handleDuplicateText(textItem.id),
            },
            { divider: true },
            {
              label: "Bring to Front",
              onClick: () => handleMoveTextLayer(textItem.id, "front"),
            },
            {
              label: "Send to Back",
              onClick: () => handleMoveTextLayer(textItem.id, "back"),
            },
            { divider: true },
            {
              label: "Delete Text",
              danger: true,
              onClick: () => handleRemoveText(textItem.id),
            },
          ],
        });
        return;
      }

      if (target.type === "object") {
        const obj = placedObjects.find((o) => o.id === target.id);
        if (!obj) return;
        setSelectedObjectId(obj.id);
        setSelectedTextId(null);
        setContextMenu({
          x,
          y,
          title: `Object · ${obj.name}`,
          items: [
            {
              label: "Duplicate",
              onClick: () => handleDuplicateObject(obj.id),
            },
            { divider: true },
            {
              label: "Bring to Front",
              onClick: () => handleMoveObjectLayer(obj.id, "front"),
            },
            {
              label: "Send to Back",
              onClick: () => handleMoveObjectLayer(obj.id, "back"),
            },
            { divider: true },
            {
              label: "Delete Object",
              danger: true,
              onClick: () => handleRemoveObject(obj.id),
            },
          ],
        });
        return;
      }

      if (target.type === "photo") {
        const slot = getSlotById(target.id);
        const hasPhoto = Boolean(photosBySlot[slot.id]);
        setSelectedSlotId(slot.id);
        setSelectedObjectId(null);
        setSelectedTextId(null);
        setContextMenu({
          x,
          y,
          title: slot.label,
          items: hasPhoto
            ? [
                {
                  label: "Replace Photo",
                  onClick: () => triggerUpload(slot.id),
                },
                {
                  label: "Reset Position & Zoom",
                  onClick: () => handleResetFit(slot.id),
                },
                { divider: true },
                {
                  label: "Add Text Box",
                  onClick: () => {
                    setLeftTab("text");
                    handleAddText({
                      sample: "NEW TEXT",
                      fontSize: 110,
                      fontWeight: "800",
                      bgColor: "",
                      align: "center",
                    });
                  },
                },
                {
                  label: "Add Object...",
                  onClick: () => setLeftTab("objects"),
                },
                { divider: true },
                {
                  label: "Remove Photo",
                  danger: true,
                  onClick: () => handleRemovePhoto(slot.id),
                },
              ]
            : [
                {
                  label: "Upload Photo",
                  onClick: () => triggerUpload(slot.id),
                },
                { divider: true },
                {
                  label: "Add Text Box",
                  onClick: () => {
                    setLeftTab("text");
                    handleAddText({
                      sample: "NEW TEXT",
                      fontSize: 110,
                      fontWeight: "800",
                      bgColor: "",
                      align: "center",
                    });
                  },
                },
                {
                  label: "Add Object...",
                  onClick: () => setLeftTab("objects"),
                },
              ],
        });
        return;
      }

      // Default poster canvas menu
      setContextMenu({
        x,
        y,
        title: "Poster",
        items: [
          {
            label: "Add Text Box",
            onClick: () => {
              setLeftTab("text");
              handleAddText({
                sample: "NEW TEXT",
                fontSize: 110,
                fontWeight: "800",
                bgColor: "",
                align: "center",
              });
            },
          },
          {
            label: "Add Object...",
            onClick: () => setLeftTab("objects"),
          },
          {
            label: "Change Template...",
            onClick: () => setLeftTab("templates"),
          },
          { divider: true },
          {
            label: "Undo",
            shortcut: "⌘Z",
            disabled: !canUndo,
            onClick: handleUndo,
          },
          {
            label: "Redo",
            shortcut: "⌘⇧Z",
            disabled: !canRedo,
            onClick: handleRedo,
          },
          { divider: true },
          {
            label: mode === "preview" ? "Back to Edit Mode" : "Preview Final Poster",
            onClick: () => setMode((m) => (m === "preview" ? "edit" : "preview")),
          },
        ],
      });
    },
    [
      placedTexts,
      placedObjects,
      photosBySlot,
      getSlotById,
      canUndo,
      canRedo,
      mode,
      handleDuplicateText,
      handleMoveTextLayer,
      handleRemoveText,
      handleDuplicateObject,
      handleMoveObjectLayer,
      handleRemoveObject,
      handleResetFit,
      handleRemovePhoto,
      handleAddText,
      handleUndo,
      handleRedo,
      triggerUpload,
    ]
  );

  // --- Brand Kit & AI handlers ---
  const handleUpdateBrandProfile = useCallback((profileId, patch) => {
    setBrandProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, ...patch } : p))
    );
  }, []);

  const handleCreateBrandProfile = useCallback(() => {
    const id = `brand-${Date.now()}`;
    const next = {
      ...DEFAULT_BRAND_PROFILES[0],
      id,
      businessName: `New Business ${brandProfiles.length + 1}`,
      extraInstructions: [],
    };
    setBrandProfiles((prev) => [...prev, next]);
    setActiveBrandId(id);
  }, [brandProfiles.length]);

  const handleDeleteBrandProfile = useCallback(
    (profileId) => {
      if (brandProfiles.length <= 1) return;
      const remaining = brandProfiles.filter((p) => p.id !== profileId);
      setBrandProfiles(remaining);
      if (activeBrandId === profileId) setActiveBrandId(remaining[0].id);
    },
    [brandProfiles, activeBrandId]
  );

  const handleUpdateAssetMeta = useCallback((key, patch) => {
    setAssetMeta((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || {}), ...patch },
    }));
  }, []);

  const handleApplyBrandDefaults = useCallback(() => {
    if (!activeBrandProfile) return;
    recordHistory();
    if (
      activeBrandProfile.preferredTemplateId &&
      allTemplates.some((t) => t.id === activeBrandProfile.preferredTemplateId)
    ) {
      setActiveTemplateId(activeBrandProfile.preferredTemplateId);
    }
    if (activeBrandProfile.theme) {
      setThemeOverride({ ...activeBrandProfile.theme });
    }
    if (activeBrandProfile.defaultDetails) {
      setDetails((prev) => ({
        ...prev,
        ...activeBrandProfile.defaultDetails,
      }));
    }
    setBrandKitOpen(false);
    setStatus({
      type: "success",
      message: `Applied "${activeBrandProfile.businessName}" brand defaults to the poster.`,
    });
  }, [activeBrandProfile, allTemplates, recordHistory]);

  const handleCreatePosterFromBrandKit = useCallback(
    async ({ templateId, selectedImageIds = [], includeLogo = true, useAi = true, posterPrompt = "" }) => {
      const targetTpl =
        allTemplates.find((t) => t.id === templateId) || allTemplates[0] || DEFAULT_TEMPLATE;
      if (!targetTpl) {
        return { ok: false, message: "No template is available to create a poster." };
      }

      const selectedImgs = selectedImageIds
        .map((id) => uploadedImages.find((img) => img.id === id))
        .filter(Boolean);

      recordHistory();

      // 1. Prepare Brand Kit theme + details locally (0 tokens)
      const nextTheme = activeBrandProfile?.theme ? { ...activeBrandProfile.theme } : null;
      const nextDetails = {
        ...currentDocRef.current.details,
        ...(activeBrandProfile?.defaultDetails || {}),
      };

      // 2. Build crisp copy locally FIRST (0 tokens!)
      let finalCopy = extractLocalCopyFromBrief(
        posterPrompt,
        nextDetails,
        activeBrandProfile,
        targetTpl
      );

      let tokensUsed = 0;
      let aiNote = "";
      let aiWarning = false;

      // 3. Optional ultra-low-token text-only AI copy polish (~100–160 tokens, ZERO images/coordinates!)
      if (useAi) {
        setIsAiBusy(true);
        try {
          const copyPayload = buildMinimalCopyPayload({
            brandProfile: activeBrandProfile,
            template: targetTpl,
            brief: posterPrompt,
            details: nextDetails,
          });
          const res = await fetch("/api/edit-poster", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemPrompt: copyPayload.systemPrompt,
              userMessage: copyPayload.userMessage,
            }),
          });
          const data = await res.json();
          if (res.ok && data?.patch) {
            finalCopy = mergeAiCopy(finalCopy, data.patch);
            tokensUsed = data.usage?.totalTokenCount || 0;
            aiNote = tokensUsed ? ` · AI copy: ${tokensUsed} tok` : " · AI copy applied";
          } else {
            aiWarning = true;
            aiNote = ` · built locally (AI skipped: ${data?.error || "unavailable"})`;
          }
        } catch {
          aiWarning = true;
          aiNote = " · built locally (AI unreachable)";
        } finally {
          setIsAiBusy(false);
        }
      }

      // Sync extracted/polished price into poster details too
      if (finalCopy.price) {
        nextDetails.price = finalCopy.price;
      }

      // 4. Assemble the FULL poster locally using website assets (0 AI layout tokens!)
      const composed = composeLocalPosterLayout({
        template: targetTpl,
        brandProfile: activeBrandProfile,
        details: nextDetails,
        selectedImages: selectedImgs,
        existingPhotosBySlot: currentDocRef.current.photosBySlot,
        includeLogo,
        copy: finalCopy,
      });

      setActiveTemplateId(targetTpl.id);
      setThemeOverride(nextTheme);
      setDetails(nextDetails);
      setPhotosBySlot(composed.photosBySlot);
      setPlacedObjects(composed.objects);
      setPlacedTexts(composed.texts);
      setSelectedSlotId(targetTpl.slots?.[0]?.id || null);
      setSelectedObjectId(null);
      setSelectedTextId(null);
      setMode("edit");

      const parts = [`"${targetTpl.name}"`];
      if (includeLogo && activeBrandProfile?.logo?.dataUrl) parts.push("logo");
      if (selectedImgs.length > 0) {
        parts.push(`${selectedImgs.length} image${selectedImgs.length > 1 ? "s" : ""}`);
      }
      parts.push(`${composed.stylePreset} layout`);

      const msg = useAi
        ? `Created poster (${parts.join(", ")})${aiNote}.`
        : `Created poster locally with 0 AI tokens (${parts.join(", ")}).`;

      setStatus({
        type: aiWarning ? "warning" : "success",
        message: `${msg} Press ⌘Z to undo.`,
      });
      return { ok: true, warning: aiWarning, message: msg };
    },
    [allTemplates, uploadedImages, activeBrandProfile, recordHistory]
  );

  const handleRunEditPoster = useCallback(
    async (userPrompt, payload) => {
      setIsAiBusy(true);
      setStatus({ type: "info", message: "Asking Gemini for a poster edit patch..." });
      try {
        const res = await fetch("/api/edit-poster", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemPrompt: payload.systemPrompt,
            userMessage: payload.userMessage,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setStatus({ type: data.missingKey ? "warning" : "error", message: data.error });
          return;
        }

        const result = normalizeAiPatch(data.patch, {
          templates: allTemplates,
          assetCatalog,
          activeTemplate,
          placedObjects: currentDocRef.current.placedObjects,
          placedTexts: currentDocRef.current.placedTexts,
        });
        if (!result.valid) {
          setStatus({ type: "warning", message: result.reason });
          return;
        }

        const p = result.patch;
        recordHistory();

        if (p.templateId) {
          const tpl = allTemplates.find((t) => t.id === p.templateId);
          setActiveTemplateId(p.templateId);
          if (tpl) setSelectedSlotId(tpl.slots[0]?.id || null);
        }
        if (p.themePatch) {
          setThemeOverride((prev) => ({ ...(prev || {}), ...p.themePatch }));
        }
        if (p.detailsPatch) {
          setDetails((prev) => ({ ...prev, ...p.detailsPatch }));
        }

        // Adjust template cutout slot area bounds (move/resize/round)
        if (p.updateSlots.length > 0) {
          const targetTplId = p.templateId || activeTemplate.id;
          setSlotOverrides((prev) => {
            const nextOv = { ...prev };
            for (const us of p.updateSlots) {
              const key = `${targetTplId}:${us.slotId}`;
              nextOv[key] = { ...(nextOv[key] || {}), ...us.patch };
            }
            return nextOv;
          });
        }

        // Place uploaded images into detected cutout slot(s)
        if (p.setSlotPhotos.length > 0) {
          setPhotosBySlot((prev) => {
            const nextPhotos = { ...prev };
            for (const sp of p.setSlotPhotos) {
              nextPhotos[sp.slotId] = {
                file: null,
                name: sp.asset.name,
                objectUrl: sp.asset.src,
                naturalWidth: sp.asset.width || 1000,
                naturalHeight: sp.asset.height || 1000,
                zoom: 1,
                offsetX: 0,
                offsetY: 0,
              };
            }
            return nextPhotos;
          });
        }

        // Adjust photo framing / fit / zoom / rotation / flip / backdrop
        if (p.adjustPhotos.length > 0) {
          setPhotosBySlot((prev) => {
            const nextPhotos = { ...prev };
            const targetTpl =
              (p.templateId && allTemplates.find((t) => t.id === p.templateId)) ||
              activeTemplate;
            for (const ap of p.adjustPhotos) {
              const photo = nextPhotos[ap.slotId];
              const slot =
                targetTpl.slots?.find((s) => s.id === ap.slotId) || targetTpl.slots?.[0];
              if (!photo || !slot) continue;

              const updated = { ...photo };
              if (ap.patch.fitMode === "fit") {
                updated.zoom = getContainZoom(slot, photo.naturalWidth, photo.naturalHeight);
                updated.offsetX = 0;
                updated.offsetY = 0;
              } else if (ap.patch.fitMode === "fill") {
                updated.zoom = 1;
                updated.offsetX = 0;
                updated.offsetY = 0;
              } else if (ap.patch.fitMode === "center") {
                updated.offsetX = 0;
                updated.offsetY = 0;
              }

              if (ap.patch.zoom !== undefined) updated.zoom = ap.patch.zoom;
              if (ap.patch.offsetX !== undefined) updated.offsetX = ap.patch.offsetX;
              if (ap.patch.offsetY !== undefined) updated.offsetY = ap.patch.offsetY;
              if (ap.patch.rotation !== undefined) updated.rotation = ap.patch.rotation;
              if (ap.patch.flipX !== undefined) updated.flipX = ap.patch.flipX;
              if (ap.patch.bgColor !== undefined) updated.bgColor = ap.patch.bgColor;

              const clamped = clampOffsets(
                slot,
                updated,
                updated.offsetX || 0,
                updated.offsetY || 0,
                updated.zoom
              );
              nextPhotos[ap.slotId] = { ...updated, ...clamped };
            }
            return nextPhotos;
          });
        }

        let { maxZ } = getLayerZBounds(
          currentDocRef.current.placedObjects,
          currentDocRef.current.placedTexts
        );

        // Apply object removals, updates, and additions
        if (
          p.removeObjectIds.length > 0 ||
          p.updateObjects.length > 0 ||
          p.addObjects.length > 0
        ) {
          const removeSet = new Set(p.removeObjectIds);
          const updateMap = new Map(p.updateObjects.map((u) => [u.id, u.patch]));
          const addedObjs = p.addObjects.map((o, idx) => {
            maxZ += 1;
            return {
              ...o,
              id: `obj-ai-${Date.now()}-${idx}`,
              zIndex: maxZ,
            };
          });
          setPlacedObjects((prev) => {
            const kept = prev
              .filter((o) => !removeSet.has(o.id))
              .map((o) => {
                const patch = updateMap.get(o.id);
                return patch ? { ...o, ...patch } : o;
              });
            return [...kept, ...addedObjs];
          });
          if (selectedObjectId && removeSet.has(selectedObjectId)) {
            setSelectedObjectId(null);
          }
        }

        // Apply text removals, updates, and additions
        if (
          p.removeTextIds.length > 0 ||
          p.updateTexts.length > 0 ||
          p.addTexts.length > 0
        ) {
          const removeSet = new Set(p.removeTextIds);
          const updateMap = new Map(p.updateTexts.map((u) => [u.id, u.patch]));
          const addedTxts = p.addTexts.map((t, idx) => {
            maxZ += 1;
            return {
              ...t,
              id: `txt-ai-${Date.now()}-${idx}`,
              zIndex: maxZ,
            };
          });
          setPlacedTexts((prev) => {
            const kept = prev
              .filter((t) => !removeSet.has(t.id))
              .map((t) => {
                const patch = updateMap.get(t.id);
                return patch ? { ...t, ...patch } : t;
              });
            return [...kept, ...addedTxts];
          });
          if (selectedTextId && removeSet.has(selectedTextId)) {
            setSelectedTextId(null);
          }
        }

        const tokInfo = data.usage?.totalTokenCount
          ? ` (${data.usage.totalTokenCount} tok)`
          : "";
        setStatus({
          type: "success",
          message: `AI applied: ${p.summary.join(", ")}${tokInfo}. Press ⌘Z to undo.`,
        });
      } catch (err) {
        setStatus({
          type: "error",
          message: err?.message || "Failed to contact /api/edit-poster.",
        });
      } finally {
        setIsAiBusy(false);
      }
    },
    [allTemplates, assetCatalog, activeTemplate, selectedObjectId, selectedTextId, recordHistory]
  );

  const handleRunGenerateImage = useCallback(
    async ({ prompt, rawPrompt, target, referenceAsset }) => {
      setIsAiBusy(true);
      setStatus({
        type: "info",
        message: referenceAsset
          ? `Generating image with @${referenceAsset.id} reference...`
          : "Generating image with Gemini...",
      });
      try {
        let referenceImage = null;
        if (referenceAsset?.src) {
          referenceImage = await urlToInlineData(referenceAsset.src);
        }

        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, target, referenceImage }),
        });
        const data = await res.json();
        if (!res.ok) {
          setStatus({ type: data.missingKey ? "warning" : "error", message: data.error });
          return;
        }

        const safeSlug = rawPrompt.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20) || "ai-image";
        const file = await dataUrlToFile(data.dataUrl, `${safeSlug}.png`);

        if (target === "object" || !activeTemplate.slots?.[0]) {
          const tempUrl = URL.createObjectURL(file);
          const { naturalWidth, naturalHeight } = await decodeImageDimensions(tempUrl);
          objectUrlsRef.current.add(tempUrl);
          recordHistory();
          const { maxZ } = getLayerZBounds(
            currentDocRef.current.placedObjects,
            currentDocRef.current.placedTexts
          );
          const ar = naturalWidth / naturalHeight;
          const w = target === "object" ? 480 : Math.round(activeTemplate.width * 0.55);
          const id = `obj-ai-${Date.now()}`;
          setPlacedObjects((prev) => [
            ...prev,
            {
              id,
              kind: "image",
              name: safeSlug,
              src: tempUrl,
              isCustom: true,
              x: Math.round(activeTemplate.width / 2),
              y: Math.round(activeTemplate.height * 0.36),
              width: w,
              height: Math.round(w / ar),
              aspectRatio: ar,
              lockAspect: true,
              rotation: 0,
              opacity: 1,
              zIndex: maxZ + 1,
            },
          ]);
          setSelectedObjectId(id);
          setSelectedTextId(null);
          setStatus({
            type: "success",
            message:
              target === "object"
                ? `Generated object "${safeSlug}" and added to poster.`
                : `Generated "${safeSlug}" and added as a layer (this template has no photo cutout).`,
          });
        } else {
          await handleFileForSlot(activeTemplate.slots[0].id, file);
        }
      } catch (err) {
        setStatus({
          type: "error",
          message: err?.message || "Failed to generate image.",
        });
      } finally {
        setIsAiBusy(false);
      }
    },
    [activeTemplate, handleFileForSlot, recordHistory]
  );

  const handleDownload = useCallback(async () => {
    const check = validateExportReady(activeTemplate.slots, photosBySlot);
    if (!check.ready) {
      setStatus({ type: "warning", message: check.message });
      return;
    }

    setIsExporting(true);
    setStatus(null);
    try {
      const result = await exportPosterToPng(
        activeTemplate,
        photosBySlot,
        details,
        placedObjects,
        placedTexts
      );
      const sizeMb = (result.bytes / (1024 * 1024)).toFixed(2);
      setStatus({
        type: "success",
        message: `Downloaded ${activeTemplate.outputFilename} (${result.width} × ${result.height} px · ${sizeMb} MB).`,
      });
    } catch (err) {
      setStatus({
        type: "error",
        message: err?.message || "Something went wrong while exporting your poster.",
      });
    } finally {
      setIsExporting(false);
    }
  }, [activeTemplate, photosBySlot, details, placedObjects, placedTexts]);

  const activeSlot = getSlotById(selectedSlotId);
  const activePhoto = activeSlot ? photosBySlot[activeSlot.id] || null : null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      {/* Top header bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold tracking-tight text-white">
            AP
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold leading-tight text-slate-900">
              APPTANT Poster Editor
            </h1>
            <p className="truncate text-[11px] leading-tight text-slate-500">
              {activeTemplate.name} · {activeTemplate.category}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {/* Brand Kit button */}
          <button
            type="button"
            onClick={() => setBrandKitOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6l-5 3.6 1.9-5.8L4 8.8h6.1L12 3z" />
            </svg>
            <span className="hidden sm:inline">Brand Kit</span>
          </button>

          {/* Undo / Redo controls */}
          <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 ring-1 ring-slate-200/80">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo (Ctrl/Cmd+Z)"
              aria-label="Undo"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-700 transition hover:bg-white hover:text-slate-900 hover:shadow-xs disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:shadow-none cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 14L4 9l5-5" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 20v-7a4 4 0 00-4-4H4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo (Ctrl/Cmd+Shift+Z)"
              aria-label="Redo"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-700 transition hover:bg-white hover:text-slate-900 hover:shadow-xs disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:shadow-none cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 14l5-5-5-5" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 20v-7a4 4 0 014-4h12" />
              </svg>
            </button>
          </div>

          {/* Mode switcher */}
          <div
            className="inline-flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-slate-200/80"
            role="tablist"
            aria-label="Editor view mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "edit"}
              onClick={() => setMode("edit")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                mode === "edit"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "preview"}
              onClick={() => setMode("preview")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                mode === "preview"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Preview
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-column editor workspace: Templates/Objects | Canvas | Controls */}
      <main className="flex flex-1 flex-col lg:flex-row">
        <TemplatePicker
          activeTab={leftTab}
          onChangeTab={setLeftTab}
          templates={allTemplates}
          activeTemplateId={activeTemplate.id}
          activeTemplate={activeTemplate}
          onSelectTemplate={handleSelectTemplate}
          onUploadCustomTemplate={triggerCustomTemplateUpload}
          onRemoveCustomTemplate={handleRemoveCustomTemplate}
          uploadedImages={uploadedImages}
          hasActiveSlot={Boolean(activeSlot)}
          activeSlotLabel={activeSlot?.label || ""}
          onUploadLibraryImages={handleUploadLibraryFiles}
          onUseImageInSlot={handleUseLibraryImageInSlot}
          onAddImageAsLayer={handleAddLibraryImageAsLayer}
          onRemoveLibraryImage={handleRemoveLibraryImage}
          placedObjects={placedObjects}
          selectedObjectId={selectedObjectId}
          onAddBuiltInObject={handleAddBuiltInObject}
          onUploadCustomObject={triggerCustomObjectUpload}
          onSelectObject={(id) => {
            setSelectedObjectId(id);
            setSelectedTextId(null);
            setMode("edit");
          }}
          onRemoveObject={handleRemoveObject}
          placedTexts={placedTexts}
          selectedTextId={selectedTextId}
          onAddText={handleAddText}
          onSelectText={(id) => {
            setSelectedTextId(id);
            setSelectedObjectId(null);
            setMode("edit");
          }}
          onRemoveText={handleRemoveText}
          brandProfile={activeBrandProfile}
          details={details}
          photosBySlot={photosBySlot}
          assetCatalog={assetCatalog}
          isAiBusy={isAiBusy}
          onOpenBrandKit={() => setBrandKitOpen(true)}
          onRunEditPoster={handleRunEditPoster}
          onRunGenerateImage={handleRunGenerateImage}
        />

        <PosterCanvas
          template={activeTemplate}
          photosBySlot={photosBySlot}
          details={details}
          placedObjects={placedObjects}
          placedTexts={placedTexts}
          selectedSlotId={selectedSlotId}
          selectedObjectId={selectedObjectId}
          selectedTextId={selectedTextId}
          mode={mode}
          onSelectSlot={setSelectedSlotId}
          onSelectObject={(id) => {
            setSelectedObjectId(id);
            if (id) setSelectedTextId(null);
          }}
          onUpdateObject={handleUpdateObject}
          onSelectText={(id) => {
            setSelectedTextId(id);
            if (id) setSelectedObjectId(null);
          }}
          onUpdateText={handleUpdateText}
          onEditTextFocus={() => textInputRef.current?.focus()}
          onContextMenu={handleCanvasContextMenu}
          onPan={handlePan}
          onZoomChange={handleZoomChange}
          onFileDrop={handleFileForSlot}
          onRequestUpload={triggerUpload}
          onTemplateLoad={() => {
            setStatus((prev) =>
              prev?.type === "error" &&
              String(prev.message || "").startsWith("Could not load the poster template")
                ? null
                : prev
            );
          }}
          onTemplateError={(msg) => setStatus({ type: "error", message: msg })}
        />

        <ControlPanel
          template={activeTemplate}
          slot={activeSlot}
          photo={activePhoto}
          details={details}
          selectedObject={selectedObject}
          selectedText={selectedText}
          textInputRef={textInputRef}
          mode={mode}
          status={status}
          isExporting={isExporting}
          onDismissStatus={() => setStatus(null)}
          onTriggerUpload={() => activeSlot && triggerUpload(activeSlot.id)}
          onRemovePhoto={() => activeSlot && handleRemovePhoto(activeSlot.id)}
          onSelectSlot={setSelectedSlotId}
          onDetailChange={handleDetailChange}
          onUpdateObject={handleUpdateObject}
          onMoveObjectLayer={handleMoveObjectLayer}
          onDuplicateObject={handleDuplicateObject}
          onRemoveObject={handleRemoveObject}
          onUpdateText={handleUpdateText}
          onMoveTextLayer={handleMoveTextLayer}
          onDuplicateText={handleDuplicateText}
          onRemoveText={handleRemoveText}
          onZoomChange={(zoom) => activeSlot && handleZoomChange(activeSlot.id, zoom)}
          onFitPhoto={(fitMode) => activeSlot && handleFitPhoto(activeSlot.id, fitMode)}
          onRotatePhoto={(deg) => activeSlot && handleRotatePhoto(activeSlot.id, deg)}
          onFlipPhoto={() => activeSlot && handleFlipPhoto(activeSlot.id)}
          onPhotoBackdropChange={(bg) => activeSlot && handlePhotoBackdropChange(activeSlot.id, bg)}
          onResetFit={() => activeSlot && handleResetFit(activeSlot.id)}
          onUpdateSlot={handleUpdateSlot}
          onResetSlot={handleResetSlot}
          onToggleMode={() => setMode((m) => (m === "preview" ? "edit" : "preview"))}
          onDownload={handleDownload}
        />
      </main>

      {/* Hidden file input for photo slot uploads */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Hidden file input for custom A4 PNG template uploads */}
      <input
        ref={templateInputRef}
        type="file"
        accept=".png,image/png"
        className="hidden"
        onChange={handleCustomTemplateChange}
      />

      {/* Hidden file input for custom business object uploads (logos, QR, stickers) */}
      <input
        ref={objectInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        className="hidden"
        onChange={handleCustomObjectChange}
      />

      {/* Hidden multi-file input for Images Library tab */}
      <input
        ref={libraryInputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length > 0) handleUploadLibraryFiles(files);
        }}
      />

      {/* Custom right-click context menu on the poster */}
      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />

      {/* Brand Kit & AI Prompt Modal */}
      <BrandKitModal
        isOpen={brandKitOpen}
        profiles={brandProfiles}
        activeProfile={activeBrandProfile}
        templates={allTemplates}
        uploadedImages={uploadedImages}
        uploadedAssets={uploadedAssets}
        assetMeta={assetMeta}
        isAiBusy={isAiBusy}
        canUndo={canUndo}
        onClose={() => setBrandKitOpen(false)}
        onSelectProfile={setActiveBrandId}
        onCreateProfile={handleCreateBrandProfile}
        onDeleteProfile={handleDeleteBrandProfile}
        onUpdateProfile={handleUpdateBrandProfile}
        onUpdateAssetMeta={handleUpdateAssetMeta}
        onUploadLibraryImages={handleUploadLibraryFiles}
        onApplyDefaultsToPoster={handleApplyBrandDefaults}
        onCreatePoster={handleCreatePosterFromBrandKit}
        onUndo={handleUndo}
      />
    </div>
  );
}
