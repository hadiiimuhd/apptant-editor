"use client";

import { useMemo, useState } from "react";
import ObjectsPanel from "./ObjectsPanel";
import TextPanel from "./TextPanel";

export default function TemplatePicker({
  activeTab,
  onChangeTab,
  templates,
  activeTemplateId,
  onSelectTemplate,
  onUploadCustomTemplate,
  onRemoveCustomTemplate,
  placedObjects,
  selectedObjectId,
  onAddBuiltInObject,
  onUploadCustomObject,
  onSelectObject,
  onRemoveObject,
  placedTexts,
  selectedTextId,
  onAddText,
  onSelectText,
  onRemoveText,
}) {
  const [selectedCategory, setSelectedCategory] = useState("All");

  const categories = useMemo(() => {
    const unique = new Set(templates.map((t) => t.category || "Other"));
    return ["All", ...unique];
  }, [templates]);

  const effectiveCategory = categories.includes(selectedCategory)
    ? selectedCategory
    : "All";

  const filteredTemplates = useMemo(() => {
    if (effectiveCategory === "All") return templates;
    return templates.filter((t) => (t.category || "Other") === effectiveCategory);
  }, [templates, effectiveCategory]);

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:max-h-[calc(100vh-56px)] lg:w-[272px] lg:border-r lg:border-b-0">
      {/* Top tab switch: Templates | Objects | Text */}
      <div className="grid grid-cols-3 gap-1 border-b border-slate-200 p-2">
        <button
          type="button"
          onClick={() => onChangeTab("templates")}
          className={`inline-flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
            activeTab === "templates"
              ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 9h18M9 21V9" />
          </svg>
          Templates
        </button>

        <button
          type="button"
          onClick={() => onChangeTab("objects")}
          className={`relative inline-flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
            activeTab === "objects"
              ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="9" cy="9" r="5" />
            <rect x="12" y="12" width="9" height="9" rx="2" />
          </svg>
          Objects
          {placedObjects.length > 0 && (
            <span className="absolute top-0.5 right-1.5 rounded-full bg-blue-600 px-1 text-[9px] font-bold leading-tight text-white">
              {placedObjects.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onChangeTab("text")}
          className={`relative inline-flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
            activeTab === "text"
              ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <span className="flex h-3.5 w-3.5 items-center justify-center text-sm font-black leading-none">
            T
          </span>
          Text
          {placedTexts.length > 0 && (
            <span className="absolute top-0.5 right-1.5 rounded-full bg-blue-600 px-1 text-[9px] font-bold leading-tight text-white">
              {placedTexts.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === "objects" ? (
        <ObjectsPanel
          placedObjects={placedObjects}
          selectedObjectId={selectedObjectId}
          onAddBuiltInObject={onAddBuiltInObject}
          onUploadCustomObject={onUploadCustomObject}
          onSelectObject={onSelectObject}
          onRemoveObject={onRemoveObject}
        />
      ) : activeTab === "text" ? (
        <TextPanel
          placedTexts={placedTexts}
          selectedTextId={selectedTextId}
          onAddText={onAddText}
          onSelectText={onSelectText}
          onRemoveText={onRemoveText}
        />
      ) : (
        <>
          <div className="border-b border-slate-100 px-3.5 pt-3 pb-2.5">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Template categories">
              {categories.map((cat) => {
                const active = effectiveCategory === cat;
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

          <div className="flex gap-3 overflow-x-auto p-3 lg:flex-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:p-3.5">
            {filteredTemplates.map((tpl) => {
              const isActive = tpl.id === activeTemplateId;
              return (
                <div key={tpl.id} className="group relative w-[144px] shrink-0 lg:w-full">
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={`flex w-full flex-col overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                      isActive
                        ? "border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
                    }`}
                  >
                    <div className="relative flex w-full items-center justify-center bg-slate-100 p-2">
                      <div
                        className="relative w-full overflow-hidden rounded-sm bg-white shadow-xs ring-1 ring-slate-200/80 lg:w-[122px]"
                        style={{ aspectRatio: `${tpl.width} / ${tpl.height}` }}
                      >
                        <img
                          src={tpl.src}
                          alt={tpl.name}
                          draggable={false}
                          className="h-full w-full object-contain"
                        />
                      </div>

                      {isActive && (
                        <span
                          className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow-xs"
                          aria-label="Selected template"
                        >
                          <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                            <path
                              fillRule="evenodd"
                              d="M16.704 5.29a1 1 0 010 1.414l-7.25 7.25a1 1 0 01-1.414 0l-3.25-3.25a1 1 0 011.414-1.414l2.543 2.543 6.543-6.543a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </span>
                      )}
                    </div>

                    <div className="px-2.5 py-2">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {tpl.name}
                      </p>
                      <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                        {tpl.category}
                      </p>
                    </div>
                  </button>

                  {tpl.isCustom && (
                    <button
                      type="button"
                      onClick={() => onRemoveCustomTemplate(tpl.id)}
                      title="Remove custom template"
                      aria-label={`Remove ${tpl.name}`}
                      className="absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/95 text-slate-500 shadow-xs ring-1 ring-slate-200 transition hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-100 p-3">
            <button
              type="button"
              onClick={onUploadCustomTemplate}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-700 cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
              </svg>
              Add Custom PNG
            </button>
            <p className="mt-1.5 text-center text-[10px] leading-tight text-slate-400">
              Bring your own A4 PNG overlay
            </p>
          </div>
        </>
      )}
    </aside>
  );
}
