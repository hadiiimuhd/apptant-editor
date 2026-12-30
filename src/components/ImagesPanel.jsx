"use client";

import { useState } from "react";

export default function ImagesPanel({
  uploadedImages,
  hasActiveSlot,
  activeSlotLabel,
  onUploadImages,
  onUseInSlot,
  onAddAsLayer,
  onRemoveFromLibrary,
}) {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) {
      onUploadImages(files);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Upload CTA + Drag-and-Drop Zone */}
      <div className="border-b border-slate-100 p-3.5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragOver) setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragOver(false);
          }}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed p-3 text-center transition ${
            isDragOver
              ? "border-blue-500 bg-blue-50/70"
              : "border-slate-300 bg-slate-50/70"
          }`}
        >
          <button
            type="button"
            onClick={onUploadImages.bind(null, null)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
            </svg>
            Upload Images
          </button>
          <p className="mt-1.5 text-[10px] leading-tight text-slate-500">
            {isDragOver
              ? "Drop JPG / PNG files to add"
              : "Drop multiple JPG or PNG files here"}
          </p>
        </div>
      </div>

      {/* Uploaded Images Grid */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {uploadedImages.length === 0 ? (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-xl border border-slate-100 bg-slate-50/50 p-4 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 ring-1 ring-slate-200">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="9" cy="9" r="2" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 15l-5-5L5 21" />
              </svg>
            </div>
            <p className="mt-2.5 text-xs font-semibold text-slate-700">
              No uploaded images yet
            </p>
            <p className="mt-1 text-[11px] leading-snug text-slate-500">
              Upload photos, logos, or QR codes to reuse them across templates.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Your Library
              </h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {uploadedImages.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {uploadedImages.map((img) => (
                <div
                  key={img.id}
                  className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-blue-400 hover:shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => (hasActiveSlot ? onUseInSlot(img) : onAddAsLayer(img))}
                    title={
                      hasActiveSlot
                        ? `Place "${img.name}" into ${activeSlotLabel || "photo slot"}`
                        : `Add "${img.name}" as a movable layer`
                    }
                    className="flex h-24 w-full items-center justify-center bg-slate-100 p-1.5 cursor-pointer"
                  >
                    <img
                      src={img.objectUrl}
                      alt={img.name}
                      draggable={false}
                      className="max-h-full max-w-full rounded-sm object-contain"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveFromLibrary(img.id)}
                    aria-label={`Remove ${img.name} from library`}
                    title="Remove from library"
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/95 text-slate-400 shadow-xs ring-1 ring-slate-200 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                    </svg>
                  </button>

                  <div className="space-y-1.5 p-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium text-slate-800" title={img.name}>
                        {img.name}
                      </p>
                      <p className="text-[9px] text-slate-400">
                        {img.naturalWidth} × {img.naturalHeight}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-1">
                      {hasActiveSlot ? (
                        <button
                          type="button"
                          onClick={() => onUseInSlot(img)}
                          className="rounded bg-blue-600 px-1.5 py-1 text-[9px] font-semibold text-white transition hover:bg-blue-700 cursor-pointer"
                        >
                          To Slot
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => onAddAsLayer(img)}
                        className={`rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[9px] font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer ${
                          hasActiveSlot ? "" : "col-span-2"
                        }`}
                      >
                        + Layer
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
