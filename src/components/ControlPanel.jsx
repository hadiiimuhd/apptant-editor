"use client";

import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from "@/lib/templateConfig";
import { getLowResWarning } from "@/lib/validation";
import StatusBanner from "./StatusBanner";

export default function ControlPanel({
  template,
  slot,
  photo,
  details,
  mode,
  status,
  isExporting,
  onDismissStatus,
  onTriggerUpload,
  onRemovePhoto,
  onDetailChange,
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
    <aside className="flex w-full shrink-0 flex-col gap-4 border-t border-slate-200 bg-white p-5 lg:max-h-[calc(100vh-56px)] lg:w-[372px] lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-6">
      {/* Status feedback banner */}
      {status && <StatusBanner status={status} onDismiss={onDismissStatus} />}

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
              Upload Jersey Photo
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

      {/* 2. Jersey Price */}
      <section className="space-y-2">
        <label
          htmlFor="jersey-price"
          className="block text-xs font-semibold tracking-wider text-slate-500 uppercase"
        >
          Jersey Price
        </label>
        <input
          id="jersey-price"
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
