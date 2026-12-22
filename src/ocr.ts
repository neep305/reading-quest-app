import { recognizeText } from '../modules/reading-ocr';
import { queryFromOcrLines } from './bookSearch';

/**
 * 표지 사진 OCR — 로컬 Expo 모듈(modules/reading-ocr)의 Google ML Kit
 * 온디바이스 한국어 인식. 사진은 기기 밖으로 전송되지 않는다.
 *
 * 주의: 네이티브 모듈이 필요하므로 Expo Go에서는 동작하지 않고
 * EAS 개발 빌드(development build) 또는 스토어 빌드에서만 동작한다.
 * 모듈이 없으면 예외를 던지며, 호출 쪽에서 수동 입력으로 이어진다.
 */
export async function recognizeCoverQuery(imageUri: string): Promise<string> {
  const result = await recognizeText(imageUri);
  return queryFromOcrLines(result.lines.length > 0 ? result.lines : result.text.split('\n'));
}
