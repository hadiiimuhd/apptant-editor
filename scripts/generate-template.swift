import AppKit
import Foundation

struct SlotSpec: Decodable {
    let id: String
    let label: String
    let x: Double
    let y: Double
    let width: Double
    let height: Double
    let borderRadius: Double
}

struct DetailsBoxSpec: Decodable {
    let x: Double
    let y: Double
    let width: Double
    let height: Double
}

struct FieldsSpec: Decodable {
    let detailsBox: DetailsBoxSpec
}

struct TemplateSpec: Decodable {
    let id: String
    let name: String
    let category: String
    let src: String
    let dpi: Int
    let width: Int
    let height: Int
    let slots: [SlotSpec]
    let fields: FieldsSpec
}

struct RootSpec: Decodable {
    let templates: [TemplateSpec]
}

let cwd = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let specURL = cwd.appendingPathComponent("src/lib/templateSpec.json")
let specData = try Data(contentsOf: specURL)
let root = try JSONDecoder().decode(RootSpec.self, from: specData)

func color(_ hex: UInt32, alpha: CGFloat = 1.0) -> NSColor {
    let r = CGFloat((hex >> 16) & 0xFF) / 255.0
    let g = CGFloat((hex >> 8) & 0xFF) / 255.0
    let b = CGFloat(hex & 0xFF) / 255.0
    return NSColor(srgbRed: r, green: g, blue: b, alpha: alpha)
}

func makeFont(size: CGFloat, weight: NSFont.Weight) -> NSFont {
    return NSFont.systemFont(ofSize: size, weight: weight)
}

func drawText(
    _ text: String,
    at point: CGPoint,
    font: NSFont,
    textColor: NSColor,
    tracking: CGFloat = 0,
    alignment: NSTextAlignment = .left,
    width boxWidth: CGFloat? = nil
) {
    let style = NSMutableParagraphStyle()
    style.alignment = alignment
    let attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: textColor,
        .kern: tracking,
        .paragraphStyle: style,
    ]
    let attrStr = NSAttributedString(string: text, attributes: attrs)
    if let boxWidth = boxWidth {
        let size = attrStr.boundingRect(
            with: NSSize(width: boxWidth, height: 1000),
            options: [.usesLineFragmentOrigin, .usesFontLeading]
        ).size
        attrStr.draw(in: NSRect(x: point.x, y: point.y, width: boxWidth, height: ceil(size.height) + 12))
    } else {
        attrStr.draw(at: point)
    }
}

func fillSlash(startX: CGFloat, width slashW: CGFloat, topY: CGFloat, bottomY: CGFloat, slant: CGFloat, fillColor: NSColor) {
    let path = NSBezierPath()
    path.move(to: CGPoint(x: startX + slant, y: topY))
    path.line(to: CGPoint(x: startX + slant + slashW, y: topY))
    path.line(to: CGPoint(x: startX + slashW, y: bottomY))
    path.line(to: CGPoint(x: startX, y: bottomY))
    path.close()
    fillColor.setFill()
    path.fill()
}

func withTemplateCanvas(_ spec: TemplateSpec, draw: (CGContext, CGFloat, CGFloat, SlotSpec, DetailsBoxSpec) -> Void) throws {
    let width = spec.width
    let height = spec.height
    let W = CGFloat(width)
    let H = CGFloat(height)
    guard let slot = spec.slots.first else {
        fatalError("Template \(spec.id) must include at least one slot")
    }

    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: width,
        pixelsHigh: height,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: width * 4,
        bitsPerPixel: 32
    ) else {
        fatalError("Failed to create bitmap representation")
    }

    rep.size = NSSize(width: width, height: height)
    guard let nsCtx = NSGraphicsContext(bitmapImageRep: rep) else {
        fatalError("Failed to create graphics context")
    }

    let ctx = nsCtx.cgContext
    ctx.translateBy(x: 0, y: H)
    ctx.scaleBy(x: 1, y: -1)

    let flippedNsCtx = NSGraphicsContext(cgContext: ctx, flipped: true)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = flippedNsCtx

    draw(ctx, W, H, slot, spec.fields.detailsBox)

    NSGraphicsContext.restoreGraphicsState()

    let outDir = cwd.appendingPathComponent("public/templates")
    try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
    let filename = spec.src.split(separator: "/").last.map(String.init) ?? "\(spec.id).png"
    let cleanFilename = filename.split(separator: "?").first.map(String.init) ?? filename
    let outURL = outDir.appendingPathComponent(cleanFilename)

    guard let pngData = rep.representation(using: .png, properties: [:]) else {
        fatalError("Failed to encode PNG data for \(spec.id)")
    }
    try pngData.write(to: outURL)
    print("Generated \(outURL.path) (\(width)x\(height) RGBA PNG, \(pngData.count) bytes)")
}

