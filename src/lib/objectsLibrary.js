function toSvgDataUrl(svgString) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString.trim())}`;
}

export const SHAPE_SWATCHES = [
  "#2563eb",
  "#0f172a",
  "#ffffff",
  "#000000",
  "#ea580c",
  "#dc2626",
  "#f59e0b",
  "#059669",
  "#64748b",
  "#ec4899",
];

/**
 * Editable vector shapes — users can adjust width, height, aspect lock,
 * fill color (or transparent), stroke color/width, corner radius, rotation & opacity.
 */
export const SHAPE_PRESETS = [
  {
    id: "shape-rect",
    kind: "shape",
    shapeType: "rectangle",
    name: "Rectangle",
    category: "Shapes",
    width: 760,
    height: 420,
    lockAspect: false,
    fillColor: "#2563eb",
    noFill: false,
    strokeColor: "#0f172a",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-rounded-rect",
    kind: "shape",
    shapeType: "rounded-rect",
    name: "Rounded Box",
    category: "Shapes",
    width: 720,
    height: 380,
    lockAspect: false,
    fillColor: "#0f172a",
    noFill: false,
    strokeColor: "#2563eb",
    strokeWidth: 0,
    cornerRadius: 48,
  },
  {
    id: "shape-square",
    kind: "shape",
    shapeType: "square",
    name: "Square",
    category: "Shapes",
    width: 480,
    height: 480,
    lockAspect: true,
    fillColor: "#ea580c",
    noFill: false,
    strokeColor: "#0f172a",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-circle",
    kind: "shape",
    shapeType: "circle",
    name: "Circle",
    category: "Shapes",
    width: 480,
    height: 480,
    lockAspect: true,
    fillColor: "#2563eb",
    noFill: false,
    strokeColor: "#ffffff",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-ellipse",
    kind: "shape",
    shapeType: "circle",
    name: "Oval",
    category: "Shapes",
    width: 700,
    height: 400,
    lockAspect: false,
    fillColor: "#dc2626",
    noFill: false,
    strokeColor: "#ffffff",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-triangle",
    kind: "shape",
    shapeType: "triangle",
    name: "Triangle",
    category: "Shapes",
    width: 500,
    height: 440,
    lockAspect: false,
    fillColor: "#f59e0b",
    noFill: false,
    strokeColor: "#0f172a",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-diamond",
    kind: "shape",
    shapeType: "diamond",
    name: "Diamond",
    category: "Shapes",
    width: 460,
    height: 460,
    lockAspect: false,
    fillColor: "#059669",
    noFill: false,
    strokeColor: "#0f172a",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-star",
    kind: "shape",
    shapeType: "star",
    name: "Star",
    category: "Shapes",
    width: 440,
    height: 440,
    lockAspect: true,
    fillColor: "#f59e0b",
    noFill: false,
    strokeColor: "#92400e",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-arrow",
    kind: "shape",
    shapeType: "arrow",
    name: "Arrow",
    category: "Shapes",
    width: 580,
    height: 260,
    lockAspect: false,
    fillColor: "#ea580c",
    noFill: false,
    strokeColor: "#0f172a",
    strokeWidth: 0,
    cornerRadius: 0,
  },
  {
    id: "shape-line",
    kind: "shape",
    shapeType: "line",
    name: "Line",
    category: "Shapes",
    width: 820,
    height: 44,
    lockAspect: false,
    fillColor: "#0f172a",
    noFill: false,
    strokeColor: "#0f172a",
    strokeWidth: 16,
    cornerRadius: 0,
  },
];

/**
 * Ready-made promo badges & sports icons (SVG images).
 */
export const IMAGE_PRESETS = [
  {
    id: "badge-sale-burst",
    kind: "image",
    name: "SALE Burst",
    category: "Badges",
    width: 460,
    height: 460,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="460" height="460" viewBox="0 0 200 200">
        <polygon points="100,8 118,32 148,20 152,50 182,52 172,82 194,100 172,118 182,148 152,150 148,180 118,168 100,192 82,168 52,180 48,150 18,148 28,118 6,100 28,82 18,52 48,50 52,20 82,32" fill="#dc2626" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
        <text x="100" y="102" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="44" fill="#ffffff" letter-spacing="2">SALE</text>
      </svg>
    `),
  },
  {
    id: "badge-50-off",
    kind: "image",
    name: "50% OFF",
    category: "Badges",
    width: 420,
    height: 420,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="420" height="420" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="88" fill="#ea580c" stroke="#ffffff" stroke-width="7"/>
        <circle cx="100" cy="100" r="74" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3" stroke-dasharray="6 5"/>
        <text x="100" y="88" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="50" fill="#ffffff">50%</text>
        <text x="100" y="128" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="30" fill="#ffedd5" letter-spacing="3">OFF</text>
      </svg>
    `),
  },
  {
    id: "badge-new-arrival",
    kind: "image",
    name: "NEW ARRIVAL",
    category: "Badges",
    width: 620,
    height: 190,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="620" height="190" viewBox="0 0 310 95">
        <rect x="6" y="6" width="298" height="83" rx="41.5" fill="#0f172a" stroke="#ffffff" stroke-width="5"/>
        <text x="155" y="50" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="27" fill="#ffffff" letter-spacing="3.5">NEW ARRIVAL</text>
      </svg>
    `),
  },
  {
    id: "badge-best-seller",
    kind: "image",
    name: "BEST SELLER",
    category: "Badges",
    width: 560,
    height: 180,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="560" height="180" viewBox="0 0 280 90">
        <rect x="5" y="5" width="270" height="80" rx="14" fill="#f59e0b" stroke="#ffffff" stroke-width="5"/>
        <text x="140" y="47" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="26" fill="#78350f" letter-spacing="2.8">BEST SELLER</text>
      </svg>
    `),
  },
  {
    id: "badge-limited-stock",
    kind: "image",
    name: "LIMITED STOCK",
    category: "Badges",
    width: 600,
    height: 180,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="600" height="180" viewBox="0 0 300 90">
        <rect x="5" y="5" width="290" height="80" rx="14" fill="#059669" stroke="#ffffff" stroke-width="5"/>
        <text x="150" y="47" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="25" fill="#ffffff" letter-spacing="2.6">LIMITED STOCK</text>
      </svg>
    `),
  },
  {
    id: "shape-verified",
    kind: "image",
    name: "Verified Seal",
    category: "Badges",
    width: 360,
    height: 360,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 120 120">
        <path d="M60 6 L73 17 L90 15 L96 31 L111 40 L107 57 L114 73 L101 84 L100 101 L83 103 L71 115 L55 108 L40 115 L29 103 L12 100 L12 83 L2 68 L11 53 L10 36 L26 30 L34 15 L51 17 Z" fill="#2563eb" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
        <path d="M40 61 L54 75 L82 45" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `),
  },
  {
    id: "sports-ball",
    kind: "image",
    name: "Football",
    category: "Sports",
    width: 340,
    height: 340,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="340" height="340" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="52" fill="#ffffff" stroke="#0f172a" stroke-width="6"/>
        <polygon points="60,36 80,50 72,74 48,74 40,50" fill="#0f172a"/>
        <line x1="60" y1="36" x2="60" y2="10" stroke="#0f172a" stroke-width="5"/>
        <line x1="80" y1="50" x2="108" y2="42" stroke="#0f172a" stroke-width="5"/>
        <line x1="72" y1="74" x2="94" y2="100" stroke="#0f172a" stroke-width="5"/>
        <line x1="48" y1="74" x2="26" y2="100" stroke="#0f172a" stroke-width="5"/>
        <line x1="40" y1="50" x2="12" y2="42" stroke="#0f172a" stroke-width="5"/>
      </svg>
    `),
  },
  {
    id: "sports-trophy",
    kind: "image",
    name: "Trophy Cup",
    category: "Sports",
    width: 340,
    height: 340,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="340" height="340" viewBox="0 0 120 120">
        <path d="M36 22 H84 V50 C84 68 73 78 60 78 C47 78 36 68 36 50 Z" fill="#f59e0b" stroke="#92400e" stroke-width="4" stroke-linejoin="round"/>
        <path d="M36 30 H20 C20 50 28 58 38 58" fill="none" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>
        <path d="M84 30 H100 C100 50 92 58 82 58" fill="none" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>
        <rect x="54" y="78" width="12" height="16" fill="#d97706"/>
        <rect x="38" y="94" width="44" height="12" rx="4" fill="#92400e"/>
        <polygon points="60,36 64,46 74,47 66,54 68,64 60,58 52,64 54,54 46,47 56,46" fill="#fffbeb"/>
      </svg>
    `),
  },
  {
    id: "sports-bolt",
    kind: "image",
    name: "Power Bolt",
    category: "Sports",
    width: 280,
    height: 380,
    lockAspect: true,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="280" height="380" viewBox="0 0 110 150">
        <polygon points="64,8 14,84 54,84 44,142 96,64 56,64" fill="#f97316" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
      </svg>
    `),
  },
];

