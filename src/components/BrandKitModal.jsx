"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildBrandPromptText,
  compressLogoFileToDataUrl,
  estimateTokens,
  slugifyHandle,
} from "@/lib/brandProfile";

export default function BrandKitModal({
  isOpen,
  profiles,
  activeProfile,
  templates,
  uploadedImages = [],
  uploadedAssets,
  assetMeta,
  isAiBusy = false,
  canUndo = false,
  onClose,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onUpdateProfile,
  onUpdateAssetMeta,
  onUploadLibraryImages,
  onApplyDefaultsToPoster,
  onCreatePoster,
  onUndo,
}) {
  const [activeSection, setActiveSection] = useState("studio");
  const [newRuleText, setNewRuleText] = useState("");
  const [logoError, setLogoError] = useState(null);
  const [isSavingLogo, setIsSavingLogo] = useState(false);

  // Create Poster selections
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [selectedImageIds, setSelectedImageIds] = useState([]);
  const [includeLogo, setIncludeLogo] = useState(true);
  const [useAi, setUseAi] = useState(true);
  const [posterBrief, setPosterBrief] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createResult, setCreateResult] = useState(null);

  const logoInputRef = useRef(null);
  const imageInputRef = useRef(null);

  // Keep selected template synced with active profile (falling back to first live template)
  useEffect(() => {
    if (!activeProfile) return;
    const preferred = activeProfile.preferredTemplateId;
    const exists = templates.some((t) => t.id === preferred);
    setSelectedTemplateId(exists ? preferred : templates[0]?.id || "");
  }, [activeProfile?.id, activeProfile?.preferredTemplateId, templates]);

  // Clear stale result banner when modal reopens
  useEffect(() => {
    if (isOpen) {
      setLogoError(null);
      setCreateResult(null);
    }
  }, [isOpen]);

  // Drop selected image IDs that were removed from the library
  const validSelectedImageIds = useMemo(() => {
    const validSet = new Set(uploadedImages.map((img) => img.id));
    return selectedImageIds.filter((id) => validSet.has(id));
  }, [selectedImageIds, uploadedImages]);

  if (!isOpen || !activeProfile) return null;

  const fullBrandPrompt = buildBrandPromptText(activeProfile);
  const tokenCount = estimateTokens(fullBrandPrompt);
  const hasLogo = Boolean(activeProfile.logo?.dataUrl);
  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) || templates[0] || null;
  const busy = isCreating || isAiBusy;

  const handleSelectTemplate = (templateId) => {
    setSelectedTemplateId(templateId);
    onUpdateProfile(activeProfile.id, { preferredTemplateId: templateId });
  };

  const handleToggleImage = (imageId) => {
    setSelectedImageIds((prev) =>
      prev.includes(imageId) ? prev.filter((id) => id !== imageId) : [...prev, imageId]
    );
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const type = String(file.type || "").toLowerCase();
    const name = String(file.name || "").toLowerCase();
    const isImage =
      ["image/png", "image/jpeg", "image/webp"].includes(type) ||
      /\.(png|jpe?g|webp)$/.test(name);

    if (!isImage) {
      setLogoError("Please upload a PNG, JPG, or WebP logo file.");
      return;
    }

    setLogoError(null);
    setIsSavingLogo(true);
    try {
      const logo = await compressLogoFileToDataUrl(file, 512);
      onUpdateProfile(activeProfile.id, { logo });
      setIncludeLogo(true);
    } catch {
      setLogoError("Could not read that logo image. Please try another PNG or JPG.");
    } finally {
      setIsSavingLogo(false);
    }
  };

  const handleRemoveLogo = () => {
    onUpdateProfile(activeProfile.id, { logo: null });
    setLogoError(null);
  };

  const handleImagesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length || !onUploadLibraryImages) return;

    const added = await onUploadLibraryImages(files);
    if (Array.isArray(added) && added.length > 0) {
      setSelectedImageIds((prev) => {
        const next = [...prev];
        for (const entry of added) {
          if (entry?.id && !next.includes(entry.id)) {
            next.push(entry.id);
          }
        }
        return next;
      });
    }
  };

  const handleCreatePosterClick = async () => {
    if (busy || !selectedTemplate || !onCreatePoster) return;
    setActiveSection("studio");
    setIsCreating(true);
    setCreateResult(null);
    try {
      const result = await onCreatePoster({
        templateId: selectedTemplate.id,
        selectedImageIds: validSelectedImageIds,
        includeLogo: hasLogo && includeLogo,
        useAi,
        posterPrompt: posterBrief.trim(),
      });
      setCreateResult(result);
    } catch (err) {
      setCreateResult({
        ok: false,
        message: err?.message || "Something went wrong while creating the poster.",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleAddRule = () => {
    const trimmed = newRuleText.trim();
    if (!trimmed) return;
    const rule = {
      id: `rule-${Date.now()}`,
      text: trimmed,
      enabled: true,
    };
    onUpdateProfile(activeProfile.id, {
      extraInstructions: [...(activeProfile.extraInstructions || []), rule],
    });
    setNewRuleText("");
  };

  const handleToggleRule = (ruleId) => {
    onUpdateProfile(activeProfile.id, {
      extraInstructions: (activeProfile.extraInstructions || []).map((r) =>
        r.id === ruleId ? { ...r, enabled: !r.enabled } : r
      ),
    });
  };

  const handleEditRule = (ruleId, text) => {
    onUpdateProfile(activeProfile.id, {
      extraInstructions: (activeProfile.extraInstructions || []).map((r) =>
        r.id === ruleId ? { ...r, text } : r
      ),
    });
  };

  const handleRemoveRule = (ruleId) => {
    onUpdateProfile(activeProfile.id, {
      extraInstructions: (activeProfile.extraInstructions || []).filter(
        (r) => r.id !== ruleId
      ),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {hasLogo && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1">
                <img
                  src={activeProfile.logo.dataUrl}
                  alt={`${activeProfile.businessName} logo`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Brand Kit &amp; Poster Creator
                </h2>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-blue-200/80">
                  ~{tokenCount} cached tokens
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                Save your logo, pick a template and images, and create a poster right here.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brand Kit"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>

        {/* Business Profile Switcher Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Business:
          </span>
          <select
            value={activeProfile.id}
            onChange={(e) => {
              onSelectProfile(e.target.value);
              setCreateResult(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.businessName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onCreateProfile}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            + New Business
          </button>
          {profiles.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteProfile(activeProfile.id)}
              className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 cursor-pointer"
            >
              Delete
            </button>
          )}
        </div>

        {/* Inner Section Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-5 pt-2">
          {[
            { id: "studio", label: "Create Poster" },
            { id: "prompt", label: "AI Prompt & Rules" },
            { id: "identity", label: "Theme & Defaults" },
            { id: "assets", label: `Asset References (${uploadedAssets.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`shrink-0 border-b-2 px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeSection === tab.id
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {activeSection === "studio" && (
            <>
              {/* 1. Store Logo */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white p-1.5">
                      {hasLogo ? (
                        <img
                          src={activeProfile.logo.dataUrl}
                          alt={activeProfile.logo.name || "Store logo"}
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <svg
                          className="h-6 w-6 text-slate-300"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        >
                          <rect x="3" y="3" width="18" height="18" rx="3" />
                          <circle cx="9" cy="9" r="2" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21 15l-5-5L5 21" />
                        </svg>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">Store Logo</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {hasLogo
                          ? `${activeProfile.logo.name} · saved in Brand Kit as @store-logo`
                          : "Upload your transparent PNG logo so every poster includes it."}
                      </p>
                      {hasLogo && (
                        <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={includeLogo}
                            onChange={(e) => setIncludeLogo(e.target.checked)}
                            className="h-3.5 w-3.5 accent-blue-600 cursor-pointer"
                          />
                          Include store logo on poster
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={isSavingLogo}
                      onClick={() => logoInputRef.current?.click()}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingLogo ? "Saving..." : hasLogo ? "Replace Logo" : "+ Upload Logo"}
                    </button>
                    {hasLogo && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {logoError && (
                  <p className="mt-2 text-[11px] font-medium text-red-600">{logoError}</p>
                )}
              </div>

              {/* 2. Select Template */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-800">
                    1. Select Template
                  </label>
                  {selectedTemplate && (
                    <span className="text-[11px] text-slate-500">
                      {selectedTemplate.name} · {selectedTemplate.width}×{selectedTemplate.height}
                    </span>
                  )}
                </div>

                {templates.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                    No templates found in <code className="font-mono">public/templates/</code>.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                    {templates.map((tpl) => {
                      const isSelected = tpl.id === selectedTemplate?.id;
                      const slotCount = tpl.slots?.length || 0;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleSelectTemplate(tpl.id)}
                          className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                            isSelected
                              ? "border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
                          }`}
                        >
                          <div className="relative flex aspect-[3/4] w-full items-center justify-center bg-slate-100 p-2">
                            <img
                              src={tpl.src}
                              alt={tpl.name}
                              draggable={false}
                              className="max-h-full max-w-full rounded-sm object-contain shadow-xs"
                            />
                            {isSelected && (
                              <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow-xs">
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
                          <div className="px-2 py-1.5">
                            <p className="truncate text-[11px] font-semibold text-slate-900">
                              {tpl.name}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {slotCount > 0
                                ? `${slotCount} photo slot${slotCount > 1 ? "s" : ""}`
                                : "Full background"}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Select Images to Use */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-800">
                      2. Select Images to Use
                    </label>
                    <p className="text-[11px] text-slate-500">
                      {validSelectedImageIds.length > 0
                        ? `${validSelectedImageIds.length} selected (first image fills the main photo cutout)`
                        : "Pick product photos from your library or upload new ones."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {validSelectedImageIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedImageIds([])}
                        className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="rounded-lg border border-dashed border-blue-400 bg-blue-50/60 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-50 cursor-pointer"
                    >
                      + Upload Images
                    </button>
                  </div>
                </div>

                {uploadedImages.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-700">
                      No uploaded images yet
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Click to upload jersey/product photos (PNG or JPG) to use in this poster
                    </p>
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                    {uploadedImages.map((img) => {
                      const orderIdx = validSelectedImageIds.indexOf(img.id);
                      const isSelected = orderIdx !== -1;
                      return (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => handleToggleImage(img.id)}
                          className={`group relative overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                            isSelected
                              ? "border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/20"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="relative flex aspect-square items-center justify-center bg-slate-100 p-1.5">
                            <img
                              src={img.objectUrl}
                              alt={img.name}
                              draggable={false}
                              className="max-h-full max-w-full rounded-sm object-contain"
                            />
                            {isSelected && (
                              <span className="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white shadow-xs">
                                {orderIdx + 1}
                              </span>
                            )}
                          </div>
                          <p className="truncate px-1.5 py-1 text-[10px] font-medium text-slate-700">
                            {img.name}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4. Optional Brief + AI Toggle */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="brand-poster-brief"
                    className="text-xs font-semibold text-slate-800"
                  >
                    3. What is this poster for?{" "}
                    <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useAi}
                      onChange={(e) => setUseAi(e.target.checked)}
                      className="h-3.5 w-3.5 accent-blue-600 cursor-pointer"
                    />
                    AI copy polish only (~130 tok · layout built locally)
                  </label>
                </div>
                <textarea
                  id="brand-poster-brief"
                  rows={2}
                  value={posterBrief}
                  onChange={(e) => setPosterBrief(e.target.value)}
                  placeholder='e.g. "New arrival home jersey, ₹1,299, sizes S–XXL, bold headline and contact footer"'
                  className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <p className="mt-1 text-[10px] text-slate-400">
                  All templates, logo, images, shapes, badges, fonts &amp; positioning run locally in your browser (0 image bytes sent).
                </p>
              </div>

              {/* Live creation status inside Brand Kit */}
              {busy && (
                <div className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-800">
                  <svg className="h-4 w-4 shrink-0 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                    <path
                      className="opacity-90"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                    />
                  </svg>
                  <span>
                    Building your poster with {activeProfile.businessName}&apos;s logo, template, and images...
                  </span>
                </div>
              )}

              {!busy && createResult && (
                <div
                  className={`flex flex-col gap-2.5 rounded-xl border px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between ${
                    createResult.ok
                      ? createResult.warning
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-red-200 bg-red-50 text-red-800"
                  }`}
                >
                  <p className="leading-relaxed font-medium">{createResult.message}</p>
                  <div className="flex shrink-0 items-center gap-2">
                    {canUndo && (
                      <button
                        type="button"
                        onClick={() => {
                          onUndo?.();
                          setCreateResult(null);
                        }}
                        className="rounded-lg border border-current/25 bg-white/80 px-2.5 py-1 text-[11px] font-semibold transition hover:bg-white cursor-pointer"
                      >
                        Undo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
                    >
                      View Poster
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {activeSection === "prompt" && (
            <>
              {/* Base Brand AI Prompt */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Displayed Brand AI Prompt
                </label>
                <p className="text-[11px] text-slate-500">
                  The AI reads this instruction before every edit so you never have to repeat your style or rules.
                </p>
                <textarea
                  rows={4}
                  value={activeProfile.basePrompt || ""}
                  onChange={(e) =>
                    onUpdateProfile(activeProfile.id, { basePrompt: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Extra Instructions List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-800">
                    Extra Brand Instructions
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Toggle or add rules anytime
                  </span>
                </div>

                <div className="space-y-2">
                  {(activeProfile.extraInstructions || []).map((rule) => (
                    <div
                      key={rule.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                        rule.enabled
                          ? "border-slate-200 bg-white"
                          : "border-slate-100 bg-slate-50 opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={() => handleToggleRule(rule.id)}
                        className="h-3.5 w-3.5 cursor-pointer accent-blue-600"
                      />
                      <input
                        type="text"
                        value={rule.text}
                        onChange={(e) => handleEditRule(rule.id, e.target.value)}
                        className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveRule(rule.id)}
                        aria-label="Remove instruction"
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newRuleText}
                    onChange={(e) => setNewRuleText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddRule();
                      }
                    }}
                    placeholder="Add extra instruction (e.g. Always mention free delivery)..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <button
                    type="button"
                    onClick={handleAddRule}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>

              {/* Exact Assembled Preview */}
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-600 uppercase">
                    Full Cached Brand Prompt Preview
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    ~{tokenCount} tokens
                  </span>
                </div>
                <pre className="max-h-36 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-700">
                  {fullBrandPrompt}
                </pre>
              </div>
            </>
          )}

          {activeSection === "identity" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Business Name
                  </label>
                  <input
                    type="text"
                    value={activeProfile.businessName || ""}
                    onChange={(e) =>
                      onUpdateProfile(activeProfile.id, { businessName: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Preferred Template
                  </label>
                  <select
                    value={selectedTemplate?.id || ""}
                    onChange={(e) => handleSelectTemplate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.category})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { key: "priceBg", label: "Price Badge" },
                  { key: "shopName", label: "Shop Name" },
                  { key: "detailLabel", label: "Accent Label" },
                  { key: "detailValue", label: "Detail Text" },
                ].map((c) => (
                  <label
                    key={c.key}
                    className="flex flex-col gap-1.5 rounded-lg border border-slate-200 p-2 text-[11px] font-medium text-slate-600"
                  >
                    <span>{c.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={activeProfile.theme?.[c.key] || "#0f172a"}
                        onChange={(e) =>
                          onUpdateProfile(activeProfile.id, {
                            theme: { ...(activeProfile.theme || {}), [c.key]: e.target.value },
                          })
                        }
                        className="h-6 w-8 cursor-pointer rounded border border-slate-200 bg-white p-0"
                      />
                      <span className="font-mono text-[10px] text-slate-500">
                        {activeProfile.theme?.[c.key] || "#0f172a"}
                      </span>
                    </div>
                  </label>
                ))}
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-3">
                <h3 className="text-xs font-semibold text-slate-700">
                  Default Poster Details
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    { key: "shopName", label: "Default Shop Name" },
                    { key: "shopTagline", label: "Default Tagline" },
                    { key: "location", label: "Default Location" },
                    { key: "contact", label: "Default Contact" },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        {f.label}
                      </label>
                      <input
                        type="text"
                        value={activeProfile.defaultDetails?.[f.key] || ""}
                        onChange={(e) =>
                          onUpdateProfile(activeProfile.id, {
                            defaultDetails: {
                              ...(activeProfile.defaultDetails || {}),
                              [f.key]: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === "assets" && (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-slate-600">
                Give your store logo, uploaded photos, and objects clean{" "}
                <strong>@handles</strong> and tags so the AI can reference them without sending full image bytes every time.
              </p>

              {uploadedAssets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                  No store logo, uploaded photos, or custom objects yet.
                  <br />
                  Upload a logo or image in the <strong>Create Poster</strong> tab to tag it here.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {uploadedAssets.map((asset) => {
                    const meta = assetMeta[asset.key] || {};
                    const currentHandle = meta.handle ?? asset.handle;
                    const currentTags = Array.isArray(meta.tags)
                      ? meta.tags.join(", ")
                      : (asset.tags || []).join(", ");
                    return (
                      <div
                        key={asset.key}
                        className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
                          <img
                            src={asset.src}
                            alt={asset.name}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 uppercase">
                              @Handle
                            </label>
                            <input
                              type="text"
                              value={currentHandle}
                              onChange={(e) =>
                                onUpdateAssetMeta(asset.key, {
                                  handle: slugifyHandle(e.target.value),
                                })
                              }
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-800"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 uppercase">
                              Tags (comma separated)
                            </label>
                            <input
                              type="text"
                              value={currentTags}
                              onChange={(e) =>
                                onUpdateAssetMeta(asset.key, {
                                  tags: e.target.value
                                    .split(",")
                                    .map((t) => t.trim())
                                    .filter(Boolean),
                                })
                              }
                              placeholder="logo, jersey, red"
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            disabled={busy}
            onClick={onApplyDefaultsToPoster}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            Apply Defaults Only
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
            >
              Done
            </button>
            <button
              type="button"
              disabled={busy || !selectedTemplate}
              onClick={handleCreatePosterClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {busy ? (
                <>
                  <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                    <path
                      className="opacity-90"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                    />
                  </svg>
                  Creating...
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6l-5 3.6 1.9-5.8L4 8.8h6.1L12 3z" />
                  </svg>
                  Create Poster
                </>
              )}
            </button>
          </div>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={logoInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleLogoFileChange}
        />
        <input
          ref={imageInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          className="hidden"
          onChange={handleImagesUpload}
        />
      </div>
    </div>
  );
}