func clearSlot(_ ctx: CGContext, _ slot: SlotSpec) -> CGRect {
    let slotRect = CGRect(x: slot.x, y: slot.y, width: slot.width, height: slot.height)
    let slotRadius = CGFloat(slot.borderRadius)
    let clipPath = NSBezierPath(roundedRect: slotRect, xRadius: slotRadius, yRadius: slotRadius)
    ctx.saveGState()
    ctx.setBlendMode(.clear)
    clipPath.fill()
    ctx.restoreGState()
    return slotRect
}

func drawCornerBrackets(around rect: CGRect, pad: CGFloat, length: CGFloat, lineWidth: CGFloat, strokeColor: NSColor, rounded: Bool) {
    strokeColor.setStroke()
    let path = NSBezierPath()
    path.lineWidth = lineWidth
    path.lineCapStyle = rounded ? .round : .square

    let lx = rect.minX - pad
    let rx = rect.maxX + pad
    let ty = rect.minY - pad
    let by = rect.maxY + pad

    path.move(to: CGPoint(x: lx, y: ty + length))
    path.line(to: CGPoint(x: lx, y: ty))
    path.line(to: CGPoint(x: lx + length, y: ty))

    path.move(to: CGPoint(x: rx - length, y: ty))
    path.line(to: CGPoint(x: rx, y: ty))
    path.line(to: CGPoint(x: rx, y: ty + length))

    path.move(to: CGPoint(x: lx, y: by - length))
    path.line(to: CGPoint(x: lx, y: by))
    path.line(to: CGPoint(x: lx + length, y: by))

    path.move(to: CGPoint(x: rx - length, y: by))
    path.line(to: CGPoint(x: rx, y: by))
    path.line(to: CGPoint(x: rx, y: by - length))
    path.stroke()
}

