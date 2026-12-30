"use client";

const TEXT_PRESETS = [
  {
    id: "headline",
    label: "Add Headline",
    sample: "NEW COLLECTION",
    fontFamily: "Bebas Neue",
    fontSize: 164,
    fontWeight: "700",
    bgColor: "",
    align: "center",
    previewClass: "text-base font-extrabold tracking-tight text-slate-900",
  },
  {
    id: "subheading",
    label: "Add Subheading",
    sample: "Now Available In Store",
    fontFamily: "Inter",
    fontSize: 80,
    fontWeight: "600",
    bgColor: "",
    align: "center",
    previewClass: "text-sm font-semibold text-slate-700",
  },
  {
    id: "promo-tag",
    label: "Add Highlight Label",
    sample: "FLAT 20% OFF",
    fontFamily: "Poppins",
    fontSize: 64,
    fontWeight: "800",
    bgColor: "#2563eb",
    colorOverride: "#ffffff",
    align: "center",
    previewClass:
      "inline-block rounded-md bg-blue-600 px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-white",
  },
  {
    id: "body",
    label: "Add Body Text",
    sample: "Visit our store for custom\nsizing & exclusive deals.",
    fontFamily: "Inter",
    fontSize: 52,
    fontWeight: "400",
    bgColor: "",
    align: "center",
    previewClass: "text-xs font-normal text-slate-600",
  },
];

export default function TextPanel({
  placedTexts,
  selectedTextId,
  onAddText,
  onSelectText,
  onRemoveText,
}) {
  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Primary Add Text Box button */}
      <div className="border-b border-slate-100 p-3.5">
        <button
          type="button"
          onClick={() => onAddText(TEXT_PRESETS[0])}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
          </svg>
          Add a Text Box
        </button>
        <p className="mt-1.5 text-center text-[10px] leading-tight text-slate-500">
          Add headlines, offers, captions, or store notes
        </p>
      </div>

      {/* Presets & Active Text Layers */}
      <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
        <div className="space-y-2">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Quick Styles
          </h3>

          <div className="space-y-2">
            {TEXT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onAddText(preset)}
                className="flex w-full flex-col items-start gap-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-blue-400 hover:bg-blue-50/50 hover:shadow-xs cursor-pointer"
              >
                <span className={preset.previewClass}>{preset.label}</span>
                <span className="truncate text-[10px] text-slate-500">
                  {preset.sample.replace(/\n/g, " ")}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Active text items on poster */}
        {placedTexts.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Text Layers
              </h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {placedTexts.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {[...placedTexts].reverse().map((item) => {
                const isSelected = item.id === selectedTextId;
                const label = (item.text || "").replace(/\n/g, " ").trim() || "Empty text";
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                      isSelected
                        ? "border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectText(item.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 text-[11px] font-bold text-slate-700">
                        T
                      </span>
                      <span className="truncate text-xs font-medium text-slate-800">
                        {label}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveText(item.id)}
                      aria-label={`Remove text "${label}"`}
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
