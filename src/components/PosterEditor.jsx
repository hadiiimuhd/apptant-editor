"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_DETAILS, DEFAULT_TEMPLATE, TEMPLATES } from "@/lib/templateConfig";
import { clampOffsets, clampZoom } from "@/lib/imageTransform";
import { validateExportReady, validateImageFile } from "@/lib/validation";
import { exportPosterToPng } from "@/lib/exportPoster";
import TemplatePicker from "./TemplatePicker";
import PosterCanvas from "./PosterCanvas";
import ControlPanel from "./ControlPanel";
import ContextMenu from "./ContextMenu";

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

function buildCustomTemplate(file, objectUrl, naturalWidth, naturalHeight) {
  const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Custom Template";
  const baseSlug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28) || "custom";

  const base = DEFAULT_TEMPLATE;
  const scaleX = naturalWidth / base.width;
  const scaleY = naturalHeight / base.height;

  return {
    id: `custom-${Date.now()}`,
    name: cleanName,
    category: "Custom",
    description: `Uploaded template (${naturalWidth} × ${naturalHeight} px)`,
    src: objectUrl,
    outputFilename: `${baseSlug}-a4.png`,
    dpi: base.dpi,
    width: naturalWidth,
    height: naturalHeight,
    isCustom: true,
    theme: base.theme,
    slots: base.slots.map((s) => ({
      ...s,
      x: Math.round(s.x * scaleX),
      y: Math.round(s.y * scaleY),
      width: Math.round(s.width * scaleX),
      height: Math.round(s.height * scaleY),
      borderRadius: Math.round((s.borderRadius || 0) * Math.min(scaleX, scaleY)),
    })),
    fields: null,
  };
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
  const [activeTemplateId, setActiveTemplateId] = useState(DEFAULT_TEMPLATE.id);
  const [photosBySlot, setPhotosBySlot] = useState({});
  const [placedObjects, setPlacedObjects] = useState([]);
  const [selectedObjectId, setSelectedObjectId] = useState(null);
  const [placedTexts, setPlacedTexts] = useState([]);
  const [selectedTextId, setSelectedTextId] = useState(null);
  const [details, setDetails] = useState(createInitialDetails);
  const [selectedSlotId, setSelectedSlotId] = useState(DEFAULT_TEMPLATE.slots[0].id);
  const [mode, setMode] = useState("edit");
  const [status, setStatus] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);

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
    photosBySlot: {},
    placedObjects: [],
    placedTexts: [],
    details: createInitialDetails(),
  });

  currentDocRef.current = {
    activeTemplateId,
    photosBySlot,
    placedObjects,
    placedTexts,
    details,
  };

  const fileInputRef = useRef(null);
  const templateInputRef = useRef(null);
  const objectInputRef = useRef(null);
  const textInputRef = useRef(null);
  const pendingUploadSlotRef = useRef(DEFAULT_TEMPLATE.slots[0].id);
  const objectUrlsRef = useRef(new Set());

  const allTemplates = useMemo(
    () => [...TEMPLATES, ...customTemplates],
    [customTemplates]
  );

  const activeTemplate = useMemo(
    () => allTemplates.find((t) => t.id === activeTemplateId) || DEFAULT_TEMPLATE,
    [allTemplates, activeTemplateId]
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
      setPhotosBySlot(snapshot.photosBySlot);
      setPlacedObjects(snapshot.placedObjects);
      setPlacedTexts(snapshot.placedTexts || []);
      setDetails(snapshot.details);
      setSelectedSlotId(nextTemplate.slots[0].id);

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
    (slotId, template = activeTemplate) =>
      template.slots.find((s) => s.id === slotId) || template.slots[0],
    [activeTemplate]
  );

  // --- Template handlers ---
  const handleSelectTemplate = useCallback(
    (templateId) => {
      const next = allTemplates.find((t) => t.id === templateId);
      if (!next || next.id === activeTemplateId) return;

      recordHistory();
      setActiveTemplateId(next.id);
      setSelectedSlotId(next.slots[0].id);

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
        objectUrlsRef.current.add(tempUrl);
        const customTpl = buildCustomTemplate(file, tempUrl, naturalWidth, naturalHeight);

        recordHistory();
        setCustomTemplates((prev) => [...prev, customTpl]);
        setActiveTemplateId(customTpl.id);
        setSelectedSlotId(customTpl.slots[0].id);
        setMode("edit");
        setStatus({
          type: "success",
          message: `Added custom template "${customTpl.name}" (${naturalWidth} × ${naturalHeight} px).`,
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
    (templateId) => {
      if (activeTemplateId === templateId) {
        recordHistory();
        setActiveTemplateId(DEFAULT_TEMPLATE.id);
        setSelectedSlotId(DEFAULT_TEMPLATE.slots[0].id);
      }
      setCustomTemplates((prev) => prev.filter((t) => t.id !== templateId));
      setStatus({ type: "info", message: "Custom template removed." });
    },
    [activeTemplateId, recordHistory]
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
      const newObj = {
        id,
        name: preset.name,
        src: preset.src,
        isCustom: false,
        x: Math.round(activeTemplate.width / 2) + offset,
        y: Math.round(activeTemplate.height * 0.34) + offset,
        width: preset.width,
        height: preset.height,
        aspectRatio: preset.width / preset.height,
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
            name: cleanName,
            src: tempUrl,
            isCustom: true,
            x: Math.round(activeTemplate.width / 2),
            y: Math.round(activeTemplate.height * 0.35),
            width: targetWidth,
            height: targetHeight,
            aspectRatio,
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
    [activeTemplate, recordHistory]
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
          },
        };
      });
      setStatus({ type: "info", message: "Photo position and zoom reset to default fit." });
    },
    [recordHistory]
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
  const activePhoto = photosBySlot[activeSlot.id] || null;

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

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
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
          onSelectTemplate={handleSelectTemplate}
          onUploadCustomTemplate={triggerCustomTemplateUpload}
          onRemoveCustomTemplate={handleRemoveCustomTemplate}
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
          onTriggerUpload={() => triggerUpload(activeSlot.id)}
          onRemovePhoto={() => handleRemovePhoto(activeSlot.id)}
          onDetailChange={handleDetailChange}
          onUpdateObject={handleUpdateObject}
          onMoveObjectLayer={handleMoveObjectLayer}
          onDuplicateObject={handleDuplicateObject}
          onRemoveObject={handleRemoveObject}
          onUpdateText={handleUpdateText}
          onMoveTextLayer={handleMoveTextLayer}
          onDuplicateText={handleDuplicateText}
          onRemoveText={handleRemoveText}
          onZoomChange={(zoom) => handleZoomChange(activeSlot.id, zoom)}
          onResetFit={() => handleResetFit(activeSlot.id)}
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

      {/* Custom right-click context menu on the poster */}
      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
}
