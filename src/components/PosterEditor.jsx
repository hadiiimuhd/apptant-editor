"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TEMPLATE } from "@/lib/templateConfig";
import { clampOffsets, clampZoom } from "@/lib/imageTransform";
import { validateExportReady, validateImageFile } from "@/lib/validation";
import { exportPosterToPng } from "@/lib/exportPoster";
import PosterCanvas from "./PosterCanvas";
import ControlPanel from "./ControlPanel";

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

export default function PosterEditor() {
  const defaultSlot = TEMPLATE.slots[0];
  const [photosBySlot, setPhotosBySlot] = useState({});
  const [details, setDetails] = useState(() => ({
    price: TEMPLATE.defaultDetails?.price || "",
    shopName: TEMPLATE.defaultDetails?.shopName || "",
    shopTagline: TEMPLATE.defaultDetails?.shopTagline || "",
    location: TEMPLATE.defaultDetails?.location || "",
    contact: TEMPLATE.defaultDetails?.contact || "",
  }));
  const [selectedSlotId, setSelectedSlotId] = useState(defaultSlot.id);
  const [mode, setMode] = useState("edit");
  const [status, setStatus] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  const fileInputRef = useRef(null);
  const pendingUploadSlotRef = useRef(defaultSlot.id);
  const objectUrlsRef = useRef(new Set());

  // Clean up any remaining object URLs on unmount
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const getSlotById = useCallback(
    (slotId) => TEMPLATE.slots.find((s) => s.id === slotId) || defaultSlot,
    [defaultSlot]
  );

  const handleFileForSlot = useCallback(async (slotId, file) => {
    const check = validateImageFile(file);
    if (!check.valid) {
      setStatus({ type: "error", message: check.message });
      return;
    }

    const tempUrl = URL.createObjectURL(file);
    try {
      const { naturalWidth, naturalHeight } = await decodeImageDimensions(tempUrl);
      objectUrlsRef.current.add(tempUrl);

      setPhotosBySlot((prev) => {
        const previous = prev[slotId];
        if (previous?.objectUrl && previous.objectUrl !== tempUrl) {
          URL.revokeObjectURL(previous.objectUrl);
          objectUrlsRef.current.delete(previous.objectUrl);
        }

        return {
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
        };
      });

      setSelectedSlotId(slotId);
      setMode("edit");
      setStatus({
        type: "success",
        message: `Loaded "${file.name}". Drag to frame your jersey or scroll/slide to zoom.`,
      });
    } catch {
      URL.revokeObjectURL(tempUrl);
      setStatus({
        type: "error",
        message: `Could not open "${file.name}". The file may be corrupted or unsupported.`,
      });
    }
  }, []);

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

  const handleRemovePhoto = useCallback((slotId) => {
    setPhotosBySlot((prev) => {
      const existing = prev[slotId];
      if (!existing) return prev;
      URL.revokeObjectURL(existing.objectUrl);
      objectUrlsRef.current.delete(existing.objectUrl);
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    setMode("edit");
    setStatus({ type: "info", message: "Jersey photo removed from the poster." });
  }, []);

  const handlePan = useCallback(
    (slotId, nextOffsetX, nextOffsetY) => {
      const slot = getSlotById(slotId);
      setPhotosBySlot((prev) => {
        const photo = prev[slotId];
        if (!photo) return prev;
        const clamped = clampOffsets(slot, photo, nextOffsetX, nextOffsetY, photo.zoom);
        if (clamped.offsetX === photo.offsetX && clamped.offsetY === photo.offsetY) {
          return prev;
        }
        return {
          ...prev,
          [slotId]: { ...photo, ...clamped },
        };
      });
    },
    [getSlotById]
  );

  const handleZoomChange = useCallback(
    (slotId, rawZoom) => {
      const slot = getSlotById(slotId);
      const nextZoom = clampZoom(rawZoom);
      setPhotosBySlot((prev) => {
        const photo = prev[slotId];
        if (!photo) return prev;
        const clamped = clampOffsets(slot, photo, photo.offsetX, photo.offsetY, nextZoom);
        return {
          ...prev,
          [slotId]: {
            ...photo,
            zoom: nextZoom,
            ...clamped,
          },
        };
      });
    },
    [getSlotById]
  );

  const handleResetFit = useCallback((slotId) => {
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
    setStatus({ type: "info", message: "Jersey position and zoom reset to default fit." });
  }, []);

  const handleDetailChange = useCallback((field, value) => {
    setDetails((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleDownload = useCallback(async () => {
    const check = validateExportReady(TEMPLATE.slots, photosBySlot);
    if (!check.ready) {
      setStatus({ type: "warning", message: check.message });
      return;
    }

    setIsExporting(true);
    setStatus(null);
    try {
      const result = await exportPosterToPng(TEMPLATE, photosBySlot, details);
      const sizeMb = (result.bytes / (1024 * 1024)).toFixed(2);
      setStatus({
        type: "success",
        message: `Downloaded ${TEMPLATE.outputFilename} (${result.width} × ${result.height} px · ${sizeMb} MB).`,
      });
    } catch (err) {
      setStatus({
        type: "error",
        message: err?.message || "Something went wrong while exporting your poster.",
      });
    } finally {
      setIsExporting(false);
    }
  }, [photosBySlot, details]);

  const activeSlot = getSlotById(selectedSlotId);
  const activePhoto = photosBySlot[activeSlot.id] || null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      {/* Top header bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold tracking-tight text-white">
            AP
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-tight text-slate-900">
              APPTANT Poster Editor
            </h1>
            <p className="text-[11px] leading-tight text-slate-500">
              {TEMPLATE.name} · V1 Prototype
            </p>
          </div>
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
      </header>

      {/* Main editor workspace */}
      <main className="flex flex-1 flex-col lg:flex-row">
        <PosterCanvas
          template={TEMPLATE}
          photosBySlot={photosBySlot}
          details={details}
          selectedSlotId={selectedSlotId}
          mode={mode}
          onSelectSlot={setSelectedSlotId}
          onPan={handlePan}
          onZoomChange={handleZoomChange}
          onFileDrop={handleFileForSlot}
          onRequestUpload={triggerUpload}
          onTemplateError={(msg) => setStatus({ type: "error", message: msg })}
        />

        <ControlPanel
          template={TEMPLATE}
          slot={activeSlot}
          photo={activePhoto}
          details={details}
          mode={mode}
          status={status}
          isExporting={isExporting}
          onDismissStatus={() => setStatus(null)}
          onTriggerUpload={() => triggerUpload(activeSlot.id)}
          onRemovePhoto={() => handleRemovePhoto(activeSlot.id)}
          onDetailChange={handleDetailChange}
          onZoomChange={(zoom) => handleZoomChange(activeSlot.id, zoom)}
          onResetFit={() => handleResetFit(activeSlot.id)}
          onToggleMode={() => setMode((m) => (m === "preview" ? "edit" : "preview"))}
          onDownload={handleDownload}
        />
      </main>

      {/* Single hidden file input shared across click & panel upload actions */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        className="hidden"
        onChange={handleFileInputChange}
      />
    </div>
  );
}
