function toSvgDataUrl(svgString) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString.trim())}`;
}

export const BUILT_IN_OBJECTS = [
  // Promo Badges
  {
    id: "badge-sale-burst",
    name: "SALE Burst",
    category: "Badges",
    width: 460,
    height: 460,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="460" height="460" viewBox="0 0 200 200">
        <polygon points="100,8 118,32 148,20 152,50 182,52 172,82 194,100 172,118 182,148 152,150 148,180 118,168 100,192 82,168 52,180 48,150 18,148 28,118 6,100 28,82 18,52 48,50 52,20 82,32" fill="#dc2626" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
        <text x="100" y="102" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="44" fill="#ffffff" letter-spacing="2">SALE</text>
      </svg>
    `),
  },
  {
    id: "badge-50-off",
    name: "50% OFF",
    category: "Badges",
    width: 420,
    height: 420,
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
    name: "NEW ARRIVAL",
    category: "Badges",
    width: 620,
    height: 190,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="620" height="190" viewBox="0 0 310 95">
        <rect x="6" y="6" width="298" height="83" rx="41.5" fill="#0f172a" stroke="#ffffff" stroke-width="5"/>
        <text x="155" y="50" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="27" fill="#ffffff" letter-spacing="3.5">NEW ARRIVAL</text>
      </svg>
    `),
  },
  {
    id: "badge-best-seller",
    name: "BEST SELLER",
    category: "Badges",
    width: 560,
    height: 180,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="560" height="180" viewBox="0 0 280 90">
        <rect x="5" y="5" width="270" height="80" rx="14" fill="#f59e0b" stroke="#ffffff" stroke-width="5"/>
        <text x="140" y="47" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="26" fill="#78350f" letter-spacing="2.8">BEST SELLER</text>
      </svg>
    `),
  },
  {
    id: "badge-limited-stock",
    name: "LIMITED STOCK",
    category: "Badges",
    width: 600,
    height: 180,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="600" height="180" viewBox="0 0 300 90">
        <rect x="5" y="5" width="290" height="80" rx="14" fill="#059669" stroke="#ffffff" stroke-width="5"/>
        <text x="150" y="47" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="25" fill="#ffffff" letter-spacing="2.6">LIMITED STOCK</text>
      </svg>
    `),
  },

  // Shapes & Accents
  {
    id: "shape-verified",
    name: "Verified Seal",
    category: "Shapes",
    width: 360,
    height: 360,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 120 120">
        <path d="M60 6 L73 17 L90 15 L96 31 L111 40 L107 57 L114 73 L101 84 L100 101 L83 103 L71 115 L55 108 L40 115 L29 103 L12 100 L12 83 L2 68 L11 53 L10 36 L26 30 L34 15 L51 17 Z" fill="#2563eb" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
        <path d="M40 61 L54 75 L82 45" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `),
  },
  {
    id: "shape-star",
    name: "Gold Star",
    category: "Shapes",
    width: 320,
    height: 320,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 120 120">
        <polygon points="60,8 75,41 111,45 84,69 92,105 60,86 28,105 36,69 9,45 45,41" fill="#f59e0b" stroke="#ffffff" stroke-width="5" stroke-linejoin="round"/>
      </svg>
    `),
  },
  {
    id: "shape-pill-blue",
    name: "Accent Pill",
    category: "Shapes",
    width: 560,
    height: 160,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="560" height="160" viewBox="0 0 280 80">
        <rect x="4" y="4" width="272" height="72" rx="36" fill="#2563eb" stroke="#ffffff" stroke-width="4"/>
      </svg>
    `),
  },
  {
    id: "shape-arrow",
    name: "Promo Arrow",
    category: "Shapes",
    width: 420,
    height: 240,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="420" height="240" viewBox="0 0 210 120">
        <polygon points="10,40 130,40 130,12 198,60 130,108 130,80 10,80" fill="#ea580c" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
      </svg>
    `),
  },

  // Sports Icons
  {
    id: "sports-ball",
    name: "Football Icon",
    category: "Sports",
    width: 340,
    height: 340,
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
    name: "Trophy Cup",
    category: "Sports",
    width: 340,
    height: 340,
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
    name: "Power Bolt",
    category: "Sports",
    width: 280,
    height: 380,
    src: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="280" height="380" viewBox="0 0 110 150">
        <polygon points="64,8 14,84 54,84 44,142 96,64 56,64" fill="#f97316" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
      </svg>
    `),
  },
];

export const OBJECT_CATEGORIES = [
  "All",
  ...new Set(BUILT_IN_OBJECTS.map((obj) => obj.category)),
];
