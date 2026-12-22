package com.neep305.readingocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ReadingOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ReadingOcr")

    AsyncFunction("recognizeText") { imagePath: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject(CodedException("ERR_READING_OCR_CONTEXT", "React context is not available.", null))
        return@AsyncFunction
      }
      try {
        val image = InputImage.fromFilePath(context, Uri.parse(imagePath))
        val recognizer = TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
        recognizer.process(image)
          .addOnSuccessListener { visionText ->
            val lines = visionText.textBlocks.flatMap { block -> block.lines.map { line -> line.text } }
            promise.resolve(
              mapOf(
                "text" to visionText.text,
                "lines" to lines
              )
            )
            recognizer.close()
          }
          .addOnFailureListener { e ->
            promise.reject(CodedException("ERR_READING_OCR", e.message ?: "Text recognition failed.", e))
            recognizer.close()
          }
      } catch (e: Exception) {
        promise.reject(CodedException("ERR_READING_OCR", e.message ?: "Text recognition failed.", e))
      }
    }
  }
}
