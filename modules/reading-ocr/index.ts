import { requireNativeModule } from 'expo';

export interface OcrResult {
  text: string;
  lines: string[];
}

interface ReadingOcrNativeModule {
  recognizeText: (imagePath: string) => Promise<OcrResult>;
}

let nativeModule: ReadingOcrNativeModule | null = null;

function getModule(): ReadingOcrNativeModule {
  if (!nativeModule) {
    // Expo Go에는 이 네이티브 모듈이 없어 여기서 예외가 발생한다.
    // 호출 쪽(src/ocr.ts)에서 잡아 수동 입력으로 이어진다.
    nativeModule = requireNativeModule<ReadingOcrNativeModule>('ReadingOcr');
  }
  return nativeModule;
}

/** 기기 안에서 한국어 표지 글자를 인식한다. 사진은 외부로 전송되지 않는다. */
export async function recognizeText(imagePath: string): Promise<OcrResult> {
  return getModule().recognizeText(imagePath);
}
