// Prints the text lines of a screenshot (Apple Vision OCR), so run.sh can pull the frame probe's
// report and the loaded-message count out of the screenshots: Maestro cannot read this build's labels.
//   swift .maestro/perf/read-screenshot.swift perf-before-1.png
import AppKit
import Vision

guard CommandLine.arguments.count > 1,
      let image = NSImage(contentsOfFile: CommandLine.arguments[1]),
      let cgImage = image.cgImage(forProposedRect: nil, context: nil, hints: nil)
else {
    FileHandle.standardError.write("usage: read-screenshot.swift <png>\n".data(using: .utf8)!)
    exit(1)
}

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
try VNImageRequestHandler(cgImage: cgImage).perform([request])
// Top to bottom; Vision's y axis points up.
let observations = (request.results ?? []).sorted { $0.boundingBox.minY > $1.boundingBox.minY }
for observation in observations {
    if let text = observation.topCandidates(1).first?.string { print(text) }
}
