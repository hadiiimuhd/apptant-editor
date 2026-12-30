"use client";

import { useEffect, useRef, useState } from "react";
import { computeDrawRect, clampZoom } from "@/lib/imageTransform";
import { ZOOM_STEP } from "@/lib/templateConfig";
import { getCanvasFontFamily, loadGoogleFont } from "@/lib/fontsLibrary";
import { ShapeGlyph } from "./ObjectsPanel";

function SlotView({
  slot,
  template,
  photo,
  stageScale,
  isSelected,
  isPreview,
  onSelect,
  onContextMenu,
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
    backgroundColor: photo?.bgColor || undefined,
  };

  let imgStyle = null;
  if (photo) {
    const rect = computeDrawRect(slot, photo);
    const rot = photo.rotation || 0;
    const flip = photo.flipX ? -1 : 1;
    imgStyle = {
      left: `${((rect.x - slot.x) / slot.width) * 100}%`,
      top: `${((rect.y - slot.y) / slot.height) * 100}%`,
      width: `${(rect.width / slot.width) * 100}%`,
      height: `${(rect.height / slot.height) * 100}%`,
      transform: rot !== 0 || flip !== 1 ? `rotate(${rot}deg) scaleX(${flip})` : undefined,
      transformOrigin: "center center",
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
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelect(slot.id);
        onContextMenu?.(e, { type: "photo", id: slot.id });
      }}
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

  const theme = {
    priceBg: "#0f172a",
    priceBorder: "rgba(255, 255, 255, 0.92)",
    priceLabel: "#60a5fa",
    priceText: "#ffffff",
    priceShadow: "rgba(15, 23, 42, 0.28)",
    shopName: "#0f172a",
    shopTagline: "#64748b",
    detailLabel: "#2563eb",
    detailValue: "#0f172a",
    ...(template.theme || {}),
  };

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
          className="absolute flex flex-col items-center justify-center text-center"
          style={{
            left: pctX(pb.x),
            top: pctY(pb.y),
            width: pctX(pb.width),
            height: pctY(pb.height),
            backgroundColor: theme.priceBg,
            color: theme.priceText,
            borderRadius: `${(pb.borderRadius || 22) * stageScale}px`,
            border: `${Math.max(1, 5 * stageScale)}px solid ${theme.priceBorder}`,
            boxShadow: `0 ${12 * stageScale}px ${32 * stageScale}px ${theme.priceShadow}`,
          }}
        >
          <span
            className="font-bold tracking-widest uppercase leading-none"
            style={{ fontSize: `${28 * stageScale}px`, color: theme.priceLabel }}
          >
            {pb.label || "PRICE"}
          </span>
          <span
            className="mt-[4%] max-w-[88%] truncate font-extrabold leading-none"
            style={{ fontSize: `${priceFontSize * stageScale}px`, color: theme.priceText }}
          >
            {price}
          </span>
        </div>
      )}

      {/* Shop name */}
      {shopName && sn && (
        <div
          className="absolute truncate font-extrabold leading-none"
          style={{
            left: pctX(sn.x),
            top: pctY(sn.y),
            width: pctX(sn.width),
            fontSize: `${(sn.maxFontSize || 60) * stageScale}px`,
            color: theme.shopName,
          }}
        >
          {shopName}
        </div>
      )}

      {/* Shop tagline */}
      {shopTagline && st && (
        <div
          className="absolute truncate font-medium leading-none"
          style={{
            left: pctX(st.x),
            top: pctY(st.y),
            width: pctX(st.width),
            fontSize: `${(st.fontSize || 34) * stageScale}px`,
            color: theme.shopTagline,
          }}
        >
          {shopTagline}
        </div>
      )}

      {/* Location & Contact details inside right footer box */}
      {db && location && (
        <>
          <div
            className="absolute font-bold uppercase tracking-wider leading-none"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.locationLabelY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${22 * stageScale}px`,
              color: theme.detailLabel,
            }}
          >
            LOCATION
          </div>
          <div
            className="absolute truncate font-semibold leading-none"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.locationValueY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${34 * stageScale}px`,
              color: theme.detailValue,
            }}
          >
            {location}
          </div>
        </>
      )}

      {db && contact && (
        <>
          <div
            className="absolute font-bold uppercase tracking-wider leading-none"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.contactLabelY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${22 * stageScale}px`,
              color: theme.detailLabel,
            }}
          >
            CONTACT
          </div>
          <div
            className="absolute truncate font-semibold leading-none"
            style={{
              left: pctX(db.x + (db.paddingX || 42)),
              top: pctY(db.contactValueY),
              width: pctX(db.width - (db.paddingX || 42) * 2),
              fontSize: `${32 * stageScale}px`,
              color: theme.detailValue,
            }}
          >
            {contact}
          </div>
        </>
      )}
    </div>
  );
}

function PlacedObjectItem({
  obj,
  template,
  stageScale,
  isSelected,
  isPreview,
  onSelect,
  onContextMenu,
  onUpdate,
}) {
  const actionRef = useRef(null);

  const startDrag = (e) => {
    if (isPreview) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    onSelect(obj.id);

    e.currentTarget.setPointerCapture(e.pointerId);
    actionRef.current = {
      type: "move",
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: obj.x,
      originY: obj.y,
    };
  };

  const startResize = (handle) => (e) => {
    if (isPreview) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    onSelect(obj.id);

    e.currentTarget.setPointerCapture(e.pointerId);
    actionRef.current = {
      type: "resize",
      handle,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: obj.x,
      originY: obj.y,
      originWidth: obj.width,
      originHeight: obj.height,
      aspectRatio: obj.aspectRatio || obj.width / obj.height || 1,
    };
  };

  const handleMove = (e) => {
    const act = actionRef.current;
    if (!act || act.pointerId !== e.pointerId || !stageScale || stageScale <= 0) return;

    const dx = (e.clientX - act.startX) / stageScale;
    const dy = (e.clientY - act.startY) / stageScale;

    if (act.type === "move") {
      const nextX = Math.min(template.width, Math.max(0, act.originX + dx));
      const nextY = Math.min(template.height, Math.max(0, act.originY + dy));
      onUpdate(obj.id, { x: Math.round(nextX), y: Math.round(nextY) });
      return;
    }

    if (act.type === "resize") {
      const h = act.handle;
      const minW = obj.shapeType === "line" ? 60 : 40;
      const minH = obj.shapeType === "line" ? 12 : 40;
      let nextW = act.originWidth;
      let nextH = act.originHeight;
      let nextX = act.originX;
      let nextY = act.originY;

      // Adjust edges independently while shifting center by half the delta
      if (h.includes("e")) {
        nextW = Math.min(2480, Math.max(minW, act.originWidth + dx));
        nextX = act.originX + (nextW - act.originWidth) / 2;
      } else if (h.includes("w")) {
        nextW = Math.min(2480, Math.max(minW, act.originWidth - dx));
        nextX = act.originX - (nextW - act.originWidth) / 2;
      }

      if (h.includes("s")) {
        nextH = Math.min(3508, Math.max(minH, act.originHeight + dy));
        nextY = act.originY + (nextH - act.originHeight) / 2;
      } else if (h.includes("n")) {
        nextH = Math.min(3508, Math.max(minH, act.originHeight - dy));
        nextY = act.originY - (nextH - act.originHeight) / 2;
      }

      // Maintain aspect ratio when corner-dragging a locked object
      const isCorner = h.length === 2;
      if (isCorner && obj.lockAspect) {
        const scale = Math.max(nextW / act.originWidth, nextH / act.originHeight);
        nextW = Math.min(2480, Math.max(minW, act.originWidth * scale));
        nextH = Math.min(3508, Math.max(minH, nextW / act.aspectRatio));
        nextX = act.originX + (h.includes("e") ? 1 : -1) * ((nextW - act.originWidth) / 2);
        nextY = act.originY + (h.includes("s") ? 1 : -1) * ((nextH - act.originHeight) / 2);
      }

      onUpdate(obj.id, {
        x: Math.round(nextX),
        y: Math.round(nextY),
        width: Math.round(nextW),
        height: Math.round(nextH),
        aspectRatio: obj.lockAspect ? act.aspectRatio : nextW / Math.max(1, nextH),
      });
    }
  };

  const endAction = (e) => {
    const act = actionRef.current;
    if (!act || (e && act.pointerId !== e.pointerId)) return;
    if (e && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    actionRef.current = null;
  };

  const style = {
    left: `${(obj.x / template.width) * 100}%`,
    top: `${(obj.y / template.height) * 100}%`,
    width: `${(obj.width / template.width) * 100}%`,
    height: `${(obj.height / template.height) * 100}%`,
    opacity: obj.opacity ?? 1,
    transform: `translate(-50%, -50%) rotate(${obj.rotation || 0}deg)`,
  };

  return (
    <div
      style={style}
      onPointerDown={startDrag}
      onPointerMove={handleMove}
      onPointerUp={endAction}
      onPointerCancel={endAction}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isPreview) {
          onSelect(obj.id);
          onContextMenu?.(e, { type: "object", id: obj.id });
        }
      }}
      className={[
        "absolute select-none touch-none",
        isPreview ? "pointer-events-none" : "pointer-events-auto cursor-move",
        !isPreview && isSelected ? "ring-2 ring-blue-500 ring-offset-1 ring-offset-transparent" : "",
        !isPreview && !isSelected ? "hover:ring-1 hover:ring-blue-400/70" : "",
      ].join(" ")}
    >
      {obj.kind === "shape" ? (
        <div className="pointer-events-none h-full w-full">
          <ShapeGlyph obj={obj} className="h-full w-full" />
        </div>
      ) : (
        <img
          src={obj.src}
          alt={obj.name}
          draggable={false}
          className="pointer-events-none h-full w-full select-none object-fill"
        />
      )}

      {!isPreview && isSelected && (
        <>
          {[
            { id: "nw", cls: "-top-1.5 -left-1.5 cursor-nwse-resize h-3.5 w-3.5 rounded-full" },
            { id: "ne", cls: "-top-1.5 -right-1.5 cursor-nesw-resize h-3.5 w-3.5 rounded-full" },
            { id: "sw", cls: "-bottom-1.5 -left-1.5 cursor-nesw-resize h-3.5 w-3.5 rounded-full" },
            { id: "se", cls: "-bottom-1.5 -right-1.5 cursor-nwse-resize h-3.5 w-3.5 rounded-full" },
            { id: "n", cls: "-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize h-2.5 w-4 rounded-full" },
            { id: "s", cls: "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize h-2.5 w-4 rounded-full" },
            { id: "w", cls: "top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize h-4 w-2.5 rounded-full" },
            { id: "e", cls: "top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize h-4 w-2.5 rounded-full" },
          ].map((h) => (
            <div
              key={h.id}
              onPointerDown={startResize(h.id)}
              onPointerMove={handleMove}
              onPointerUp={endAction}
              onPointerCancel={endAction}
              title="Drag to resize"
              className={`absolute border-2 border-white bg-blue-600 shadow-sm touch-none ${h.cls}`}
            />
          ))}
        </>
      )}
    </div>
  );
}

function PlacedTextItem({
  item,
  template,
  stageScale,
  isSelected,
  isPreview,
  onSelect,
  onContextMenu,
  onUpdate,
  onDoubleClick,
}) {
  const dragRef = useRef(null);

  useEffect(() => {
    if (item.fontFamily) loadGoogleFont(item.fontFamily);
  }, [item.fontFamily]);

  const startDrag = (e) => {
    if (isPreview) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    onSelect(item.id);

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: item.x,
      originY: item.y,
    };
  };

  const handleMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !stageScale || stageScale <= 0) return;
    const dx = (e.clientX - drag.startX) / stageScale;
    const dy = (e.clientY - drag.startY) / stageScale;
    const nextX = Math.min(template.width, Math.max(0, drag.originX + dx));
    const nextY = Math.min(template.height, Math.max(0, drag.originY + dy));
    onUpdate(item.id, { x: Math.round(nextX), y: Math.round(nextY) });
  };

  const endDrag = (e) => {
    const drag = dragRef.current;
    if (!drag || (e && drag.pointerId !== e.pointerId)) return;
    if (e && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  const fontSize = Math.max(16, item.fontSize || 72);
  const padX = item.bgColor ? fontSize * 0.42 * stageScale : 0;
  const padY = item.bgColor ? fontSize * 0.22 * stageScale : 0;

  return (
    <div
      onPointerDown={startDrag}
      onPointerMove={handleMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isPreview) {
          onSelect(item.id);
          onContextMenu?.(e, { type: "text", id: item.id });
        }
      }}
      onDoubleClick={(e) => {
        if (isPreview) return;
        e.stopPropagation();
        onSelect(item.id);
        onDoubleClick?.(item.id);
      }}
      style={{
        left: `${(item.x / template.width) * 100}%`,
        top: `${(item.y / template.height) * 100}%`,
        fontSize: `${fontSize * stageScale}px`,
        fontFamily: getCanvasFontFamily(item.fontFamily),
        lineHeight: 1.18,
        fontWeight: item.fontWeight || "700",
        color: item.color || "#0f172a",
        backgroundColor: item.bgColor || "transparent",
        textAlign: item.align || "center",
        padding: item.bgColor ? `${padY}px ${padX}px` : "0",
        borderRadius: item.bgColor ? `${fontSize * 0.28 * stageScale}px` : "0",
        opacity: item.opacity ?? 1,
        transform: `translate(-50%, -50%) rotate(${item.rotation || 0}deg)`,
        whiteSpace: "pre",
      }}
      className={[
        "absolute select-none touch-none",
        isPreview ? "pointer-events-none" : "pointer-events-auto cursor-move",
        !isPreview && isSelected
          ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-transparent"
          : "",
        !isPreview && !isSelected ? "hover:ring-1 hover:ring-blue-400/70" : "",
      ].join(" ")}
    >
      {item.text || " "}
    </div>
  );
}

function PhotoResizeHandles({ slot, template, photo, stageScale, onZoomChange }) {
  const dragRef = useRef(null);
  if (!slot || !photo || !stageScale || stageScale <= 0) return null;

  const rect = computeDrawRect(slot, photo);
  // Clamp displayed handle box gently within poster bounds so handles stay grabbable even at 500% zoom
  const left = Math.max(8, rect.x);
  const top = Math.max(8, rect.y);
  const right = Math.min(template.width - 8, rect.x + rect.width);
  const bottom = Math.min(template.height - 8, rect.y + rect.height);
  const boxW = Math.max(24, right - left);
  const boxH = Math.max(24, bottom - top);

  const startHandleDrag = (corner) => (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const centerScreenX =
      e.currentTarget.closest("[data-poster-stage]").getBoundingClientRect().left +
      rect.centerX * stageScale;
    const centerScreenY =
      e.currentTarget.closest("[data-poster-stage]").getBoundingClientRect().top +
      rect.centerY * stageScale;
    const startDist = Math.max(
      12,
      Math.hypot(e.clientX - centerScreenX, e.clientY - centerScreenY)
    );

    dragRef.current = {
      corner,
      pointerId: e.pointerId,
      centerScreenX,
      centerScreenY,
      startDist,
      startZoom: photo.zoom || 1,
    };
  };

  const handleMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const curDist = Math.max(
      8,
      Math.hypot(e.clientX - drag.centerScreenX, e.clientY - drag.centerScreenY)
    );
    const nextZoom = clampZoom(drag.startZoom * (curDist / drag.startDist));
    onZoomChange(slot.id, nextZoom);
  };

  const endDrag = (e) => {
    const drag = dragRef.current;
    if (!drag || (e && drag.pointerId !== e.pointerId)) return;
    if (e && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  const handles = [
    { id: "nw", cls: "-top-1.5 -left-1.5 cursor-nwse-resize" },
    { id: "ne", cls: "-top-1.5 -right-1.5 cursor-nesw-resize" },
    { id: "sw", cls: "-bottom-1.5 -left-1.5 cursor-nesw-resize" },
    { id: "se", cls: "-bottom-1.5 -right-1.5 cursor-nwse-resize" },
  ];

  return (
    <div
      className="pointer-events-none absolute border border-blue-500/75"
      style={{
        left: `${(left / template.width) * 100}%`,
        top: `${(top / template.height) * 100}%`,
        width: `${(boxW / template.width) * 100}%`,
        height: `${(boxH / template.height) * 100}%`,
      }}
    >
      {handles.map((h) => (
        <div
          key={h.id}
          onPointerDown={startHandleDrag(h.id)}
          onPointerMove={handleMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          title="Drag corner to resize photo"
          className={`pointer-events-auto absolute h-3.5 w-3.5 rounded-full border-2 border-white bg-blue-600 shadow-sm touch-none ${h.cls}`}
        />
      ))}
    </div>
  );
}

export default function PosterCanvas({
  template,
  photosBySlot,
  details,
  placedObjects = [],
  placedTexts = [],
  selectedSlotId,
  selectedObjectId,
  selectedTextId,
  mode,
  onSelectSlot,
  onSelectObject,
  onUpdateObject,
  onSelectText,
  onUpdateText,
  onEditTextFocus,
  onContextMenu,
  onPan,
  onZoomChange,
  onFileDrop,
  onRequestUpload,
  onTemplateLoad,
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
    <div
      className="flex flex-1 flex-col items-center justify-center p-4 sm:p-6 lg:p-8"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onSelectObject?.(null);
          onSelectText?.(null);
        }
      }}
    >
      <div
        ref={stageRef}
        data-poster-stage="true"
        onContextMenu={(e) => {
          e.preventDefault();
          onContextMenu?.(e, { type: "canvas" });
        }}
        className="poster-shadow relative w-full max-w-[540px] overflow-hidden bg-white lg:max-h-[calc(100vh-140px)] lg:max-w-[calc(100vw-686px)] lg:w-auto lg:h-[calc(100vh-140px)]"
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
            onSelect={(id) => {
              onSelectObject?.(null);
              onSelectText?.(null);
              onSelectSlot(id);
            }}
            onContextMenu={onContextMenu}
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
          onLoad={() => onTemplateLoad?.()}
          onError={() => onTemplateError?.("Could not load the poster template PNG.")}
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain"
        />

        {/* Layer 3: Live editable price badge, shop branding, location & contact */}
        <DynamicDetailsOverlay
          template={template}
          details={details}
          stageScale={stageScale}
        />

        {/* Layer 4: Unified z-ordered objects & custom text layers */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {[
            ...placedObjects.map((obj, idx) => ({
              kind: "object",
              z: typeof obj.zIndex === "number" ? obj.zIndex : idx + 1,
              order: idx,
              data: obj,
            })),
            ...placedTexts.map((item, idx) => ({
              kind: "text",
              z: typeof item.zIndex === "number" ? item.zIndex : 1000 + idx + 1,
              order: 1000 + idx,
              data: item,
            })),
          ]
            .sort((a, b) => (a.z !== b.z ? a.z - b.z : a.order - b.order))
            .map((layer) =>
              layer.kind === "object" ? (
                <PlacedObjectItem
                  key={layer.data.id}
                  obj={layer.data}
                  template={template}
                  stageScale={stageScale}
                  isSelected={selectedObjectId === layer.data.id}
                  isPreview={isPreview}
                  onSelect={(id) => onSelectObject?.(id)}
                  onContextMenu={onContextMenu}
                  onUpdate={(id, patch) => onUpdateObject?.(id, patch)}
                />
              ) : (
                <PlacedTextItem
                  key={layer.data.id}
                  item={layer.data}
                  template={template}
                  stageScale={stageScale}
                  isSelected={selectedTextId === layer.data.id}
                  isPreview={isPreview}
                  onSelect={(id) => onSelectText?.(id)}
                  onContextMenu={onContextMenu}
                  onUpdate={(id, patch) => onUpdateText?.(id, patch)}
                  onDoubleClick={onEditTextFocus}
                />
              )
            )}
        </div>
        {/* Layer 5: Floating corner resize handles for the active slot photo (Edit mode only) */}
        {!isPreview && !selectedObjectId && !selectedTextId && selectedSlotId && photosBySlot[selectedSlotId] && (
          <PhotoResizeHandles
            slot={template.slots.find((s) => s.id === selectedSlotId)}
            template={template}
            photo={photosBySlot[selectedSlotId]}
            stageScale={stageScale}
            onZoomChange={onZoomChange}
          />
        )}
      </div>

      {/* Subtle caption below the A4 sheet */}
      <p className="mt-3 text-center text-xs text-slate-500">
        {isPreview
          ? "Preview mode — showing final composed A4 poster"
          : selectedTextId
          ? "Text selected — drag to move, double-click to edit wording"
          : selectedObjectId
          ? "Object selected — drag to move, drag corner dot to resize"
          : "Edit mode — drag photo to move, drag corner dots or scroll to resize"}
      </p>
    </div>
  );
}
