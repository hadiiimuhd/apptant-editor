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
- **AI tab & Brand Kit** — Configure each business's displayed AI Brand Prompt, extra rules, theme colors, default store info, and `@handle` tags for uploaded images/objects (saved locally per business to keep tokens minimal). Supports structured Gemini poster edits (`/api/edit-poster`) and on-demand image generation (`/api/generate-image`, optional single `@reference` image).
- **Undo / Redo** — Header buttons plus `Cmd/Ctrl+Z` (Undo) and `Cmd/Ctrl+Shift+Z` / `Ctrl+Y` (Redo), tracking template switches, photo edits, business details, objects, text layers, and AI edits (up to 50 coalesced steps).
- **Edit / Preview toggle** and client-side **300 DPI PNG export (`2480 × 3508 px`)**.
- **Validation & feedback** — Unsupported files, corrupt/oversized files (`25 MB` max), low-resolution print warnings, and empty-slot download guard.

