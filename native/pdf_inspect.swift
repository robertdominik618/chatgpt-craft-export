import Foundation
import AppKit
import PDFKit

struct PageSummary: Codable {
    let index: Int
    let width: Double
    let height: Double
    let textCharacters: Int
    let selectedBounds: [Double]?
    let imageFile: String?
}
struct DocumentSummary: Codable {
    let pageCount: Int
    let pages: [PageSummary]
    let text: String
    let blankPages: [Int]
    let thumbnailPages: Int
}

func fail(_ error: String) -> Never {
    fputs(error + "\n", stderr)
    exit(2)
}
guard CommandLine.arguments.count >= 2 else { fail("Usage: art-pdf-inspect file.pdf [outputDir] [maxThumbnails]") }
let url = URL(fileURLWithPath: CommandLine.arguments[1])
guard let document = PDFDocument(url: url), document.pageCount > 0 else { fail("Cannot open PDF") }
let outputDir: URL? = CommandLine.arguments.count >= 3 && CommandLine.arguments[2] != "-" ?
    URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true) : nil
let maxThumbnails = max(0, min(5, CommandLine.arguments.count >= 4 ? (Int(CommandLine.arguments[3]) ?? 3) : 3))
if let out = outputDir {
    try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
}
var pages: [PageSummary] = []
var texts: [String] = []
var blankPages: [Int] = []
var rendered = 0

for pageIndex in 0..<document.pageCount {
    guard let page = document.page(at: pageIndex) else { continue }
    let rect = page.bounds(for: .mediaBox)
    let text = page.string ?? ""
    texts.append(text)
    let selection = page.selection(for: NSRange(location: 0, length: page.numberOfCharacters))
    var selectionBounds: [Double]?
    if let sel = selection {
        let s = sel.bounds(for: page)
        if !s.isNull && s.width > 0 && s.height > 0 {
            selectionBounds = [Double(s.minX), Double(s.minY), Double(s.maxX), Double(s.maxY)]
        }
    }
    if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
        blankPages.append(pageIndex + 1)
    }
    var filename: String?
    if let out = outputDir, pageIndex < maxThumbnails {
        let ratio = rect.width > 0 ? 640.0 / rect.width : 1
        let image = page.thumbnail(of: NSSize(width: 640, height: max(1, Int(rect.height * ratio))), for: .mediaBox)
        if let tiff = image.tiffRepresentation,
           let bitmap = NSBitmapImageRep(data: tiff),
           let data = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.62]) {
            let name = String(format: "page-%03d.jpg", pageIndex + 1)
            let dest = out.appendingPathComponent(name)
            do {
                try data.write(to: dest, options: .atomic)
                filename = name
                rendered += 1
            } catch {
                fputs("Preview warning: \(error)\n", stderr)
            }
        }
    }
    pages.append(PageSummary(
        index: pageIndex + 1,
        width: Double(rect.width),
        height: Double(rect.height),
        textCharacters: text.count,
        selectedBounds: selectionBounds,
        imageFile: filename
    ))
}
let report = DocumentSummary(
    pageCount: document.pageCount,
    pages: pages,
    text: texts.joined(separator: "\n"),
    blankPages: blankPages,
    thumbnailPages: rendered
)
let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
do {
    let data = try encoder.encode(report)
    FileHandle.standardOutput.write(data)
} catch {
    fail("JSON output failed: \(error)")
}
