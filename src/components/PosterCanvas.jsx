"use client";

import { useEffect, useRef, useState } from "react";
import { computeDrawRect, clampZoom } from "@/lib/imageTransform";
import { ZOOM_STEP } from "@/lib/templateConfig";

function SlotView({
  slot,
  template,
  photo,
  stageScale,
  isSelected,
  isPreview,
  onSelect,
  onPan,
  onZoomChange,
  onFileDrop,
  onRequestUpload,
}) {
  const slotRef = useRef(null);
  const dragRef = useRef(null);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Non-passive wheel listener so zooming over the photo never scrolls the page
  useEffect(() => {
    const el = slotRef.current;
    if (!el || !photo || isPreview) return;

    const handleWheel = (e) => {
      e.preventDefault();
      const direction = e.deltaY < 0 ? 1 : -1;
      const delta = direction * ZOOM_STEP;
      const nextZoom = clampZoom((photo.zoom || 1) + delta);
      onZoomChange(slot.id, nextZoom);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [slot.id, photo, isPreview, onZoomChange]);

  const handlePointerDown = (e) => {
    if (isPreview) return;
    onSelect(slot.id);

    if (!photo) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: photo.offsetX || 0,
      originOffsetY: photo.offsetY || 0,
    };
    setIsDraggingPhoto(true);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !photo) return;
    if (!stageScale || stageScale <= 0) return;

    const deltaTemplateX = (e.clientX - drag.startX) / stageScale;
    const deltaTemplateY = (e.clientY - drag.startY) / stageScale;

    onPan(slot.id, drag.originOffsetX + deltaTemplateX, drag.originOffsetY + deltaTemplateY);
  };

  const endDrag = (e) => {
    const drag = dragRef.current;
    if (!drag || (e && drag.pointerId !== e.pointerId)) return;
    if (e && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDraggingPhoto(false);
  };

  const handleDragOver = (e) => {
    if (isPreview) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    if (isPreview) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    if (isPreview) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const file = e.dataTransfer?.files?.[0];
    if (file) {
      onSelect(slot.id);
      onFileDrop(slot.id, file);
    }
  };

  const slotStyle = {
    left: `${(slot.x / template.width) * 100}%`,
    top: `${(slot.y / template.height) * 100}%`,
    width: `${(slot.width / template.width) * 100}%`,
    height: `${(slot.height / template.height) * 100}%`,
    borderRadius: `${(slot.borderRadius || 0) * stageScale}px`,
  };

  let imgStyle = null;
  if (photo) {
    const rect = computeDrawRect(slot, photo);
    imgStyle = {
      left: `${((rect.x - slot.x) / slot.width) * 100}%`,
      top: `${((rect.y - slot.y) / slot.height) * 100}%`,
      width: `${(rect.width / slot.width) * 100}%`,
      height: `${(rect.height / slot.height) * 100}%`,
    };
  }

  return (
    <div
      ref={slotRef}
      style={slotStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => {
        if (!isPreview && !photo) {
          onSelect(slot.id);
          onRequestUpload(slot.id);
        }
      }}
      role={!photo && !isPreview ? "button" : undefined}
      tabIndex={!photo && !isPreview ? 0 : undefined}
      onKeyDown={(e) => {
        if (!photo && !isPreview && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect(slot.id);
          onRequestUpload(slot.id);
        }
      }}
      aria-label={photo ? `${slot.label} photo area — drag to reposition` : `Upload photo to ${slot.label}`}
      className={[
        "absolute overflow-hidden transition-shadow select-none",
        isPreview
          ? "cursor-default"
          : photo
          ? isDraggingPhoto
            ? "cursor-grabbing touch-none"
            : "cursor-grab touch-none"
          : "cursor-pointer bg-slate-100/90 hover:bg-blue-50/70",
      ].join(" ")}
    >
      {photo ? (
        <img
          src={photo.objectUrl}
          alt={photo.name}
          draggable={false}
          style={imgStyle}
          className="pointer-events-none absolute max-w-none select-none"
        />
      ) : (
        !isPreview && (
          <div
            className={[
              "flex h-full w-full flex-col items-center justify-center p-4 text-center transition-colors",
              isDragOver ? "bg-blue-100/80" : "",
            ].join(" ")}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-500 shadow-sm ring-1 ring-slate-200 sm:h-14 sm:w-14">
              <svg className="h-6 w-6 sm:h-7 sm:w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
              </svg>
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-700 sm:text-sm">
              {isDragOver ? "Drop image to place" : "Click or drop a photo here"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">
              JPG, JPEG, or PNG · {slot.label}
            </p>
          </div>
        )
      )}

      {/* Subtle selection / drop highlight overlay inside slot (edit mode only) */}
      {!isPreview && (isDragOver || (isSelected && !photo)) && (
        <div
          className={[
            "pointer-events-none absolute inset-0 border-2 border-dashed",
            isDragOver ? "border-blue-500 bg-blue-500/5" : "border-slate-300",
          ].join(" ")}
          style={{ borderRadius: `${(slot.borderRadius || 0) * stageScale}px` }}
        />
      )}
    </div>
  );
}

function DynamicDetailsOverlay({ template, details, stageScale }) {
  const fields = template.fields;
  if (!fields || !details) return null;

  const pctX = (val) => `${(val / template.width) * 100}%`;
  const pctY = (val) => `${(val / template.height) * 100}%`;

  const price = (details.price || "").trim();
  const shopName = (details.shopName || "").trim();
  const shopTagline = (details.shopTagline || "").trim();
  const location = (details.location || "").trim();
  const contact = (details.contact || "").trim();

  const pb = fields.priceBadge;
  const sn = fields.shopName;
  const st = fields.shopTagline;
  const db = fields.detailsBox;

  const priceFontSize = price.length > 9 ? 68 : price.length > 6 ? 88 : 108;

  return (
    <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
      {/* Price badge */}
      {price && pb && (
        <div
          className="absolute flex flex-col items-center justify-center bg-slate-900 text-center text-white"
          style={{
            left: pctX(pb.x),
            top: pctY(pb.y),
            width: pctX(pb.width),
            height: pctY(pb.height),
            borderRadius: `${(pb.borderRadius || 22) * stageScale}px`,
            border: `${Math.max(1, 5 * stageScale)}px solid rgba(255,255,255,0.92)`,
            boxShadow: `0 ${12 * stageScale}px ${32 * stageScale}px rgba(15,23,42,0.28)`,
          }}
        >
          <span
            className="font-bold tracking-widest uppercase text-blue-400 leading-none"
            style={{ fontSize: `${28 * stageScale}px` }}
          >
            {pb.label || "PRICE"}
          </span>
          <span
            className="mt-[4%] max-w-[88%] truncate font-extrabold leading-none text-white"
            style={{ fontSize: `${priceFontSize * stageScale}px` }}
          >
            {price}
          </span>
        </div>
      )}

      {/* Shop name */}
      {shopName && sn && (
        <div
          className="absolute truncate font-extrabold leading-none text-slate-900"
          style={{
            left: pctX(sn.x),
            top: pctY(sn.y),
            width: pctX(sn.width),
            fontSize: `${(sn.maxFontSize || 60) * stageScale}px`,
          }}
        >
          {shopName}
        </div>
      )}

      {/* Shop tagline */}
      {shopTagline && st && (
        <div
          className="absolute truncate font-medium leading-none text-slate-500"
          style={{
            left: pctX(st.x),
            top: pctY(st.y),
            width: pctX(st.width),
            fontSize: `${(st.fontSize || 34) * stageScale}px`,
          }}
        >
          {shopTagline}
        </div>
      )}

      {/* Location & Contact details inside right footer box */}
      {db && location && (
        <>
          <div
            className="absolute font-bold uppercase tracking-wider leading-none text-blue-600"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.locationLabelY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${22 * stageScale}px`,
            }}
          >
            LOCATION
          </div>
          <div
            className="absolute truncate font-semibold leading-none text-slate-900"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.locationValueY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${34 * stageScale}px`,
            }}
          >
            {location}
          </div>
        </>
      )}

      {db && contact && (
        <>
          <div
            className="absolute font-bold uppercase tracking-wider leading-none text-blue-600"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.contactLabelY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${22 * stageScale}px`,
            }}
          >
            CONTACT
          </div>
          <div
            className="absolute truncate font-semibold leading-none text-slate-900"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.contactValueY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${32 * stageScale}px`,
            }}
          >
            {contact}
          </div>
        </>
      )}
    </div>
  );
}

