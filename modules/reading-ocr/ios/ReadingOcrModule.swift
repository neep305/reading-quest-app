import ExpoModulesCore
import MLKitCommon
import MLKitTextRecognition
import MLKitTextRecognitionKorean
import UIKit

public class ReadingOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ReadingOcr")

    AsyncFunction("recognizeText") { (imagePath: String, promise: Promise) in
      guard let image = Self.loadImage(from: imagePath) else {
        promise.reject(
          NSError(
            domain: "ReadingOcr",
            code: 1,
            userInfo: [NSLocalizedDescriptionKey: "이미지를 불러오지 못했습니다."]
          )
        )
        return
      }

      let options = KoreanTextRecognizerOptions()
      let recognizer = TextRecognizer.textRecognizer(options: options)
      let visionImage = VisionImage(image: image)
      visionImage.orientation = image.imageOrientation

      recognizer.process(visionImage) { result, error in
        if let error = error {
          promise.reject(
            NSError(
              domain: "ReadingOcr",
              code: 2,
              userInfo: [NSLocalizedDescriptionKey: error.localizedDescription]
            )
          )
          return
        }
        guard let result = result else {
          promise.resolve(["text": "", "lines": [String]()])
          return
        }
        let lines = result.blocks.flatMap { block in block.lines.map { line in line.text } }
        promise.resolve(["text": result.text, "lines": lines])
      }
    }
  }

  private static func loadImage(from path: String) -> UIImage? {
    if let url = URL(string: path), url.isFileURL {
      return UIImage(contentsOfFile: url.path)
    }
    return UIImage(contentsOfFile: path)
  }
}
