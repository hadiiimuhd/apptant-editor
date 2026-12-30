"use client";

import { useMemo, useState } from "react";
import { buildEditPosterPayload, buildImageGenPrompt } from "@/lib/aiPromptBuilder";
import { ShapeGlyph } from "./ObjectsPanel";

export default function AIPanel({
  brandProfile,
  templates,
  activeTemplate,
  details,
  photosBySlot,
  placedObjects,
  placedTexts,
  assetCatalog,
  isBusy,
  onOpenBrandKit,
  onRunEditPoster,
  onRunGenerateImage,
}) {
  const [aiMode, setAiMode] = useState("edit"); // "edit" | "image"
  const [prompt, setPrompt] = useState("");
  const [imageTarget, setImageTarget] = useState("photo"); // "photo" | "object"
  const [referenceAssetId, setReferenceAssetId] = useState("");
  const [showInspect, setShowInspect] = useState(false);

  // Detect live @mention query at the end of the prompt
  const mentionMatch = prompt.match(/@([a-z0-9-]*)$/i);
  const mentionQuery = mentionMatch ? mentionMatch[1].toLowerCase() : null;

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    return assetCatalog
      .filter(
        (a) =>
          a.id.toLowerCase().includes(mentionQuery) ||
          a.name.toLowerCase().includes(mentionQuery)
      )
      .slice(0, 6);
  }, [mentionQuery, assetCatalog]);

  const previewPayload = useMemo(
    () =>
      buildEditPosterPayload({
        brandProfile,
        templates,
        activeTemplate,
        details,
        photosBySlot,
        placedObjects,
        placedTexts,
        assetCatalog,
        userPrompt: prompt || "Create a clean promotional offer",
      }),
    [
      brandProfile,
      templates,
      activeTemplate,
      details,
      photosBySlot,
      placedObjects,
      placedTexts,
      assetCatalog,
      prompt,
    ]
  );

  const imageGenPreview = useMemo(
    () =>
      buildImageGenPrompt({
        brandProfile,
        userPrompt: prompt || "Studio product photo",
        target: imageTarget,
      }),
    [brandProfile, prompt, imageTarget]
  );

  const referenceCandidates = useMemo(
    () => assetCatalog.filter((a) => a.source !== "builtin-object"),
    [assetCatalog]
  );

  const insertMention = (handle) => {
    setPrompt((prev) => prev.replace(/@([a-z0-9-]*)$/i, `@${handle} `));
  };

  const handleSubmit = async () => {
    if (!prompt.trim() || isBusy) return;
    if (aiMode === "edit") {
      await onRunEditPoster(prompt.trim(), previewPayload);
    } else {
      const refAsset = referenceAssetId
        ? assetCatalog.find((a) => a.id === referenceAssetId) || null
        : null;
      await onRunGenerateImage({
        prompt: imageGenPreview,
        rawPrompt: prompt.trim(),
        target: imageTarget,
        referenceAsset: refAsset,
      });
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Active Brand Kit Pill */}
      <div className="border-b border-slate-100 bg-slate-50/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Active Brand Kit
            </p>
            <p className="truncate text-xs font-bold text-slate-900">
              {brandProfile?.businessName || "Default Brand"}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenBrandKit}
            className="shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            Edit Kit
          </button>
        </div>
        <p className="mt-1 text-[10px] text-slate-500">
          ~{previewPayload.estimatedPrefixTokens} cached tokens ·{" "}
          {
            (brandProfile?.extraInstructions || []).filter((r) => r.enabled).length
          }{" "}
          rules active
        </p>
      </div>

      {/* Mode Switch: Edit Poster (cheap JSON) vs Generate Image */}
      <div className="border-b border-slate-100 p-3 pb-2.5">
        <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 ring-1 ring-slate-200/80">
          <button
            type="button"
            onClick={() => setAiMode("edit")}
            className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              aiMode === "edit"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Edit Poster
          </button>
          <button
            type="button"
            onClick={() => setAiMode("image")}
            className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              aiMode === "image"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Generate Image
          </button>
        </div>
      </div>

      {/* Scrollable Prompt Area */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        <div className="relative space-y-1.5">
          <label
            htmlFor="ai-prompt-input"
            className="block text-[11px] font-semibold text-slate-700"
          >
            {aiMode === "edit"
              ? "What should change? (type @ for assets)"
              : "Describe the image to generate"}
          </label>
          <textarea
            id="ai-prompt-input"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              aiMode === "edit"
                ? 'e.g. "Switch to Sports template, set price ₹999, add @badge-sale-burst top right"'
                : 'e.g. "Clean studio product shot of a red football jersey on dark background"'
            }
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />

          {/* Live @mention autocomplete dropdown */}
          {aiMode === "edit" && mentionSuggestions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
              {mentionSuggestions.map((asset) => (
                <button
                  key={asset.key}
                  type="button"
                  onClick={() => insertMention(asset.id)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-blue-50 cursor-pointer"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-100 p-0.5">
                    {asset.kind === "shape" && asset.preset ? (
                      <ShapeGlyph
                        obj={{
                          ...asset.preset,
                          width: asset.preset.width / 10,
                          height: asset.preset.height / 10,
                          cornerRadius: (asset.preset.cornerRadius || 0) / 10,
                          strokeWidth: (asset.preset.strokeWidth || 0) / 6,
                        }}
                        className="max-h-full max-w-full"
                      />
                    ) : (
                      <img
                        src={asset.src}
                        alt={asset.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[11px] font-semibold text-blue-700">
                      @{asset.id}
                    </p>
                    <p className="truncate text-[10px] text-slate-500">{asset.name}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Image Generation Options */}
        {aiMode === "image" && (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <div>
              <span className="mb-1 block text-[10px] font-semibold text-slate-500 uppercase">
                Place As
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "photo", label: "Hero Photo (3:4)" },
                  { id: "object", label: "Object / Sticker (1:1)" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setImageTarget(opt.id)}
                    className={`rounded-md border px-2 py-1.5 text-[10px] font-semibold transition cursor-pointer ${
                      imageTarget === opt.id
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold text-slate-500 uppercase">
                Optional Reference Asset (1 image max)
              </label>
              <select
                value={referenceAssetId}
                onChange={(e) => setReferenceAssetId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-800"
              >
                <option value="">None (text only — lowest cost)</option>
                {referenceCandidates.map((a) => (
                  <option key={a.key} value={a.id}>
                    @{a.id} — {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Primary Run Button */}
        <button
          type="button"
          disabled={!prompt.trim() || isBusy}
          onClick={handleSubmit}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isBusy ? (
            <>
              <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3.5" />
                <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              {aiMode === "edit" ? "Applying AI Edit..." : "Generating Image..."}
            </>
          ) : aiMode === "edit" ? (
            "Apply AI Poster Edit"
          ) : (
            "Generate & Place Image"
          )}
        </button>

        {/* One-Click Auto-Perfect Layout & Photo Framing */}
        {aiMode === "edit" && (
          <button
            type="button"
            disabled={isBusy}
            onClick={async () => {
              const autoPrompt =
                "Auto-perfect this poster: adjust the uploaded photo framing (fitMode/zoom/offset so the whole subject sits cleanly inside the slot), fine-tune slot bounds if helpful, ensure cohesive Google Fonts and high contrast on any text, and balance existing objects/badges neatly near corners without blocking the main photo.";
              const autoPayload = buildEditPosterPayload({
                brandProfile,
                templates,
                activeTemplate,
                details,
                photosBySlot,
                placedObjects,
                placedTexts,
                assetCatalog,
                userPrompt: autoPrompt,
              });
              await onRunEditPoster(autoPrompt, autoPayload);
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100/80 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6l-5 3.6 1.9-5.8L4 8.8h6.1L12 3z" />
            </svg>
            Auto-Perfect Fit &amp; Layout
          </button>
        )}

        {/* Token Estimate + Quick Tip */}
        {aiMode === "edit" && (
          <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[10px] font-medium text-emerald-800 ring-1 ring-emerald-200/70">
            <span>Est. input: ~{previewPayload.estimatedInputTokens} tokens</span>
            <span>No image bytes sent</span>
          </div>
        )}

        {/* Quick Inspect Payload Drawer (Dry-Run Transparency) */}
        <div className="border-t border-slate-100 pt-2.5">
          <button
            type="button"
            onClick={() => setShowInspect((s) => !s)}
            className="flex w-full items-center justify-between text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <span>Inspect Prompt Payload</span>
            <span>{showInspect ? "▾" : "▸"}</span>
          </button>

          {showInspect && (
            <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              {aiMode === "edit" ? (
                <>
                  <div>
                    <p className="text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                      Cached System Prefix (~{previewPayload.estimatedPrefixTokens} tok)
                    </p>
                    <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap font-mono text-[10px] leading-relaxed text-slate-600">
                      {previewPayload.systemPrompt}
                    </pre>
                  </div>
                  <div className="border-t border-slate-200 pt-2">
                    <p className="text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                      User Message
                    </p>
                    <pre className="mt-1 whitespace-pre-wrap font-mono text-[10px] leading-relaxed text-slate-800">
                      {previewPayload.userMessage}
                    </pre>
                  </div>
                </>
              ) : (
                <pre className="whitespace-pre-wrap font-mono text-[10px] leading-relaxed text-slate-700">
                  {imageGenPreview}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