export default function PosterCanvas({
  template,
  photosBySlot,
  details,
  selectedSlotId,
  mode,
  onSelectSlot,
  onPan,
  onZoomChange,
  onFileDrop,
  onRequestUpload,
  onTemplateError,
}) {
  const stageRef = useRef(null);
  const [stageWidth, setStageWidth] = useState(0);
  const isPreview = mode === "preview";

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setStageWidth(rect.width);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stageScale = stageWidth > 0 ? stageWidth / template.width : 0.2;

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <div
        ref={stageRef}
        className="poster-shadow relative w-full max-w-[560px] overflow-hidden bg-white lg:max-h-[calc(100vh-140px)] lg:max-w-[calc(100vw-440px)] lg:w-auto lg:h-[calc(100vh-140px)]"
        style={{ aspectRatio: `${template.width} / ${template.height}` }}
      >
        {/* Layer 1: Predefined photo slots */}
        {template.slots.map((slot) => (
          <SlotView
            key={slot.id}
            slot={slot}
            template={template}
            photo={photosBySlot[slot.id] || null}
            stageScale={stageScale}
            isSelected={selectedSlotId === slot.id}
            isPreview={isPreview}
            onSelect={onSelectSlot}
            onPan={onPan}
            onZoomChange={onZoomChange}
            onFileDrop={onFileDrop}
            onRequestUpload={onRequestUpload}
          />
        ))}

        {/* Layer 2: Fixed A4 template PNG overlay (preserves transparent cutout & artwork) */}
        <img
          src={template.src}
          alt={template.name}
          draggable={false}
          onError={() => onTemplateError?.("Could not load the poster template PNG.")}
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain"
        />

        {/* Layer 3: Live editable price badge, shop branding, location & contact */}
        <DynamicDetailsOverlay
          template={template}
          details={details}
          stageScale={stageScale}
        />
      </div>

      {/* Subtle caption below the A4 sheet */}
      <p className="mt-3 text-center text-xs text-slate-500">
        {isPreview
          ? "Preview mode — showing final composed A4 poster"
          : "Edit mode — drag inside the photo area to reposition, scroll to zoom"}
      </p>
    </div>
  );
}
