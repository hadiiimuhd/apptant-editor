"use client";

import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from "@/lib/templateConfig";
import { getLowResWarning } from "@/lib/validation";
import StatusBanner from "./StatusBanner";

const TEXT_SWATCHES = [
  "#0f172a",
  "#ffffff",
  "#2563eb",
  "#ea580c",
  "#dc2626",
  "#f59e0b",
  "#059669",
  "#000000",
];

const BG_SWATCHES = [
  { label: "None", value: "" },
  { label: "White", value: "#ffffff" },
  { label: "Navy", value: "#0f172a" },
  { label: "Blue", value: "#2563eb" },
  { label: "Orange", value: "#ea580c" },
  { label: "Red", value: "#dc2626" },
  { label: "Gold", value: "#f59e0b" },
];

export default function ControlPanel({
  template,
  slot,
  photo,
  details,
  selectedObject,
  selectedText,
  textInputRef,
  mode,
  status,
  isExporting,
  onDismissStatus,
  onTriggerUpload,
  onRemovePhoto,
  onDetailChange,
  onUpdateObject,
  onMoveObjectLayer,
  onDuplicateObject,
  onRemoveObject,
  onUpdateText,
  onMoveTextLayer,
  onDuplicateText,
  onRemoveText,
  onZoomChange,
  onResetFit,
  onToggleMode,
  onDownload,
}) {
  const hasPhoto = Boolean(photo);
  const zoomPercent = Math.round((photo?.zoom || 1) * 100);
  const lowResWarning = hasPhoto
    ? getLowResWarning(slot, photo.naturalWidth, photo.naturalHeight)
    : null;

  return (
    <aside className="flex w-full shrink-0 flex-col gap-4 border-t border-slate-200 bg-white p-5 lg:max-h-[calc(100vh-56px)] lg:w-[344px] lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-5">
      {/* Status feedback banner */}
      {status && <StatusBanner status={status} onDismiss={onDismissStatus} />}

      {/* Contextual controls for selected custom text */}
      {selectedText && (
        <>
          <section className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white text-xs font-extrabold text-slate-900 ring-1 ring-slate-200">
                  T
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-xs font-semibold text-slate-900">
                    Selected Text
                  </h2>
                  <p className="text-[10px] font-medium text-blue-600">
                    Edit content &amp; styling
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemoveText(selectedText.id)}
                className="shrink-0 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-600 transition hover:bg-red-50 cursor-pointer"
              >
                Delete
              </button>
            </div>

            {/* Text Content */}
            <textarea
              ref={textInputRef}
              rows={2}
              value={selectedText.text}
              onChange={(e) => onUpdateText(selectedText.id, { text: e.target.value })}
              placeholder="Enter text..."
              className="w-full resize-y rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />

            {/* Font Size */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600">Size</span>
                <span className="tabular-nums text-slate-700">{selectedText.fontSize} px</span>
              </div>
              <input
                type="range"
                className="zoom-slider"
                min={28}
                max={260}
                step={2}
                value={selectedText.fontSize}
                onChange={(e) =>
                  onUpdateText(selectedText.id, { fontSize: parseInt(e.target.value, 10) })
                }
              />
            </div>

            {/* Weight & Alignment */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                {[
                  { label: "Reg", value: "400" },
                  { label: "Semi", value: "600" },
                  { label: "Bold", value: "800" },
                ].map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() => onUpdateText(selectedText.id, { fontWeight: w.value })}
                    className={`flex-1 rounded-md py-1 text-[10px] font-semibold transition cursor-pointer ${
                      (selectedText.fontWeight || "700") === w.value
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
              <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                {[
                  { label: "L", value: "left" },
                  { label: "C", value: "center" },
                  { label: "R", value: "right" },
                ].map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    onClick={() => onUpdateText(selectedText.id, { align: a.value })}
                    className={`flex-1 rounded-md py-1 text-[10px] font-semibold transition cursor-pointer ${
                      (selectedText.align || "center") === a.value
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Text Color */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600">Text Color</span>
                <input
                  type="color"
                  aria-label="Custom text color"
                  value={selectedText.color || "#0f172a"}
                  onChange={(e) => onUpdateText(selectedText.id, { color: e.target.value })}
                  className="h-5 w-6 cursor-pointer rounded border border-slate-200 bg-white p-0"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TEXT_SWATCHES.map((hex) => {
                  const active = (selectedText.color || "").toLowerCase() === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateText(selectedText.id, { color: hex })}
                      aria-label={`Set text color ${hex}`}
                      className={`h-6 w-6 rounded-full border transition cursor-pointer ${
                        active ? "scale-110 border-blue-600 ring-2 ring-blue-500/30" : "border-slate-300"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Background Pill Color */}
            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-slate-600">
                Background Highlight
              </span>
              <div className="flex flex-wrap gap-1.5">
                {BG_SWATCHES.map((sw) => {
                  const active = (selectedText.bgColor || "") === sw.value;
                  return (
                    <button
                      key={sw.label}
                      type="button"
                      title={sw.label}
                      onClick={() => onUpdateText(selectedText.id, { bgColor: sw.value })}
                      className={`h-6 w-6 rounded-full border text-[9px] font-bold transition cursor-pointer ${
                        active ? "scale-110 border-blue-600 ring-2 ring-blue-500/30" : "border-slate-300"
                      } ${sw.value === "" ? "bg-white text-slate-400" : ""}`}
                      style={sw.value ? { backgroundColor: sw.value } : undefined}
                    >
                      {sw.value === "" ? "✕" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rotation & Opacity */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">Rotate</span>
                  <span className="tabular-nums text-slate-700">{selectedText.rotation || 0}°</span>
                </div>
                <input
                  type="range"
                  className="zoom-slider"
                  min={-180}
                  max={180}
                  step={1}
                  value={selectedText.rotation || 0}
                  onChange={(e) =>
                    onUpdateText(selectedText.id, { rotation: parseInt(e.target.value, 10) })
                  }
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">Opacity</span>
                  <span className="tabular-nums text-slate-700">
                    {Math.round((selectedText.opacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  className="zoom-slider"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selectedText.opacity ?? 1}
                  onChange={(e) =>
                    onUpdateText(selectedText.id, { opacity: parseFloat(e.target.value) })
                  }
                />
              </div>
            </div>

            {/* Layer & Duplicate */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onMoveTextLayer(selectedText.id, "back")}
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Send Back
              </button>
              <button
                type="button"
                onClick={() => onMoveTextLayer(selectedText.id, "front")}
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Bring Front
              </button>
              <button
                type="button"
                onClick={() => onDuplicateText(selectedText.id)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Duplicate
              </button>
            </div>
          </section>
          <hr className="border-slate-100" />
        </>
      )}

      {/* Contextual controls for selected object / sticker */}
      {selectedObject && (
        <>
          <section className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white p-0.5 ring-1 ring-slate-200">
                  <img
                    src={selectedObject.src}
                    alt={selectedObject.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-xs font-semibold text-slate-900">
                    {selectedObject.name}
                  </h2>
                  <p className="text-[10px] font-medium text-blue-600">Selected object</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemoveObject(selectedObject.id)}
                className="shrink-0 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-600 transition hover:bg-red-50 cursor-pointer"
              >
                Delete
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">Size</span>
                  <span className="tabular-nums text-slate-700">{selectedObject.width} px</span>
                </div>
                <input
                  type="range"
                  className="zoom-slider"
                  min={120}
                  max={2200}
                  step={10}
                  value={selectedObject.width}
                  onChange={(e) => {
                    const nextW = parseInt(e.target.value, 10);
                    const ratio = selectedObject.aspectRatio || 1;
                    onUpdateObject(selectedObject.id, {
                      width: nextW,
                      height: Math.round(nextW / ratio),
                    });
                  }}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">Rotation</span>
                  <span className="tabular-nums text-slate-700">{selectedObject.rotation || 0}°</span>
                </div>
                <input
                  type="range"
                  className="zoom-slider"
                  min={-180}
                  max={180}
                  step={1}
                  value={selectedObject.rotation || 0}
                  onChange={(e) =>
                    onUpdateObject(selectedObject.id, {
                      rotation: parseInt(e.target.value, 10),
                    })
                  }
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">Opacity</span>
                  <span className="tabular-nums text-slate-700">
                    {Math.round((selectedObject.opacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  className="zoom-slider"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selectedObject.opacity ?? 1}
                  onChange={(e) =>
                    onUpdateObject(selectedObject.id, {
                      opacity: parseFloat(e.target.value),
                    })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onMoveObjectLayer(selectedObject.id, "back")}
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Send Back
              </button>
              <button
                type="button"
                onClick={() => onMoveObjectLayer(selectedObject.id, "front")}
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Bring Front
              </button>
              <button
                type="button"
                onClick={() => onDuplicateObject(selectedObject.id)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Duplicate
              </button>
            </div>
          </section>
          <hr className="border-slate-100" />
        </>
      )}

      {/* 1. Jersey Photo Upload */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            {slot.label}
          </h2>
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
              hasPhoto
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {hasPhoto ? "Photo added" : "Empty slot"}
          </span>
        </div>

        {!hasPhoto ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 active:scale-[0.99] cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
              </svg>
              Upload Photo
            </button>
            <p className="mt-2 text-xs text-slate-500">
              JPG, JPEG, or PNG (up to 25 MB). Or drop onto the poster.
            </p>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="flex items-center gap-3">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
                <img
                  src={photo.objectUrl}
                  alt={photo.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900" title={photo.name}>
                  {photo.name}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {photo.naturalWidth} × {photo.naturalHeight} px
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onTriggerUpload}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={onRemovePhoto}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 cursor-pointer"
              >
                Remove
              </button>
            </div>

            {lowResWarning && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs leading-snug text-amber-800">
                {lowResWarning}
              </p>
            )}
          </div>
        )}
      </section>

      <hr className="border-slate-100" />

      {/* 2. Price */}
      <section className="space-y-2">
        <label
          htmlFor="item-price"
          className="block text-xs font-semibold tracking-wider text-slate-500 uppercase"
        >
          Price
        </label>
        <input
          id="item-price"
          type="text"
          value={details.price}
          onChange={(e) => onDetailChange("price", e.target.value)}
          placeholder="e.g. ₹1,299 or $49"
          maxLength={20}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </section>

      <hr className="border-slate-100" />

      {/* 3. Shop Branding */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Shop Branding
        </h2>
        <div className="space-y-2">
          <div>
            <label htmlFor="shop-name" className="mb-1 block text-xs font-medium text-slate-600">
              Shop Name
            </label>
            <input
              id="shop-name"
              type="text"
              value={details.shopName}
              onChange={(e) => onDetailChange("shopName", e.target.value)}
              placeholder="e.g. Victory Sports Shop"
              maxLength={40}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <div>
            <label htmlFor="shop-tagline" className="mb-1 block text-xs font-medium text-slate-600">
              Tagline
            </label>
            <input
              id="shop-tagline"
              type="text"
              value={details.shopTagline}
              onChange={(e) => onDetailChange("shopTagline", e.target.value)}
              placeholder="e.g. Jerseys · Team Kits · Custom Printing"
              maxLength={60}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-100" />

      {/* 4. Location & Contact Details */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Location &amp; Contact
        </h2>
        <div className="space-y-2">
          <div>
            <label htmlFor="shop-location" className="mb-1 block text-xs font-medium text-slate-600">
              Location
            </label>
            <input
              id="shop-location"
              type="text"
              value={details.location}
              onChange={(e) => onDetailChange("location", e.target.value)}
              placeholder="e.g. MG Road, Kozhikode"
              maxLength={50}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <div>
            <label htmlFor="shop-contact" className="mb-1 block text-xs font-medium text-slate-600">
              Contact Details
            </label>
            <input
              id="shop-contact"
              type="text"
              value={details.contact}
              onChange={(e) => onDetailChange("contact", e.target.value)}
              placeholder="e.g. +91 98765 43210 · @yourshop"
              maxLength={56}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-100" />

      {/* 5. Zoom & Crop Controls */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Adjust Photo
          </h2>
          <span className="text-xs font-semibold tabular-nums text-slate-700">
            {zoomPercent}%
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!hasPhoto || (photo?.zoom || 1) <= MIN_ZOOM}
            onClick={() => onZoomChange((photo?.zoom || 1) - ZOOM_STEP * 2)}
            aria-label="Zoom out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4 10a.75.75 0 01.75-.75h10.5a.75.75 0 010 1.5H4.75A.75.75 0 014 10z" clipRule="evenodd" />
            </svg>
          </button>

          <input
            type="range"
            className="zoom-slider"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={photo?.zoom || MIN_ZOOM}
            disabled={!hasPhoto}
            aria-label="Zoom level"
            onChange={(e) => onZoomChange(parseFloat(e.target.value))}
          />

          <button
            type="button"
            disabled={!hasPhoto || (photo?.zoom || 1) >= MAX_ZOOM}
            onClick={() => onZoomChange((photo?.zoom || 1) + ZOOM_STEP * 2)}
            aria-label="Zoom in"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          disabled={!hasPhoto}
          onClick={onResetFit}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          Reset Position &amp; Zoom
        </button>
      </section>

      <div className="mt-auto space-y-3 border-t border-slate-100 pt-4">
        {/* Preview Toggle */}
        <button
          type="button"
          onClick={onToggleMode}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 cursor-pointer"
        >
          {mode === "preview" ? (
            <>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 11l6.232-6.232a2.5 2.5 0 013.536 3.536L12.536 14.536a2 2 0 01-.878.514L7 16l.95-4.658A2 2 0 018.464 10.464L9 11z" />
              </svg>
              Back to Edit Mode
            </>
          ) : (
            <>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12s3.75-6.75 9.75-6.75S21.75 12 21.75 12s-3.75 6.75-9.75 6.75S2.25 12 2.25 12z" />
                <circle cx="12" cy="12" r="2.75" />
              </svg>
              Preview Final Poster
            </>
          )}
        </button>

        {/* Download CTA */}
        <button
          type="button"
          disabled={isExporting}
          onClick={onDownload}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white shadow-sm transition cursor-pointer disabled:cursor-wait disabled:opacity-75 ${
            hasPhoto
              ? "bg-blue-600 hover:bg-blue-700 active:scale-[0.99]"
              : "bg-slate-400 hover:bg-slate-500"
          }`}
        >
          {isExporting ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3.5" />
                <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              Exporting PNG...
            </>
          ) : (
            <>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
              </svg>
              Download PNG ({template.width} × {template.height})
            </>
          )}
        </button>

        <div className="flex items-center justify-between px-0.5 text-[11px] text-slate-400">
          <span>A4 Portrait · 210 × 297 mm</span>
          <span>{template.dpi} DPI PNG</span>
        </div>
      </div>
    </aside>
  );
}