// MARK: - 1. Editorial Clean
func renderEditorial(_ spec: TemplateSpec) throws {
    try withTemplateCanvas(spec) { ctx, W, H, slot, db in
        color(0xFAFBFD).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: 0, width: W, height: H)).fill()

        color(0xE2E8F0).setStroke()
        let outerPath = NSBezierPath(rect: CGRect(x: 84, y: 84, width: W - 168, height: H - 168))
        outerPath.lineWidth = 3
        outerPath.stroke()

        color(0x0F172A).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: 0, width: W, height: 32)).fill()
        NSBezierPath(rect: CGRect(x: 0, y: H - 24, width: W, height: 24)).fill()

        color(0x2563EB).setFill()
        NSBezierPath(rect: CGRect(x: 160, y: 170, width: 88, height: 8)).fill()

        drawText("APPTANT  ·  PRINT SERIES 01", at: CGPoint(x: 272, y: 150), font: makeFont(size: 32, weight: .semibold), textColor: color(0x2563EB), tracking: 6.5)
        drawText("Featured Moment", at: CGPoint(x: 160, y: 230), font: makeFont(size: 132, weight: .bold), textColor: color(0x0F172A), tracking: -2.0)
        drawText("A curated A4 portrait edition designed for clean, high-resolution framing.", at: CGPoint(x: 162, y: 406), font: makeFont(size: 40, weight: .regular), textColor: color(0x64748B), tracking: 0.4)

        let badgeRect = CGRect(x: W - 430, y: 166, width: 270, height: 86)
        color(0xFFFFFF).setFill()
        color(0xCBD5E1).setStroke()
        let badgePath = NSBezierPath(roundedRect: badgeRect, xRadius: 43, yRadius: 43)
        badgePath.lineWidth = 3
        badgePath.fill()
        badgePath.stroke()
        drawText("A4 · 300 DPI", at: CGPoint(x: badgeRect.origin.x, y: badgeRect.origin.y + 24), font: makeFont(size: 28, weight: .semibold), textColor: color(0x334155), tracking: 2.5, alignment: .center, width: badgeRect.width)

        color(0xE2E8F0).setFill()
        NSBezierPath(rect: CGRect(x: 160, y: 518, width: 2160, height: 3)).fill()

        let slotRect = clearSlot(ctx, slot)
        color(0xCBD5E1, alpha: 0.95).setStroke()
        let slotBorder = NSBezierPath(roundedRect: slotRect.insetBy(dx: -2, dy: -2), xRadius: CGFloat(slot.borderRadius) + 2, yRadius: CGFloat(slot.borderRadius) + 2)
        slotBorder.lineWidth = 4
        slotBorder.stroke()

        drawCornerBrackets(around: slotRect, pad: 22, length: 44, lineWidth: 4, strokeColor: color(0x0F172A, alpha: 0.55), rounded: true)

        color(0xE2E8F0).setFill()
        NSBezierPath(rect: CGRect(x: 160, y: 2884, width: 2160, height: 3)).fill()

        let infoBox = CGRect(x: db.x, y: db.y, width: db.width, height: db.height)
        color(0xFFFFFF).setFill()
        color(0xCBD5E1).setStroke()
        let infoPath = NSBezierPath(roundedRect: infoBox, xRadius: 16, yRadius: 16)
        infoPath.lineWidth = 3
        infoPath.fill()
        infoPath.stroke()

        color(0xE2E8F0).setFill()
        NSBezierPath(rect: CGRect(x: db.x + 42, y: db.y + 126, width: db.width - 84, height: 2)).fill()

        color(0xCBD5E1).setFill()
        NSBezierPath(rect: CGRect(x: 160, y: 3254, width: 2160, height: 2)).fill()
        drawText("EDITION 01  ·  PORTRAIT", at: CGPoint(x: 160, y: 3294), font: makeFont(size: 26, weight: .medium), textColor: color(0x64748B), tracking: 4.0)
        drawText("NO. 001", at: CGPoint(x: 1920, y: 3294), font: makeFont(size: 26, weight: .semibold), textColor: color(0x0F172A), tracking: 4.0, alignment: .right, width: 400)
    }
}

