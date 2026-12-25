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
    let src: String
    let dpi: Int
    let width: Int
    let height: Int
    let slots: [SlotSpec]
    let fields: FieldsSpec
}

let cwd = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let specURL = cwd.appendingPathComponent("src/lib/templateSpec.json")
let specData = try Data(contentsOf: specURL)
let spec = try JSONDecoder().decode(TemplateSpec.self, from: specData)

let width = spec.width
let height = spec.height
guard let slot = spec.slots.first else {
    fatalError("Template spec must include at least one slot")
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

// Flip context so (0, 0) is top-left, matching HTML5 Canvas and templateSpec.json
ctx.translateBy(x: 0, y: CGFloat(height))
ctx.scaleBy(x: 1, y: -1)

let flippedNsCtx = NSGraphicsContext(cgContext: ctx, flipped: true)
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = flippedNsCtx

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

// 1. Paper background
let fullRect = CGRect(x: 0, y: 0, width: width, height: height)
color(0xFAFBFD).setFill()
NSBezierPath(rect: fullRect).fill()

// 2. Subtle outer architectural border
let outerFrame = CGRect(x: 84, y: 84, width: width - 168, height: height - 168)
color(0xE2E8F0).setStroke()
let outerPath = NSBezierPath(rect: outerFrame)
outerPath.lineWidth = 3
outerPath.stroke()

// 3. Top and bottom navy accent bars
color(0x0F172A).setFill()
NSBezierPath(rect: CGRect(x: 0, y: 0, width: width, height: 32)).fill()
NSBezierPath(rect: CGRect(x: 0, y: height - 24, width: width, height: 24)).fill()

// Subtle blue accent stripe below top bar
color(0x2563EB).setFill()
NSBezierPath(rect: CGRect(x: 160, y: 170, width: 88, height: 8)).fill()

// 4. Header typography
drawText(
    "APPTANT  ·  PRINT SERIES 01",
    at: CGPoint(x: 272, y: 150),
    font: makeFont(size: 32, weight: .semibold),
    textColor: color(0x2563EB),
    tracking: 6.5
)

drawText(
    "Featured Moment",
    at: CGPoint(x: 160, y: 230),
    font: makeFont(size: 132, weight: .bold),
    textColor: color(0x0F172A),
    tracking: -2.0
)

drawText(
    "A curated A4 portrait edition designed for clean, high-resolution framing.",
    at: CGPoint(x: 162, y: 406),
    font: makeFont(size: 40, weight: .regular),
    textColor: color(0x64748B),
    tracking: 0.4
)

// Right header badge
let badgeRect = CGRect(x: CGFloat(width) - 430, y: 166, width: 270, height: 86)
color(0xFFFFFF).setFill()
color(0xCBD5E1).setStroke()
let badgePath = NSBezierPath(roundedRect: badgeRect, xRadius: 43, yRadius: 43)
badgePath.lineWidth = 3
badgePath.fill()
badgePath.stroke()

drawText(
    "A4 · 300 DPI",
    at: CGPoint(x: badgeRect.origin.x, y: badgeRect.origin.y + 24),
    font: makeFont(size: 28, weight: .semibold),
    textColor: color(0x334155),
    tracking: 2.5,
    alignment: .center,
    width: badgeRect.width
)

// Thin divider line above photo slot
color(0xE2E8F0).setFill()
NSBezierPath(rect: CGRect(x: 160, y: 518, width: 2160, height: 3)).fill()

// 5. Cut out the hero photo slot to full transparency (alpha = 0)
let slotRect = CGRect(x: slot.x, y: slot.y, width: slot.width, height: slot.height)
let slotRadius = CGFloat(slot.borderRadius)
let slotClipPath = NSBezierPath(roundedRect: slotRect, xRadius: slotRadius, yRadius: slotRadius)

ctx.saveGState()
ctx.setBlendMode(.clear)
slotClipPath.fill()
ctx.restoreGState()

// Crisp hairline frame surrounding the transparent window
color(0xCBD5E1, alpha: 0.95).setStroke()
let slotBorder = NSBezierPath(
    roundedRect: slotRect.insetBy(dx: -2, dy: -2),
    xRadius: slotRadius + 2,
    yRadius: slotRadius + 2
)
slotBorder.lineWidth = 4
slotBorder.stroke()

// Subtle corner tick accents outside the photo frame
color(0x0F172A, alpha: 0.55).setStroke()
let tickLen: CGFloat = 44
let tickPad: CGFloat = 22
let ticks = NSBezierPath()
ticks.lineWidth = 4
ticks.lineCapStyle = .round

let lx = slotRect.minX - tickPad
let rx = slotRect.maxX + tickPad
let ty = slotRect.minY - tickPad
let by = slotRect.maxY + tickPad

ticks.move(to: CGPoint(x: lx, y: ty + tickLen))
ticks.line(to: CGPoint(x: lx, y: ty))
ticks.line(to: CGPoint(x: lx + tickLen, y: ty))

ticks.move(to: CGPoint(x: rx - tickLen, y: ty))
ticks.line(to: CGPoint(x: rx, y: ty))
ticks.line(to: CGPoint(x: rx, y: ty + tickLen))

ticks.move(to: CGPoint(x: lx, y: by - tickLen))
ticks.line(to: CGPoint(x: lx, y: by))
ticks.line(to: CGPoint(x: lx + tickLen, y: by))

ticks.move(to: CGPoint(x: rx - tickLen, y: by))
ticks.line(to: CGPoint(x: rx, y: by))
ticks.line(to: CGPoint(x: rx, y: by - tickLen))
ticks.stroke()

// 6. Footer band — clean open zones for dynamic Shop Branding, Location & Contact
color(0xE2E8F0).setFill()
NSBezierPath(rect: CGRect(x: 160, y: 2884, width: 2160, height: 3)).fill()

// Right footer card for dynamic Location & Contact text
let db = spec.fields.detailsBox
let infoBox = CGRect(x: db.x, y: db.y, width: db.width, height: db.height)
color(0xFFFFFF).setFill()
color(0xCBD5E1).setStroke()
let infoPath = NSBezierPath(roundedRect: infoBox, xRadius: 16, yRadius: 16)
infoPath.lineWidth = 3
infoPath.fill()
infoPath.stroke()

// Subtle hairline divider inside the details card
color(0xE2E8F0).setFill()
NSBezierPath(rect: CGRect(x: db.x + 42, y: db.y + 126, width: db.width - 84, height: 2)).fill()

// Decorative thin bottom line & issue mark
color(0xCBD5E1).setFill()
NSBezierPath(rect: CGRect(x: 160, y: 3254, width: 2160, height: 2)).fill()

drawText(
    "EDITION 01  ·  PORTRAIT",
    at: CGPoint(x: 160, y: 3294),
    font: makeFont(size: 26, weight: .medium),
    textColor: color(0x64748B),
    tracking: 4.0
)

drawText(
    "NO. 001",
    at: CGPoint(x: 1920, y: 3294),
    font: makeFont(size: 26, weight: .semibold),
    textColor: color(0x0F172A),
    tracking: 4.0,
    alignment: .right,
    width: 400
)

NSGraphicsContext.restoreGraphicsState()

// Output directory & PNG export
let outDir = cwd.appendingPathComponent("public/templates")
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
let outURL = outDir.appendingPathComponent("a4-poster-v1.png")

guard let pngData = rep.representation(using: .png, properties: [:]) else {
    fatalError("Failed to encode PNG data")
}
try pngData.write(to: outURL)
print("Generated \(outURL.path) (\(width)x\(height) RGBA PNG, \(pngData.count) bytes)")
