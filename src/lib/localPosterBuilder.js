import { IMAGE_PRESETS } from "./objectsLibrary";
import { getContainZoom } from "./imageTransform";
import { estimateTokens } from "./brandProfile";

const ALLOWED_BADGE_IDS = new Map([
  ["sale", "badge-sale-burst"],
  ["50off", "badge-50-off"],
  ["new", "badge-new-arrival"],
  ["best", "badge-best-seller"],
  ["limited", "badge-limited-stock"],
  ["verified", "shape-verified"],
  ["ball", "sports-ball"],
  ["trophy", "sports-trophy"],
  ["bolt", "sports-bolt"],
]);

const ALLOWED_FONTS = [
  "Bebas Neue",
  "Oswald",
  "Montserrat",
  "Playfair Display",
  "Poppins",
  "Inter",
];

function hexToRgb(hex) {
  if (typeof hex !== "string") return null;
  const clean = hex.trim().replace("#", "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  return null;
}

function getLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.5;
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

function getReadableTextColor(bgHex) {
  return getLuminance(bgHex) < 0.48 ? "#ffffff" : "#0f172a";
}

function inferStylePreset(template, brandProfile) {
  const cat = String(template?.category || "").toLowerCase();
  const brandText = `${brandProfile?.businessName || ""} ${brandProfile?.basePrompt || ""}`.toLowerCase();
  if (cat.includes("sport") || /jersey|sport|kit|team|football|cricket/.test(brandText)) {
    return "bold";
  }
  if (cat.includes("retail") || cat.includes("promo") || /sale|offer|deal/.test(brandText)) {
    return "promo";
  }
  return "minimal";
}

function getStyleFonts(preset) {
  if (preset === "bold") return { display: "Bebas Neue", body: "Poppins", weight: "700" };
  if (preset === "promo") return { display: "Montserrat", body: "Poppins", weight: "800" };
  return { display: "Playfair Display", body: "Inter", weight: "700" };
}

function detectBadgeKey(text = "") {
  const t = text.toLowerCase();
  if (/50\s*%|half\s*price/.test(t)) return "50off";
  if (/sale|offer|discount|off\b|deal|clearance/.test(t)) return "sale";
  if (/new\b|arrival|launch|drop|fresh/.test(t)) return "new";
  if (/limited|last\s*few|hurry|only\s+\d/.test(t)) return "limited";
  if (/best\s*seller|top\s*pick|popular|trending/.test(t)) return "best";
  if (/original|authentic|verified|genuine/.test(t)) return "verified";
  return "none";
}

function extractPriceFromBrief(text = "") {
  const m = text.match(/(?:₹|rs\.?|inr|\$|€|£|aed)\s?[\d,]+(?:\.\d{1,2})?/i);
  if (!m) return null;
  return m[0]
    .replace(/^rs\.?\s*/i, "₹")
    .replace(/^inr\s*/i, "₹")
    .replace(/\s+/g, "")
    .replace(/[,.\s]+$/, "")
    .trim();
}

/**
 * Extracts crisp poster copy strictly locally (0 AI tokens) from the user's brief + Brand Kit defaults.
 */
export function extractLocalCopyFromBrief(brief = "", details = {}, brandProfile = null, template = null) {
  const trimmed = String(brief || "").trim();
  const preset = inferStylePreset(template, brandProfile);
  const fonts = getStyleFonts(preset);
  const price = extractPriceFromBrief(trimmed) || details.price || "";

  // Try extracting a short punchy headline from the brief
  let headline = "";
  let subhead = details.shopTagline || "";
  if (trimmed) {
    const cleaned = trimmed
      .replace(/(?:₹|rs\.?|inr|\$|€|£|aed)\s?[\d,]+(?:\.\d{1,2})?/gi, ", ")
      .replace(/,\s*,+/g, ", ")
      .replace(/\s{2,}/g, " ")
      .replace(/^[,.\-–—\s]+|[,.\-–—\s]+$/g, "");
    const parts = cleaned
      .split(/[,|;\n]+|\s+[–—-]\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    headline = (parts[0] || details.shopName || brandProfile?.businessName || "FEATURED")
      .split(/\s+/)
      .slice(0, 4)
      .join(" ")
      .toUpperCase();
    if (parts[1]) {
      subhead = parts.slice(1).join(" · ").slice(0, 56);
    }
  } else {
    headline = (details.shopName || brandProfile?.businessName || "NEW ARRIVAL")
      .toUpperCase()
      .slice(0, 26);
  }

  return {
    headline: headline || "NEW ARRIVAL",
    subhead: subhead || "",
    price,
    font: fonts.display,
    bodyFont: fonts.body,
    badge: detectBadgeKey(trimmed),
    preset,
  };
}

/**
 * Computes smart photo framing locally (0 AI tokens).
 * Uses full-bleed fill when aspect ratios match closely (<=1.35x),
 * otherwise fits the whole subject cleanly so nothing gets cropped.
 */
export function computeSmartPhotoFit(slot, naturalWidth, naturalHeight) {
  if (!slot || !naturalWidth || !naturalHeight) {
    return { zoom: 1, offsetX: 0, offsetY: 0, mode: "fill" };
  }
  const slotAr = slot.width / Math.max(1, slot.height);
  const imgAr = naturalWidth / Math.max(1, naturalHeight);
  const ratioDiff = Math.max(slotAr / imgAr, imgAr / slotAr);
  if (ratioDiff > 1.35) {
    return {
      zoom: getContainZoom(slot, naturalWidth, naturalHeight),
      offsetX: 0,
      offsetY: 0,
      mode: "fit",
    };
  }
  return { zoom: 1, offsetX: 0, offsetY: 0, mode: "fill" };
}

/**
 * Ultra-low-token text-only copywriter prompt (~90–150 tokens total, ZERO images/coordinates).
 */
export function buildMinimalCopyPayload({ brandProfile, template, brief = "", details = {} }) {
  const activeRules = (brandProfile?.extraInstructions || [])
    .filter((r) => r.enabled && (r.text || "").trim())
    .slice(0, 4)
    .map((r) => r.text.trim().slice(0, 60));

  const systemPrompt =
    `Poster copywriter. Output JSON only: ` +
    `{"headline":"2-4 WORDS CAPS","subhead":"3-7 words","price":"keep/format price","font":"${ALLOWED_FONTS.join("|")}","badge":"none|new|sale|50off|best|limited|verified"}`;

  const lines = [
    `Brand: ${brandProfile?.businessName || details.shopName || "Store"} (${template?.category || "General"})`,
    activeRules.length ? `Rules: ${activeRules.join("; ")}` : null,
    details.price ? `Price: ${details.price}` : null,
    details.shopTagline ? `Tagline: ${details.shopTagline.slice(0, 50)}` : null,
    `Brief: ${(brief || "promotional featured product poster").trim().slice(0, 260)}`,
  ].filter(Boolean);

  const userMessage = lines.join("\n");
  return {
    systemPrompt,
    userMessage,
    estimatedInputTokens: estimateTokens(systemPrompt) + estimateTokens(userMessage),
  };
}

/**
 * Safely merges compact AI copy JSON over local defaults.
 */
export function mergeAiCopy(localCopy, aiJson) {
  if (!aiJson || typeof aiJson !== "object") return localCopy;
  const next = { ...localCopy };

  if (typeof aiJson.headline === "string" && aiJson.headline.trim()) {
    next.headline = aiJson.headline.trim().slice(0, 40).toUpperCase();
  }
  if (typeof aiJson.subhead === "string" && aiJson.subhead.trim()) {
    next.subhead = aiJson.subhead.trim().slice(0, 64);
  }
  if (typeof aiJson.price === "string" && aiJson.price.trim()) {
    next.price = aiJson.price.trim().slice(0, 20);
  }
  if (typeof aiJson.font === "string" && ALLOWED_FONTS.includes(aiJson.font.trim())) {
    next.font = aiJson.font.trim();
  }
  if (typeof aiJson.badge === "string") {
    const b = aiJson.badge.trim().toLowerCase();
    if (b === "none" || ALLOWED_BADGE_IDS.has(b)) {
      next.badge = b;
    }
  }
  return next;
}

/**
 * Assembles a complete, high-contrast, properly proportioned poster ENTIRELY locally (0 AI tokens)
 * using the website's own templates, logo, selected images, built-in badges/shapes, and Google Fonts.
 */
export function composeLocalPosterLayout({
  template,
  brandProfile,
  details,
  selectedImages = [],
  existingPhotosBySlot = {},
  includeLogo = true,
  copy,
}) {
  const W = template?.width || 1728;
  const H = template?.height || 2304;
  const slots = template?.slots || [];
  const hasSlot = slots.length > 0;
  const primarySlot = hasSlot ? slots[0] : null;
  const hasBuiltInFields = Boolean(template?.fields);

  const theme = {
    ...(template?.theme || {}),
    ...(brandProfile?.theme || {}),
  };

  // Determine whether the canvas surface is dark or light using the template's native text ink
  const isDarkCanvas = getLuminance(template?.theme?.shopName || "#0f172a") > 0.55;
  const accentBg = theme.priceBg || "#ea580c";
  const accentText = getReadableTextColor(accentBg);
  const headlineInk = isDarkCanvas ? "#ffffff" : "#0f172a";
  const subheadInk = isDarkCanvas ? "#e2e8f0" : "#475569";
  const footerBg = isDarkCanvas ? "#0f172a" : "#ffffff";
  const footerInk = isDarkCanvas ? "#f8fafc" : "#0f172a";
  const footerSubInk = isDarkCanvas ? "#cbd5e1" : "#475569";

  const marginX = Math.round(W * 0.05);
  const now = Date.now();
  const objects = [];
  const texts = [];
  let z = 1;

  // 1. Place selected images into cutout slot(s) with smart aspect-ratio framing
  const photosBySlot = { ...existingPhotosBySlot };
  const overflowImgs = [];
  let imgIdx = 0;

  for (const slot of slots) {
    if (imgIdx < selectedImages.length) {
      const img = selectedImages[imgIdx++];
      const fit = computeSmartPhotoFit(slot, img.naturalWidth, img.naturalHeight);
      photosBySlot[slot.id] = {
        file: img.file || null,
        name: img.name,
        objectUrl: img.objectUrl,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        zoom: fit.zoom,
        offsetX: fit.offsetX,
        offsetY: fit.offsetY,
        rotation: 0,
        flipX: false,
        bgColor: isDarkCanvas ? "#111827" : "#f8fafc",
      };
    }
  }
  while (imgIdx < selectedImages.length) {
    overflowImgs.push(selectedImages[imgIdx++]);
  }

  // Place extra images (or all images on 0-slot full-background templates) neatly in the hero band
  if (overflowImgs.length > 0) {
    const heroCenterY = hasSlot ? Math.round(H * 0.52) : Math.round(H * 0.49);
    const maxBandH = Math.round(H * 0.46);
    overflowImgs.forEach((img, idx) => {
      const ar = (img.naturalWidth || 1000) / Math.max(1, img.naturalHeight || 1000);
      let w = Math.round(W * (overflowImgs.length === 1 ? 0.54 : 0.34));
      let h = Math.round(w / ar);
      if (h > maxBandH) {
        h = maxBandH;
        w = Math.round(h * ar);
      }
      const spreadX =
        overflowImgs.length > 1
          ? (idx - (overflowImgs.length - 1) / 2) * Math.round(W * 0.25)
          : 0;
      objects.push({
        id: `obj-brand-img-${now}-${idx}`,
        kind: "image",
        name: img.name.replace(/\.[^.]+$/, "").trim() || "Product Image",
        src: img.objectUrl,
        isCustom: true,
        x: Math.round(W / 2) + spreadX,
        y: heroCenterY,
        width: w,
        height: h,
        aspectRatio: ar,
        lockAspect: true,
        rotation: 0,
        opacity: 1,
        zIndex: z++,
      });
    });
  }

  // 2. Store Logo (top-left inside safe margin, proportional & unclipped)
  const logo = includeLogo ? brandProfile?.logo : null;
  let logoRightEdge = marginX;
  if (logo?.dataUrl) {
    const ar = (logo.width || 400) / Math.max(1, logo.height || 400);
    let logoW = Math.max(110, Math.min(Math.round(W * 0.14), 280));
    let logoH = Math.round(logoW / ar);
    const maxLogoH = primarySlot
      ? Math.max(100, Math.min(Math.round(primarySlot.y * 0.68), Math.round(H * 0.11)))
      : Math.round(H * 0.1);
    if (logoH > maxLogoH) {
      logoH = maxLogoH;
      logoW = Math.round(logoH * ar);
    }
    const logoCenterY = primarySlot && primarySlot.y > 180
      ? Math.round(primarySlot.y * 0.5)
      : Math.round(marginX * 0.9 + logoH / 2);

    objects.push({
      id: `obj-brand-logo-${now}`,
      kind: "image",
      name: logo.name || "Store Logo",
      src: logo.dataUrl,
      isCustom: true,
      x: marginX + Math.round(logoW / 2),
      y: logoCenterY,
      width: logoW,
      height: logoH,
      aspectRatio: ar,
      lockAspect: true,
      rotation: 0,
      opacity: 1,
      zIndex: z++,
    });
    logoRightEdge = marginX + logoW + Math.round(W * 0.03);
  }

  // 3. Optional local SVG promo badge (top-right corner, opposite logo)
  const badgeId = ALLOWED_BADGE_IDS.get(copy?.badge || "none");
  const badgePreset = badgeId ? IMAGE_PRESETS.find((p) => p.id === badgeId) : null;
  if (badgePreset) {
    const badgeW = Math.max(150, Math.min(Math.round(W * 0.145), 270));
    const badgeH = Math.round(badgeW * (badgePreset.height / badgePreset.width));
    const badgeY =
      primarySlot && primarySlot.y > 180
        ? Math.round(primarySlot.y * 0.5)
        : Math.round(marginX * 0.9 + badgeH / 2);
    objects.push({
      id: `obj-brand-badge-${now}`,
      kind: "image",
      name: badgePreset.name,
      src: badgePreset.src,
      isCustom: false,
      x: W - marginX - Math.round(badgeW / 2),
      y: badgeY,
      width: badgeW,
      height: badgeH,
      aspectRatio: badgePreset.width / badgePreset.height,
      lockAspect: true,
      rotation: 6,
      opacity: 1,
      zIndex: z++,
    });
  }

  // Only draw text layers & price/footer cards when the template doesn't already have baked-in fields
  if (!hasBuiltInFields) {
    const topBandBottom = primarySlot ? primarySlot.y : Math.round(H * 0.22);
    const hasRoomAbove = topBandBottom >= Math.round(H * 0.11);
    const headline = (copy?.headline || details.shopName || "NEW ARRIVAL").trim();
    const subhead = (copy?.subhead || details.shopTagline || "").trim();
    const displayFont = copy?.font || "Bebas Neue";
    const bodyFont = copy?.bodyFont || "Poppins";

    // Auto-scale headline to stay cleanly between logo and badge
    const sidePad = Math.max(logoRightEdge, badgePreset ? Math.round(W * 0.21) : marginX);
    const availableW = Math.max(W * 0.45, W - sidePad * 2);
    const baseRatio = displayFont === "Bebas Neue" ? 0.42 : 0.62;
    const targetHeadlineSz = Math.min(
      Math.round(H * 0.068),
      Math.max(Math.round(W * 0.048), Math.round(availableW / Math.max(5, headline.length * baseRatio)))
    );

    const headlineY = hasRoomAbove
      ? subhead
        ? Math.round(topBandBottom * 0.43)
        : Math.round(topBandBottom * 0.52)
      : Math.round(marginX * 1.1 + targetHeadlineSz / 2);

    // 4. Headline & Subhead
    texts.push({
      id: `txt-brand-headline-${now}`,
      text: headline,
      x: Math.round(W / 2),
      y: headlineY,
      fontSize: targetHeadlineSz,
      fontFamily: displayFont,
      fontWeight: displayFont === "Bebas Neue" ? "400" : "800",
      color: headlineInk,
      bgColor: !hasRoomAbove ? footerBg : "",
      align: "center",
      rotation: 0,
      opacity: 1,
      zIndex: z++,
    });

    if (subhead) {
      const subSz = Math.max(26, Math.min(Math.round(W * 0.025), 48));
      const subY = headlineY + Math.round(targetHeadlineSz * 0.68) + Math.round(subSz * 0.65);
      if (!primarySlot || subY + subSz * 0.6 < primarySlot.y - 12) {
        texts.push({
          id: `txt-brand-subhead-${now}`,
          text: subhead,
          x: Math.round(W / 2),
          y: subY,
          fontSize: subSz,
          fontFamily: bodyFont,
          fontWeight: "600",
          color: subheadInk,
          bgColor: "",
          align: "center",
          rotation: 0,
          opacity: 0.94,
          zIndex: z++,
        });
      }
    }

    // 5. Crisp Price Pill Badge (anchored near bottom-right of slot / hero area)
    const priceText = (copy?.price || details.price || "").trim();
    const bottomBandTop = primarySlot ? primarySlot.y + primarySlot.height : Math.round(H * 0.8);
    if (priceText) {
      const pillW = Math.max(Math.round(W * 0.24), Math.min(Math.round(W * 0.34), Math.round(priceText.length * W * 0.035 + 140)));
      const pillH = Math.round(H * 0.064);
      const pillX = W - marginX - Math.round(pillW / 2);
      const pillY = Math.min(
        bottomBandTop - Math.round(pillH * 0.82),
        Math.round(H * 0.78)
      );

      objects.push({
        id: `obj-brand-price-bg-${now}`,
        kind: "shape",
        shapeType: "rounded-rect",
        name: "Price Badge",
        isCustom: false,
        x: pillX,
        y: pillY,
        width: pillW,
        height: pillH,
        aspectRatio: pillW / pillH,
        lockAspect: false,
        fillColor: accentBg,
        noFill: false,
        strokeColor: "#ffffff",
        strokeWidth: Math.max(4, Math.round(W * 0.0035)),
        cornerRadius: Math.round(pillH * 0.45),
        rotation: 0,
        opacity: 0.98,
        zIndex: z++,
      });

      const priceSz = Math.min(
        Math.round(pillH * 0.56),
        Math.max(38, Math.round((pillW * 0.8) / Math.max(3, priceText.length * 0.56)))
      );
      texts.push({
        id: `txt-brand-price-${now}`,
        text: priceText,
        x: pillX,
        y: pillY + 2,
        fontSize: priceSz,
        fontFamily: "Montserrat",
        fontWeight: "900",
        color: accentText,
        bgColor: "",
        align: "center",
        rotation: 0,
        opacity: 1,
        zIndex: z++,
      });
    }

    // 6. Clean Bottom Footer Card (shop name + location + contact)
    const footerLines = [
      details.shopName ? details.shopName.toUpperCase() : "",
      [details.location, details.contact].filter(Boolean).join("  ·  "),
    ].filter(Boolean);

    if (footerLines.length > 0) {
      const availFooterH = H - bottomBandTop;
      const cardH = Math.max(
        Math.round(H * 0.092),
        Math.min(Math.round(availFooterH * 0.72) || Math.round(H * 0.1), Math.round(H * 0.125))
      );
      const cardW = W - marginX * 2;
      const cardY =
        availFooterH >= cardH + 30
          ? Math.round(bottomBandTop + availFooterH / 2)
          : H - marginX - Math.round(cardH / 2);

      objects.push({
        id: `obj-brand-footer-bg-${now}`,
        kind: "shape",
        shapeType: "rounded-rect",
        name: "Footer Card",
        isCustom: false,
        x: Math.round(W / 2),
        y: cardY,
        width: cardW,
        height: cardH,
        aspectRatio: cardW / cardH,
        lockAspect: false,
        fillColor: footerBg,
        noFill: false,
        strokeColor: isDarkCanvas ? "rgba(255,255,255,0.16)" : "#e2e8f0",
        strokeWidth: 2,
        cornerRadius: Math.round(cardH * 0.18),
        rotation: 0,
        opacity: isDarkCanvas ? 0.86 : 0.92,
        zIndex: z++,
      });

      if (footerLines[0]) {
        const shopSz = Math.max(32, Math.min(Math.round(cardH * 0.25), 52));
        texts.push({
          id: `txt-brand-shop-${now}`,
          text: footerLines[0],
          x: Math.round(W / 2),
          y: footerLines[1] ? cardY - Math.round(cardH * 0.16) : cardY,
          fontSize: shopSz,
          fontFamily: bodyFont,
          fontWeight: "800",
          color: footerInk,
          bgColor: "",
          align: "center",
          rotation: 0,
          opacity: 1,
          zIndex: z++,
        });
      }

      if (footerLines[1]) {
        const infoSz = Math.max(24, Math.min(Math.round(cardH * 0.18), 34));
        texts.push({
          id: `txt-brand-contact-${now}`,
          text: footerLines[1],
          x: Math.round(W / 2),
          y: cardY + Math.round(cardH * 0.19),
          fontSize: infoSz,
          fontFamily: bodyFont,
          fontWeight: "500",
          color: footerSubInk,
          bgColor: "",
          align: "center",
          rotation: 0,
          opacity: 1,
          zIndex: z++,
        });
      }
    }
  }

  return {
    photosBySlot,
    objects,
    texts,
    hasBuiltInFields,
    stylePreset: copy?.preset || inferStylePreset(template, brandProfile),
  };
}
