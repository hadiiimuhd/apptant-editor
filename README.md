# APPTANT Poster Editor

A simple, client-side **Next.js (JavaScript) + Tailwind CSS** A4 photo-template editor (`2480 × 3508 px`, 300 DPI) built for businesses to pick a poster template, upload their product/hero photo, customize business details, preview, and download a print-ready PNG.

## Features
- **Templates section** with category filters (`All`, `General`, `Sports`, `Retail`) and 3 ready-made business templates:
  - **Editorial Clean** (`General`) — Minimal white, navy & blue layout
  - **Match Day Kit** (`Sports`) — Bold obsidian & orange layout for jerseys & sportswear
  - **Special Offer** (`Retail`) — High-impact crimson & cream layout for sales & promos
- **Objects sidebar (`Objects` tab)** — Upload your own business objects (logo, QR code, stickers, badges) or pick from 12 built-in SVG objects (`Badges`, `Shapes`, `Sports`). Drag directly on the poster to move, resize from the corner handle, rotate, adjust opacity, reorder layers (`Send Back` / `Bring Front`), duplicate, or remove.
- **Custom template upload (`+ Add Custom PNG`)** — Load your own A4 PNG overlay with a transparent cutout right in the browser.
- **Photo editing** — Upload JPG/JPEG/PNG (click or drag-and-drop), drag to reposition (edge-clamped), zoom (`100%–300%`) via slider/buttons/scroll wheel, replace/remove, and reset fit.
- **Editable business fields** — Price badge, Shop Name & Tagline, Location, and Contact Details (automatically styled to match the selected template's theme).
- **Text sidebar (`Text` tab)** — Add custom text boxes or quick presets (`Headline`, `Subheading`, `Highlight Label`, `Body Text`). Drag anywhere on the poster, edit wording, font size, weight, alignment, color, background pill highlight, rotation, opacity, and layer order.
- **Undo / Redo** — Header buttons plus `Cmd/Ctrl+Z` (Undo) and `Cmd/Ctrl+Shift+Z` / `Ctrl+Y` (Redo), tracking template switches, photo edits, business details, objects, and text layers (up to 50 coalesced steps).
- **Edit / Preview toggle** and client-side **300 DPI PNG export (`2480 × 3508 px`)**.
- **Validation & feedback** — Unsupported files, corrupt/oversized files (`25 MB` max), low-resolution print warnings, and empty-slot download guard.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Adding or Regenerating Templates

- `src/lib/templateSpec.json` is the single source of truth for all templates, slot coordinates, dynamic text field positions, and theme colors.
- `scripts/generate-template.swift` generates all built-in A4 PNG templates inside `public/templates/` (on macOS):

```bash
swift scripts/generate-template.swift
```
