export const BRAND_STORAGE_KEY = "apptant-brand-profiles-v1";
export const ACTIVE_BRAND_KEY = "apptant-active-brand-id-v1";

export function estimateTokens(text = "") {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

export function slugifyHandle(input = "") {
  return (
    input
      .toLowerCase()
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28) || "asset"
  );
}

export const DEFAULT_BRAND_PROFILES = [
  {
    id: "apptant-store",
    businessName: "APPTANT Store",
    preferredTemplateId: "studio-hanger",
    logo: null,
    theme: {
      priceBg: "#0f172a",
      priceBorder: "rgba(255, 255, 255, 0.92)",
      priceLabel: "#60a5fa",
      priceText: "#ffffff",
      priceShadow: "rgba(15, 23, 42, 0.28)",
      shopName: "#0f172a",
      shopTagline: "#64748b",
      detailLabel: "#2563eb",
      detailValue: "#0f172a",
    },
    defaultDetails: {
      shopName: "APPTANT STORE",
      shopTagline: "Quality Products · Available In Store",
      location: "MG Road, Kozhikode",
      contact: "+91 98765 43210 · @apptantstore",
    },
    basePrompt:
      "You are the poster designer for APPTANT Store. Keep layouts clean, balanced, modern, and easy to read for print A4 posters (2480×3508 px). Always maintain strong text contrast and preserve store branding.",
    extraInstructions: [
      { id: "rule-1", text: "Reuse uploaded logos and built-in badges before asking to generate new images.", enabled: true },
      { id: "rule-2", text: "Keep headlines short (2–5 words) and punchy.", enabled: true },
      { id: "rule-3", text: "Avoid cluttering the main product photo center.", enabled: true },
    ],
  },
  {
    id: "sports-shop-demo",
    businessName: "Sports Shop (Demo)",
    preferredTemplateId: "jersey-straight",
    logo: null,
    theme: {
      priceBg: "#ea580c",
      priceBorder: "rgba(255, 255, 255, 0.92)",
      priceLabel: "rgba(255, 255, 255, 0.88)",
      priceText: "#ffffff",
      priceShadow: "rgba(0, 0, 0, 0.35)",
      shopName: "#ffffff",
      shopTagline: "#cbd5e1",
      detailLabel: "#fb923c",
      detailValue: "#f8fafc",
    },
    defaultDetails: {
      shopName: "UNIQUE SPORTS",
      shopTagline: "Jerseys · Team Kits · Custom Printing",
      location: "MG Road, Kozhikode",
      contact: "+91 98765 43210 · @unique._sports",
    },
    basePrompt:
      "You are designing high-energy promotional A4 posters for a sports shop selling jerseys, team kits, and athletic gear. Favor bold, high-contrast typography, dark obsidian backgrounds, and blaze-orange accents.",
    extraInstructions: [
      { id: "sp-1", text: "Always use athletic, energetic, concise copy.", enabled: true },
      { id: "sp-2", text: "Mention available sizes (S–XXL) when promoting jerseys.", enabled: true },
      { id: "sp-3", text: "Never use pastel colors.", enabled: true },
      { id: "sp-4", text: "Place logos or badges near corners so the jersey stays clearly visible.", enabled: true },
    ],
  },
];

export function buildBrandPromptText(profile) {
  if (!profile) return "";
  const activeRules = (profile.extraInstructions || [])
    .filter((r) => r.enabled && (r.text || "").trim())
    .map((r) => `- ${r.text.trim()}`);

  const lines = [
    `BRAND: ${profile.businessName || "Business"}`,
    `PREFERRED_TEMPLATE: ${profile.preferredTemplateId || "jersey-straight"}`,
    `BRAND_LOGO: ${profile.logo?.dataUrl ? `available as @store-logo (${profile.logo.name || "logo"})` : "none"}`,
    `BRAND_COLORS: priceBg=${profile.theme?.priceBg || "#0f172a"}, shopName=${profile.theme?.shopName || "#0f172a"}, accent=${profile.theme?.detailLabel || "#2563eb"}`,
    `INSTRUCTIONS:\n${(profile.basePrompt || "").trim()}`,
  ];

  if (activeRules.length > 0) {
    lines.push(`EXTRA_RULES:\n${activeRules.join("\n")}`);
  }

  return lines.join("\n\n");
}

/**
 * Downscales an uploaded store logo to <= maxDim px so it stores safely in localStorage
 * while preserving PNG transparency.
 */
export async function compressLogoFileToDataUrl(file, maxDim = 512) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode logo image."));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const width = Math.max(1, Math.round(natW * scale));
    const height = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/png");
    return {
      dataUrl,
      name: file.name || "store-logo.png",
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function loadStoredBrandProfiles() {
  if (typeof window === "undefined") {
    return { profiles: DEFAULT_BRAND_PROFILES, activeId: DEFAULT_BRAND_PROFILES[0].id };
  }
  try {
    const raw = window.localStorage.getItem(BRAND_STORAGE_KEY);
    const savedActive = window.localStorage.getItem(ACTIVE_BRAND_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) {
      const activeId = parsed.some((p) => p.id === savedActive) ? savedActive : parsed[0].id;
      return { profiles: parsed, activeId };
    }
  } catch {
    // Fallback to defaults if storage is unavailable or corrupted
  }
  return { profiles: DEFAULT_BRAND_PROFILES, activeId: DEFAULT_BRAND_PROFILES[0].id };
}

export function saveStoredBrandProfiles(profiles, activeId) {
  if (typeof window === "undefined") return true;
  try {
    window.localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(profiles));
    window.localStorage.setItem(ACTIVE_BRAND_KEY, activeId);
    return true;
  } catch {
    return false;
  }
}