export const BUILT_IN_OBJECTS = [...SHAPE_PRESETS, ...IMAGE_PRESETS];

export const OBJECT_CATEGORIES = [
  "All",
  "Shapes",
  "Badges",
  "Sports",
];

/**
 * Computes normalized star polygon vertices inside a [0,w] × [0,h] box.
 */
export function getStarPoints(w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const outerX = w * 0.48;
  const outerY = h * 0.48;
  const innerX = outerX * 0.42;
  const innerY = outerY * 0.42;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const rx = i % 2 === 0 ? outerX : innerX;
    const ry = i % 2 === 0 ? outerY : innerY;
    pts.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  return pts;
}

/**
 * Returns the exact CSS/SVG polygon/arrow points string inside a [0,w] × [0,h] box.
 */
export function getShapeSvgPoints(shapeType, w, h) {
  if (shapeType === "triangle") {
    return `${w / 2},0 ${w},${h} 0,${h}`;
  }
  if (shapeType === "diamond") {
    return `${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`;
  }
  if (shapeType === "star") {
    return getStarPoints(w, h)
      .map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`)
      .join(" ");
  }
  if (shapeType === "arrow") {
    const yTop = h * 0.28;
    const yBot = h * 0.72;
    const shaftEnd = w * 0.6;
    return `0,${yTop} ${shaftEnd},${yTop} ${shaftEnd},0 ${w},${h / 2} ${shaftEnd},${h} ${shaftEnd},${yBot} 0,${yBot}`;
  }
  return "";
}
