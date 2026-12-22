# 독서 퀘스트 프로젝트 메모

- Expo SDK 58 / React Native / TypeScript. UI는 `App.tsx`, 순수 로직은 `src/logic.ts`,
  도서 검색은 `src/bookSearch.ts`, 로컬 저장은 `src/storage.ts`.
- 표지 OCR은 로컬 네이티브 모듈 `modules/reading-ocr`(ML Kit 온디바이스 한국어).
  사진은 외부로 전송하지 않는다. 검색어(ISBN/제목 후보)만 도서 검색 API로 전송된다.
- 데이터는 AsyncStorage 로컬 저장만. 계정/광고/분석 SDK를 추가하지 않는다(아동 대상 정책).
- 변경 후 `npm run typecheck`와 `npm test`를 통과시킬 것.
- 네이티브 폴더(android/ios)는 prebuild 생성물이라 저장소에 넣지 않는다.