// MARK: - 2. Match Day Kit (Sports Shop)
func renderSports(_ spec: TemplateSpec) throws {
    try withTemplateCanvas(spec) { ctx, W, H, slot, db in
        color(0x0B1120).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: 0, width: W, height: H)).fill()

        fillSlash(startX: 1620, width: 120, topY: 0, bottomY: 620, slant: 240, fillColor: color(0x162036, alpha: 0.9))
        fillSlash(startX: 1790, width: 64, topY: 0, bottomY: 620, slant: 240, fillColor: color(0xEA580C, alpha: 0.18))
        fillSlash(startX: 1900, width: 190, topY: 0, bottomY: 620, slant: 240, fillColor: color(0x162036, alpha: 0.65))
        fillSlash(startX: 2140, width: 32, topY: 0, bottomY: 620, slant: 240, fillColor: color(0xF97316, alpha: 0.3))
        fillSlash(startX: -120, width: 180, topY: 2820, bottomY: H, slant: 220, fillColor: color(0x162036, alpha: 0.85))
        fillSlash(startX: 1920, width: 150, topY: 2820, bottomY: H, slant: 220, fillColor: color(0x162036, alpha: 0.75))
        fillSlash(startX: 2110, width: 58, topY: 2820, bottomY: H, slant: 220, fillColor: color(0xEA580C, alpha: 0.28))

        color(0xF97316).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: 0, width: W, height: 28)).fill()
        NSBezierPath(rect: CGRect(x: 0, y: H - 24, width: W, height: 24)).fill()

        color(0x1E293B).setStroke()
        let outerFrame = NSBezierPath(rect: CGRect(x: 68, y: 68, width: W - 136, height: H - 136))
        outerFrame.lineWidth = 3
        outerFrame.stroke()

        fillSlash(startX: 150, width: 42, topY: 138, bottomY: 170, slant: 14, fillColor: color(0xF97316))
        fillSlash(startX: 204, width: 18, topY: 138, bottomY: 170, slant: 14, fillColor: color(0xFFFFFF, alpha: 0.85))
        drawText("NEW ARRIVAL  ·  LIMITED EDITION", at: CGPoint(x: 248, y: 134), font: makeFont(size: 32, weight: .bold), textColor: color(0xFB923C), tracking: 7.0)
        drawText("MATCH DAY KIT", at: CGPoint(x: 146, y: 196), font: makeFont(size: 168, weight: .heavy), textColor: color(0xFFFFFF), tracking: -2.5)
        drawText("Official jerseys, teamwear & match essentials — available in store now.", at: CGPoint(x: 154, y: 404), font: makeFont(size: 38, weight: .medium), textColor: color(0x94A3B8), tracking: 0.4)

        let badgeRect = CGRect(x: W - 480, y: 122, width: 330, height: 86)
        color(0xEA580C).setFill()
        NSBezierPath(roundedRect: badgeRect, xRadius: 16, yRadius: 16).fill()
        drawText("IN STORE NOW", at: CGPoint(x: badgeRect.origin.x, y: badgeRect.origin.y + 25), font: makeFont(size: 30, weight: .heavy), textColor: color(0xFFFFFF), tracking: 3.0, alignment: .center, width: badgeRect.width)
        drawText("SEASON 2026 / 27", at: CGPoint(x: badgeRect.origin.x - 40, y: badgeRect.origin.y + 104), font: makeFont(size: 24, weight: .semibold), textColor: color(0xCBD5E1), tracking: 3.8, alignment: .right, width: badgeRect.width + 40)

        color(0x334155).setFill()
        NSBezierPath(rect: CGRect(x: 150, y: 500, width: 2180, height: 3)).fill()
        color(0xF97316).setFill()
        NSBezierPath(rect: CGRect(x: 150, y: 498, width: 320, height: 7)).fill()

        let slotRect = clearSlot(ctx, slot)
        color(0xFFFFFF, alpha: 0.92).setStroke()
        let slotBorder = NSBezierPath(roundedRect: slotRect.insetBy(dx: -3, dy: -3), xRadius: CGFloat(slot.borderRadius) + 3, yRadius: CGFloat(slot.borderRadius) + 3)
        slotBorder.lineWidth = 6
        slotBorder.stroke()

        drawCornerBrackets(around: slotRect, pad: 24, length: 78, lineWidth: 9, strokeColor: color(0xF97316), rounded: false)

        let tagRect = CGRect(x: slotRect.minX + 44, y: slotRect.minY - 26, width: 320, height: 52)
        color(0xF97316).setFill()
        NSBezierPath(roundedRect: tagRect, xRadius: 8, yRadius: 8).fill()
        drawText("OFFICIAL JERSEY", at: CGPoint(x: tagRect.origin.x, y: tagRect.origin.y + 12), font: makeFont(size: 24, weight: .heavy), textColor: color(0xFFFFFF), tracking: 3.2, alignment: .center, width: tagRect.width)

        color(0x334155).setFill()
        NSBezierPath(rect: CGRect(x: 150, y: 2890, width: 2180, height: 3)).fill()

        let pill1 = CGRect(x: 152, y: 3126, width: 260, height: 56)
        color(0x1E293B).setFill()
        color(0x475569).setStroke()
        let p1 = NSBezierPath(roundedRect: pill1, xRadius: 10, yRadius: 10)
        p1.lineWidth = 2; p1.fill(); p1.stroke()
        drawText("ALL SIZES S–XXL", at: CGPoint(x: pill1.origin.x, y: pill1.origin.y + 14), font: makeFont(size: 22, weight: .bold), textColor: color(0xF8FAFC), tracking: 2.0, alignment: .center, width: pill1.width)

        let pill2 = CGRect(x: 432, y: 3126, width: 320, height: 56)
        color(0x1E293B).setFill()
        color(0x475569).setStroke()
        let p2 = NSBezierPath(roundedRect: pill2, xRadius: 10, yRadius: 10)
        p2.lineWidth = 2; p2.fill(); p2.stroke()
        drawText("TEAM ORDERS WELCOME", at: CGPoint(x: pill2.origin.x, y: pill2.origin.y + 14), font: makeFont(size: 22, weight: .bold), textColor: color(0xFB923C), tracking: 2.0, alignment: .center, width: pill2.width)

        let infoBox = CGRect(x: db.x, y: db.y, width: db.width, height: db.height)
        color(0x111A2E).setFill()
        color(0xF97316, alpha: 0.72).setStroke()
        let infoPath = NSBezierPath(roundedRect: infoBox, xRadius: 18, yRadius: 18)
        infoPath.lineWidth = 3; infoPath.fill(); infoPath.stroke()

        color(0x1E293B).setFill()
        NSBezierPath(rect: CGRect(x: db.x + 42, y: db.y + 126, width: db.width - 84, height: 2)).fill()

        color(0x1E293B).setFill()
        NSBezierPath(rect: CGRect(x: 150, y: 3254, width: 2180, height: 2)).fill()
        drawText("OFFICIAL SPORTS MERCHANDISE", at: CGPoint(x: 150, y: 3294), font: makeFont(size: 26, weight: .semibold), textColor: color(0x64748B), tracking: 4.5)
        drawText("210 × 297 MM  ·  A4", at: CGPoint(x: 1890, y: 3294), font: makeFont(size: 26, weight: .bold), textColor: color(0xFB923C), tracking: 3.5, alignment: .right, width: 440)
    }
}

