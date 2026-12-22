Pod::Spec.new do |s|
  s.name           = 'ReadingOcr'
  s.version        = '1.0.0'
  s.summary        = 'On-device Korean OCR (Google ML Kit) for book cover recognition'
  s.description    = 'Local Expo module that recognizes Korean text on book cover photos entirely on-device using Google ML Kit.'
  s.license        = 'MIT'
  s.author         = 'neep305'
  s.homepage       = 'https://example.com/reading-quest-app'
  s.platform       = :ios, '15.5'
  s.swift_version  = '5.4'
  s.source         = { git: 'https://example.com/reading-quest-app.git', tag: s.version.to_s }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # Google ML Kit 온디바이스 한국어 텍스트 인식 (한국어 + 라틴 문자)
  s.dependency 'GoogleMLKit/TextRecognitionKorean'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,swift}"
end
