"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_FONT_FAMILY,
  FONT_CATEGORIES,
  GOOGLE_FONTS_CATALOG,
  getCanvasFontFamily,
  loadGoogleFont,
  preloadFontPreviewBatch,
  sanitizeFontFamily,
} from "@/lib/fontsLibrary";

export default function FontPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const containerRef = useRef(null);

  const activeFont = value || DEFAULT_FONT_FAMILY;

  // Ensure selected font is loaded for immediate preview
  useEffect(() => {
    loadGoogleFont(activeFont);
  }, [activeFont]);

  const filteredFonts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GOOGLE_FONTS_CATALOG.filter((f) => {
      const catOk = category === "All" || f.category === category;
      const qOk = !q || f.family.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [query, category]);

  // Lazy-load previews for currently visible fonts when dropdown opens
  useEffect(() => {
    if (!open) return;
    preloadFontPreviewBatch(filteredFonts.slice(0, 24).map((f) => f.family));
  }, [open, filteredFonts]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cleanQuery = sanitizeFontFamily(query);
  const exactMatch = GOOGLE_FONTS_CATALOG.some(
    (f) => f.family.toLowerCase() === cleanQuery.toLowerCase()
  );

  const handlePick = (family) => {
    loadGoogleFont(family);
    onChange(family);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((s) => !s)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs text-slate-900 transition hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
      >
        <span
          className="truncate text-sm leading-tight"
          style={{ fontFamily: getCanvasFontFamily(activeFont) }}
        >
          {activeFont}
        </span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/12">
          {/* Minimal Search Input */}
          <div className="border-b border-slate-100 p-2">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && cleanQuery) {
                  e.preventDefault();
                  const match = filteredFonts[0]?.family || cleanQuery;
                  handlePick(match);
                }
              }}
              placeholder="Search or type any Google Font..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />

            {/* Category filter pills */}
            <div className="mt-1.5 flex flex-wrap gap-1">
              {FONT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                    category === cat
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Font List */}
          <div className="max-h-56 overflow-y-auto p-1">
            {cleanQuery && !exactMatch && (
              <button
                type="button"
                onClick={() => handlePick(cleanQuery)}
                className="mb-1 flex w-full items-center justify-between rounded-lg bg-blue-50 px-2.5 py-2 text-left text-xs font-semibold text-blue-700 transition hover:bg-blue-100 cursor-pointer"
              >
                <span className="truncate">Load &ldquo;{cleanQuery}&rdquo;</span>
                <span className="shrink-0 text-[10px] font-medium text-blue-600">
                  Google Fonts
                </span>
              </button>
            )}

            {filteredFonts.map((font) => {
              const selected = font.family.toLowerCase() === activeFont.toLowerCase();
              return (
                <button
                  key={font.family}
                  type="button"
                  onClick={() => handlePick(font.family)}
                  onMouseEnter={() => loadGoogleFont(font.family)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition cursor-pointer ${
                    selected
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <span
                    className="truncate text-sm leading-snug"
                    style={{ fontFamily: getCanvasFontFamily(font.family) }}
                  >
                    {font.family}
                  </span>
                  <span className="ml-2 shrink-0 text-[9px] font-medium text-slate-400">
                    {font.category}
                  </span>
                </button>
              );
            })}

            {filteredFonts.length === 0 && !cleanQuery && (
              <p className="px-3 py-4 text-center text-xs text-slate-400">
                No fonts found.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
