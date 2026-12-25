# APPTANT Poster Editor — Sports Shop Template

A simple, client-side **Next.js (JavaScript) + Tailwind CSS** A4 photo-template editor keeping the original clean editor look while featuring a **sports shop jersey poster template** (`2480 × 3508 px`, 300 DPI) with editable fields for:
- **Jersey Photo** (upload, drag to reposition, zoom `100%–300%`, reset)
- **Jersey Price** (live orange price badge overlaid on the poster)
- **Shop Branding** (Shop Name & Tagline)
- **Location & Contact Details** (rendered inside the poster footer card)

## Features
- Fixed A4 portrait poster template (`public/templates/a4-poster-v1.png`) with a transparent hero cutout window.
- Proportional A4 editing stage matching the template's exact aspect ratio.
- Upload **JPG, JPEG, or PNG** photos via file picker or drag-and-drop onto the hero slot.
- Drag directly on the photo to reposition (edge-clamped to prevent blank gaps).
- Zoom (`100%`–`300%`) via slider, buttons, or mouse wheel, plus **Reset Position & Zoom**.
- Replace or remove the uploaded photo.
- **Edit / Preview** mode toggle to inspect the finished poster without editor hints.
- High-resolution client-side **PNG export at `2480 × 3508 px`** (no server upload required).
- Inline validation feedback for unsupported file types, large/corrupt files, low-resolution warnings, and empty slots.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Build for Production

```bash
npm run build
npm run start
```

## Template Configuration

- `src/lib/templateSpec.json` is the single source of truth for the poster dimensions (`2480 × 3508`) and predefined photo slots.
- `scripts/generate-template.swift` generates `public/templates/a4-poster-v1.png` directly from `templateSpec.json` (on macOS):

```bash
swift scripts/generate-template.swift
```
