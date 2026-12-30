"use client";

import { useMemo, useState } from "react";
import {
  BUILT_IN_OBJECTS,
  OBJECT_CATEGORIES,
  getShapeSvgPoints,
} from "@/lib/objectsLibrary";

export function ShapeGlyph({ obj, className = "h-full w-full" }) {
  const w = obj.width || 100;
  const h = obj.height || 100;
  const fill = obj.noFill ? "none" : obj.fillColor || "#2563eb";
  const strokeW = Math.max(0, Number(obj.strokeWidth) || 0);
  const stroke = strokeW > 0 ? obj.strokeColor || "#0f172a" : "none";
  const half = strokeW / 2;

  if (obj.shapeType === "line") {
    const lw = Math.max(4, strokeW || 16);
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className={className}
        overflow="visible"
      >
        <line
          x1={0}
          y1={h / 2}
          x2={w}
          y2={h / 2}
          stroke={obj.fillColor || obj.strokeColor || "#0f172a"}
          strokeWidth={lw}
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (obj.shapeType === "circle") {
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className={className}
      >
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={Math.max(1, w / 2 - half)}
          ry={Math.max(1, h / 2 - half)}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeW}
        />
      </svg>
    );
  }

  if (
    obj.shapeType === "rectangle" ||
    obj.shapeType === "rounded-rect" ||
    obj.shapeType === "square"
  ) {
    const r = Math.min(obj.cornerRadius || 0, Math.min(w, h) / 2);
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className={className}
      >
        <rect
          x={half}
          y={half}
          width={Math.max(1, w - strokeW)}
          height={Math.max(1, h - strokeW)}
          rx={r}
          ry={r}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeW}
        />
      </svg>
    );
  }

  const pts = getShapeSvgPoints(obj.shapeType, w, h);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={className}
      overflow="visible"
    >
      <polygon
        points={pts}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeW}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ObjectsPanel({
  placedObjects,
  selectedObjectId,
  onAddBuiltInObject,
  onUploadCustomObject,
  onSelectObject,
  onRemoveObject,
}) {
  const [selectedCategory, setSelectedCategory] = useState("All");

  const filteredObjects = useMemo(() => {
    if (selectedCategory === "All") return BUILT_IN_OBJECTS;
    return BUILT_IN_OBJECTS.filter((obj) => obj.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Upload custom logo / image / sticker CTA */}
      <div className="border-b border-slate-100 p-3.5">
        <button
          type="button"
          onClick={onUploadCustomObject}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
          </svg>
          Upload Image / Logo
        </button>
        <p className="mt-1.5 text-center text-[10px] leading-tight text-slate-500">
          Add shapes below or upload your logo, QR, or sticker
        </p>
      </div>

      {/* Category filter pills */}
      <div className="border-b border-slate-100 px-3.5 py-2.5">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Object categories">
          {OBJECT_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Shapes & Objects Grid + Active Layers List */}
      <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-2">
          {filteredObjects.map((obj) => (
            <button
              key={obj.id}
              type="button"
              onClick={() => onAddBuiltInObject(obj)}
              title={`Add ${obj.name} to poster`}
              className="group flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/70 p-2 text-center transition hover:border-blue-400 hover:bg-blue-50/50 hover:shadow-xs cursor-pointer"
            >
              <div className="flex h-14 w-full items-center justify-center rounded-lg bg-white p-2 ring-1 ring-slate-200/70">
                {obj.kind === "shape" ? (
                  <div className="flex h-full w-full items-center justify-center transition group-hover:scale-105">
                    <ShapeGlyph
                      obj={{ ...obj, width: obj.width / 10, height: obj.height / 10, cornerRadius: (obj.cornerRadius || 0) / 10, strokeWidth: (obj.strokeWidth || 0) / 6 }}
                      className="max-h-full max-w-full"
                    />
                  </div>
                ) : (
                  <img
                    src={obj.src}
                    alt={obj.name}
                    draggable={false}
                    className="max-h-full max-w-full object-contain transition group-hover:scale-105"
                  />
                )}
              </div>
              <span className="mt-1.5 w-full truncate text-[11px] font-medium text-slate-700">
                {obj.name}
              </span>
            </button>
          ))}
        </div>

        {/* Active objects on poster (Layers list) */}
        {placedObjects.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                On Poster
              </h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {placedObjects.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {[...placedObjects].reverse().map((obj) => {
                const isSelected = obj.id === selectedObjectId;
                return (
                  <div
                    key={obj.id}
                    className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                      isSelected
                        ? "border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectObject(obj.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-slate-100 p-1">
                        {obj.kind === "shape" ? (
                          <ShapeGlyph
                            obj={{ ...obj, width: obj.width / 10, height: obj.height / 10, cornerRadius: (obj.cornerRadius || 0) / 10, strokeWidth: (obj.strokeWidth || 0) / 6 }}
                            className="max-h-full max-w-full"
                          />
                        ) : (
                          <img
                            src={obj.src}
                            alt={obj.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        )}
                      </div>
                      <span className="truncate text-xs font-medium text-slate-800">
                        {obj.name}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveObject(obj.id)}
                      aria-label={`Remove ${obj.name}`}
                      className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
