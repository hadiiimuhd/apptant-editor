export const DEFAULT_FONT_FAMILY = "Inter";

export const GOOGLE_FONTS_CATALOG = [
  // Clean Modern Sans
  { family: "Inter", category: "Sans", fallback: "sans-serif" },
  { family: "Poppins", category: "Sans", fallback: "sans-serif" },
  { family: "Montserrat", category: "Sans", fallback: "sans-serif" },
  { family: "Plus Jakarta Sans", category: "Sans", fallback: "sans-serif" },
  { family: "DM Sans", category: "Sans", fallback: "sans-serif" },
  { family: "Space Grotesk", category: "Sans", fallback: "sans-serif" },
  { family: "Manrope", category: "Sans", fallback: "sans-serif" },
  { family: "Outfit", category: "Sans", fallback: "sans-serif" },
  { family: "Sora", category: "Sans", fallback: "sans-serif" },
  { family: "Urbanist", category: "Sans", fallback: "sans-serif" },
  { family: "Work Sans", category: "Sans", fallback: "sans-serif" },
  { family: "Raleway", category: "Sans", fallback: "sans-serif" },

  // Bold Poster & Sports Display
  { family: "Bebas Neue", category: "Display", fallback: "sans-serif" },
  { family: "Oswald", category: "Display", fallback: "sans-serif" },
  { family: "Anton", category: "Display", fallback: "sans-serif" },
  { family: "Archivo Black", category: "Display", fallback: "sans-serif" },
  { family: "Barlow Condensed", category: "Display", fallback: "sans-serif" },
  { family: "Teko", category: "Display", fallback: "sans-serif" },
  { family: "Russo One", category: "Display", fallback: "sans-serif" },
  { family: "Syne", category: "Display", fallback: "sans-serif" },
  { family: "Righteous", category: "Display", fallback: "sans-serif" },
  { family: "Unbounded", category: "Display", fallback: "sans-serif" },
  { family: "Bangers", category: "Display", fallback: "cursive" },
  { family: "Bungee", category: "Display", fallback: "sans-serif" },
  { family: "Chakra Petch", category: "Display", fallback: "sans-serif" },
  { family: "Staatliches", category: "Display", fallback: "sans-serif" },

  // Editorial Serif
  { family: "Playfair Display", category: "Serif", fallback: "serif" },
  { family: "DM Serif Display", category: "Serif", fallback: "serif" },
  { family: "Cormorant Garamond", category: "Serif", fallback: "serif" },
  { family: "Bodoni Moda", category: "Serif", fallback: "serif" },
  { family: "Cinzel", category: "Serif", fallback: "serif" },
  { family: "Fraunces", category: "Serif", fallback: "serif" },
  { family: "Lora", category: "Serif", fallback: "serif" },
  { family: "Merriweather", category: "Serif", fallback: "serif" },
  { family: "Libre Baskerville", category: "Serif", fallback: "serif" },
  { family: "Abril Fatface", category: "Serif", fallback: "serif" },

  // Script & Handwritten
  { family: "Pacifico", category: "Script", fallback: "cursive" },
  { family: "Lobster", category: "Script", fallback: "cursive" },
  { family: "Caveat", category: "Script", fallback: "cursive" },
  { family: "Dancing Script", category: "Script", fallback: "cursive" },
  { family: "Great Vibes", category: "Script", fallback: "cursive" },
  { family: "Satisfy", category: "Script", fallback: "cursive" },
  { family: "Permanent Marker", category: "Script", fallback: "cursive" },
  { family: "Kaushan Script", category: "Script", fallback: "cursive" },

  // Minimal Monospace
  { family: "JetBrains Mono", category: "Mono", fallback: "monospace" },
  { family: "Space Mono", category: "Mono", fallback: "monospace" },
  { family: "IBM Plex Mono", category: "Mono", fallback: "monospace" },
  { family: "Roboto Mono", category: "Mono", fallback: "monospace" },
];

export const FONT_CATEGORIES = ["All", "Sans", "Display", "Serif", "Script", "Mono"];

const loadedFonts = new Set();

function buildGoogleFontsUrl(family) {
  const encoded = encodeURIComponent(family.trim()).replace(/%20/g, "+");
  return `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700;800;900&display=swap`;
}

/**
 * Dynamically injects a Google Font stylesheet once into <head> and waits
 * briefly for the face to be ready (so live preview and 300 DPI canvas export match).
 */
export async function loadGoogleFont(family) {
  if (typeof document === "undefined") return;
  const clean = (family || "").trim();
  if (!clean) return;

  const linkId = `gf-${clean.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  if (!loadedFonts.has(clean) && !document.getElementById(linkId)) {
    loadedFonts.add(clean);
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.href = buildGoogleFontsUrl(clean);
    document.head.appendChild(link);
  }

  try {
    if (document.fonts && typeof document.fonts.load === "function") {
      await Promise.allSettled([
        document.fonts.load(`400 48px "${clean}"`),
        document.fonts.load(`700 48px "${clean}"`),
        document.fonts.load(`800 48px "${clean}"`),
      ]);
    }
  } catch {
    // Graceful fallback if offline or font name doesn't exist
  }
}

/**
 * Loads a batch of fonts in one lightweight Google Fonts CSS request
 * (used once so the FontPicker menu shows instant live previews).
 */
export function preloadFontPreviewBatch(families = []) {
  if (typeof document === "undefined" || !families.length) return;
  const missing = families.filter((f) => f && !loadedFonts.has(f));
  if (!missing.length) return;

  const query = missing
    .map((f) => `family=${encodeURIComponent(f.trim()).replace(/%20/g, "+")}:wght@400;700`)
    .join("&");
  const linkId = `gf-batch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const link = document.createElement("link");
  link.id = linkId;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
  document.head.appendChild(link);
  missing.forEach((f) => loadedFonts.add(f));
}

export function getCanvasFontFamily(family) {
  const clean = (family || DEFAULT_FONT_FAMILY).trim();
  const entry = GOOGLE_FONTS_CATALOG.find(
    (f) => f.family.toLowerCase() === clean.toLowerCase()
  );
  const fallback = entry?.fallback || "sans-serif";
  return `"${clean}", ui-sans-serif, system-ui, -apple-system, ${fallback}`;
}

export function sanitizeFontFamily(value) {
  if (typeof value !== "string") return "";
  return value.replace(/[^a-zA-Z0-9\s\-]/g, "").trim().slice(0, 48);
}