// MARK: - 3. Special Offer (Retail & Promo)
func renderRetailPromo(_ spec: TemplateSpec) throws {
    try withTemplateCanvas(spec) { ctx, W, H, slot, db in
        // Warm cream background
        color(0xFFFBF7).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: 0, width: W, height: H)).fill()

        // Bold crimson header band
        color(0x991B1B).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: 0, width: W, height: 496)).fill()

        // Subtle geometric diagonal highlight on header right
        fillSlash(startX: 1680, width: 170, topY: 0, bottomY: 496, slant: 180, fillColor: color(0xB91C1C, alpha: 0.7))
        fillSlash(startX: 1900, width: 70, topY: 0, bottomY: 496, slant: 180, fillColor: color(0xDC2626, alpha: 0.55))

        // Gold accent stripe under header & at bottom edge
        color(0xF59E0B).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: 496, width: W, height: 14)).fill()
        color(0x991B1B).setFill()
        NSBezierPath(rect: CGRect(x: 0, y: H - 28, width: W, height: 28)).fill()

        // Header badge & headline
        let pill = CGRect(x: 160, y: 98, width: 350, height: 64)
        color(0xF59E0B).setFill()
        NSBezierPath(roundedRect: pill, xRadius: 32, yRadius: 32).fill()
        drawText("LIMITED TIME OFFER", at: CGPoint(x: pill.origin.x, y: pill.origin.y + 17), font: makeFont(size: 25, weight: .heavy), textColor: color(0x78350F), tracking: 2.6, alignment: .center, width: pill.width)

        drawText("SPECIAL OFFER", at: CGPoint(x: 156, y: 186), font: makeFont(size: 162, weight: .heavy), textColor: color(0xFFFFFF), tracking: -2.0)
        drawText("Grab your favorite picks at unbeatable in-store prices today.", at: CGPoint(x: 162, y: 386), font: makeFont(size: 38, weight: .medium), textColor: color(0xFEE2E2), tracking: 0.4)

        // Subtle outer border below header
        color(0xE7E5E4).setStroke()
        let borderPath = NSBezierPath(rect: CGRect(x: 76, y: 540, width: W - 152, height: H - 620))
        borderPath.lineWidth = 3
        borderPath.stroke()

        // Clear transparent product slot
        let slotRect = clearSlot(ctx, slot)
        color(0xD6D3D1).setStroke()
        let slotBorder = NSBezierPath(roundedRect: slotRect.insetBy(dx: -3, dy: -3), xRadius: CGFloat(slot.borderRadius) + 3, yRadius: CGFloat(slot.borderRadius) + 3)
        slotBorder.lineWidth = 5
        slotBorder.stroke()

        drawCornerBrackets(around: slotRect, pad: 22, length: 64, lineWidth: 6, strokeColor: color(0x991B1B), rounded: true)

        // Small ribbon tag on top-left
        let tagRect = CGRect(x: slotRect.minX + 44, y: slotRect.minY - 26, width: 290, height: 52)
        color(0x991B1B).setFill()
        NSBezierPath(roundedRect: tagRect, xRadius: 26, yRadius: 26).fill()
        drawText("BEST SELLER", at: CGPoint(x: tagRect.origin.x, y: tagRect.origin.y + 12), font: makeFont(size: 24, weight: .heavy), textColor: color(0xFFFFFF), tracking: 3.0, alignment: .center, width: tagRect.width)

        // Footer divider
        color(0xE7E5E4).setFill()
        NSBezierPath(rect: CGRect(x: 160, y: 2876, width: 2160, height: 3)).fill()

        // Small retail perk pills under shop name area
        let p1Rect = CGRect(x: 162, y: 3126, width: 280, height: 54)
        color(0xFEE2E2).setFill()
        NSBezierPath(roundedRect: p1Rect, xRadius: 27, yRadius: 27).fill()
        drawText("EXCLUSIVE IN STORE", at: CGPoint(x: p1Rect.origin.x, y: p1Rect.origin.y + 14), font: makeFont(size: 20, weight: .bold), textColor: color(0x991B1B), tracking: 1.8, alignment: .center, width: p1Rect.width)

        let p2Rect = CGRect(x: 462, y: 3126, width: 260, height: 54)
        color(0xFEF3C7).setFill()
        NSBezierPath(roundedRect: p2Rect, xRadius: 27, yRadius: 27).fill()
        drawText("WHILE STOCKS LAST", at: CGPoint(x: p2Rect.origin.x, y: p2Rect.origin.y + 14), font: makeFont(size: 20, weight: .bold), textColor: color(0x92400E), tracking: 1.6, alignment: .center, width: p2Rect.width)

        // Right footer card for dynamic Location & Contact
        let infoBox = CGRect(x: db.x, y: db.y, width: db.width, height: db.height)
        color(0xFFFFFF).setFill()
        color(0xFCA5A5).setStroke()
        let infoPath = NSBezierPath(roundedRect: infoBox, xRadius: 18, yRadius: 18)
        infoPath.lineWidth = 3; infoPath.fill(); infoPath.stroke()

        color(0xFEE2E2).setFill()
        NSBezierPath(rect: CGRect(x: db.x + 42, y: db.y + 126, width: db.width - 84, height: 2)).fill()

        // Bottom strip
        color(0xE7E5E4).setFill()
        NSBezierPath(rect: CGRect(x: 160, y: 3254, width: 2160, height: 2)).fill()
        drawText("PROMOTIONAL PRINT EDITION", at: CGPoint(x: 160, y: 3294), font: makeFont(size: 26, weight: .semibold), textColor: color(0x78716C), tracking: 4.0)
        drawText("A4 · 300 DPI", at: CGPoint(x: 1920, y: 3294), font: makeFont(size: 26, weight: .bold), textColor: color(0x991B1B), tracking: 3.5, alignment: .right, width: 400)
    }
}

for spec in root.templates {
    switch spec.id {
    case "editorial-clean":
        try renderEditorial(spec)
    case "sports-athletic":
        try renderSports(spec)
    case "retail-promo":
        try renderRetailPromo(spec)
    default:
        print("Skipping unknown template id: \(spec.id)")
    }
}
