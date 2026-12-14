import Foundation
import AppKit
import PDFKit

guard CommandLine.arguments.count == 3 else {
    fatalError("Usage: swift qa_pdf_visual.swift FILE.pdf OUTPUT_DIR")
}
let input = URL(fileURLWithPath: CommandLine.arguments[1])
let output = URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
guard let doc = PDFDocument(url: input) else { fatalError("Cannot load PDF") }
print("PDF pages: \(doc.pageCount)")
for index in 0..<doc.pageCount {
    guard let page = doc.page(at: index) else { continue }
    let box = page.bounds(for: .mediaBox)
    let content = doc.selectionForEntireDocument?.bounds(for: page) ?? .zero
    let text = page.string ?? ""
    let thumbnail = page.thumbnail(of: NSSize(width: 1190, height: 1684), for: .mediaBox)
    guard let tiff = thumbnail.tiffRepresentation,
          let bitmap = NSBitmapImageRep(data: tiff),
          let png = bitmap.representation(using: .png, properties: [:]) else {
        fatalError("Cannot rasterize PDF page \(index + 1)")
    }
    let dest = output.appendingPathComponent(String(format: "pdf-page-%02d.png", index + 1))
    try png.write(to: dest)
    print("Page \(index + 1): paper \(Int(box.width))×\(Int(box.height)) pt, text \(text.count) chars, text rect \(Int(content.minX)),\(Int(content.minY))→\(Int(content.maxX)),\(Int(content.maxY)); image: \(dest.lastPathComponent)")
}
