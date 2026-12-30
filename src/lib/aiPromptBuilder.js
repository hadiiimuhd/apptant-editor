import { buildBrandPromptText, estimateTokens } from "./brandProfile";
import { extractMentions, formatManifestForPrompt } from "./assetManifest";

/**
 * Builds a compact, cache-friendly prompt giving the AI full access to:
 * - Active template dimensions (works on ANY custom PNG size!)
 * - Exact photo slot bounds + current photo framing (natural size, zoom, offset, rotation)
 * - Whether built-in Price/Shop/Location/Contact fields exist
 * - All uploaded library images, custom objects, editable vector shapes, and badges
 * - Currently placed objects & text layers (so AI can polish alignment, fonts, colors & balance)
 */
export function buildEditPosterPayload({
  brandProfile,
  templates,
  activeTemplate,
  details,
  photosBySlot = {},
  placedObjects = [],
  placedTexts = [],
  assetCatalog = [],
  userPrompt = "",
}) {
  const W = activeTemplate.width || 2480;
  const H = activeTemplate.height || 3508;
  const hasBuiltInFields = Boolean(activeTemplate.fields);

  const rules = `Edit poster (${W}x${H}px). Output JSON only (omit unchanged keys):
{"templateId":"","theme":{"priceBg":"#","priceLabel":"#","priceText":"#","shopName":"#","shopTagline":"#","detailLabel":"#","detailValue":"#"},"details":{"price":"","shopName":"","shopTagline":"","location":"","contact":""},"setSlotPhotos":[{"slotId":"","id":""}],"adjustPhotos":[{"slotId":"","fitMode":"fit|fill|center","zoom":1,"offsetX":0,"offsetY":0,"rotation":0,"flipX":false,"bgColor":"#"}],"updateSlots":[{"slotId":"","x":0,"y":0,"width":0,"height":0,"borderRadius":0}],"addObjects":[{"id":"","x":0,"y":0,"width":0,"height":0,"fillColor":"#","strokeColor":"#","strokeWidth":0,"cornerRadius":0,"rotation":0,"opacity":1}],"updateObjects":[{"id":"","x":0,"y":0,"width":0,"height":0,"fillColor":"#","strokeColor":"#","strokeWidth":0,"cornerRadius":0,"rotation":0,"opacity":1}],"removeObjectIds":[],"addTexts":[{"text":"","x":0,"y":0,"fontFamily":"Inter","fontSize":80,"fontWeight":"800","color":"#","bgColor":"","align":"center","rotation":0,"opacity":1}],"updateTexts":[{"id":"","text":"","x":0,"y":0,"fontFamily":"Inter","fontSize":80,"fontWeight":"800","color":"#","bgColor":"","align":"center","rotation":0,"opacity":1}],"removeTextIds":[]}
Rules: x in [0..${W}], y in [0..${H}]. Use only listed ids (no @). zoom [0.2..5]. ${hasBuiltInFields ? "Use details for price/shop/location/contact." : "No built-in text fields: use addTexts for visible text."} Keep hero subject clear. Good Google Fonts: Bebas Neue,Oswald,Montserrat,Playfair Display,Inter,Poppins.`;

  const wantsTemplateSwitch = /template|switch|change\s+layout|use\s+the/i.test(userPrompt);
  const templateList =
    templates.length > 1 && wantsTemplateSwitch
      ? `TEMPLATES: ${templates.map((t) => `${t.id}(${t.width}x${t.height},${t.category})`).join(", ")}`
      : `TEMPLATE: ${activeTemplate.id}(${W}x${H})`;

  const systemPrompt = [
    rules,
    buildBrandPromptText(brandProfile),
    templateList,
    formatManifestForPrompt(assetCatalog),
  ].join("\n\n");

  const mentions = extractMentions(userPrompt, assetCatalog);

  const slotsInfo =
    activeTemplate.slots && activeTemplate.slots.length > 0
      ? activeTemplate.slots
          .map((s) => {
            const p = photosBySlot[s.id];
            if (!p) {
              return `${s.id} (x=${s.x},y=${s.y},w=${s.width},h=${s.height},r=${s.borderRadius || 0}, photo=empty)`;
            }
            return `${s.id} (x=${s.x},y=${s.y},w=${s.width},h=${s.height},r=${s.borderRadius || 0}, photo=${p.name} nat=${p.naturalWidth}x${p.naturalHeight} zoom=${Number(p.zoom || 1).toFixed(2)} ox=${Math.round(p.offsetX || 0)} oy=${Math.round(p.offsetY || 0)} rot=${p.rotation || 0})`;
          })
          .join("; ")
      : "(none - full background PNG)";

  const compactObjects = placedObjects.map((o) => ({
    id: o.id,
    kind: o.kind || "image",
    name: o.name,
    x: o.x,
    y: o.y,
    w: o.width,
    h: o.height,
    ...(o.kind === "shape" ? { fill: o.fillColor, stroke: o.strokeColor, sw: o.strokeWidth } : {}),
  }));

  const compactTexts = placedTexts.map((t) => ({
    id: t.id,
    text: String(t.text || "").slice(0, 60),
    font: t.fontFamily || "Inter",
    x: t.x,
    y: t.y,
    sz: t.fontSize,
    c: t.color,
  }));

  const userLines = [
    `CURRENT_TEMPLATE: ${activeTemplate.id} (${W}x${H}, hasBuiltInFields=${hasBuiltInFields})`,
    `SLOTS: ${slotsInfo}`,
    hasBuiltInFields
      ? `CURRENT_DETAILS: ${JSON.stringify({
          price: details.price || "",
          shopName: details.shopName || "",
          shopTagline: details.shopTagline || "",
          location: details.location || "",
          contact: details.contact || "",
        })}`
      : null,
    `CURRENT_OBJECTS: ${compactObjects.length ? JSON.stringify(compactObjects) : "[]"}`,
    `CURRENT_TEXTS: ${compactTexts.length ? JSON.stringify(compactTexts) : "[]"}`,
    mentions.length
      ? `REFERENCED_ASSETS: ${mentions.map((m) => `@${m.id} (${m.name})`).join(", ")}`
      : null,
    `USER_REQUEST: ${userPrompt.trim()}`,
  ].filter(Boolean);

  const userMessage = userLines.join("\n");
  const estimatedPrefixTokens = estimateTokens(systemPrompt);
  const estimatedInputTokens = estimatedPrefixTokens + estimateTokens(userMessage);

  return {
    systemPrompt,
    userMessage,
    mentions,
    estimatedPrefixTokens,
    estimatedInputTokens,
  };
}

/**
 * Builds a concise image-generation prompt enriched with the active Brand Kit colors & tone.
 */
export function buildImageGenPrompt({ brandProfile, userPrompt = "", target = "photo" }) {
  const brandCtx = [
    brandProfile?.businessName ? `Brand: ${brandProfile.businessName}.` : "",
    brandProfile?.theme?.priceBg ? `Accent color: ${brandProfile.theme.priceBg}.` : "",
    target === "object"
      ? "Style: clean isolated sticker/badge/logo graphic on a pure solid white background, crisp vector-like edges, no clutter."
      : "Style: high-resolution commercial studio photography, clean composition suitable for a printed poster hero slot, no embedded text.",
  ]
    .filter(Boolean)
    .join(" ");

  return `${userPrompt.trim()}\n${brandCtx}`.trim();
}
