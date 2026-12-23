# 독서 퀘스트 (Reading Quest)

아이의 독서 습관을 게임처럼 길러주는 Expo(React Native + TypeScript) 앱입니다.
책을 기록하면 XP·레벨업·스티커·뱃지를 모으고, 읽은 책 수와 독서 통계를 인포그래픽으로 보여줍니다.
**표지 사진을 찍거나 뒷표지 바코드를 스캔하면 실제 책 표지와 메타데이터를 찾아 등록**할 수 있습니다.

- 기록은 빈 상태로 시작합니다. 아이 이름·나이는 임의로 넣지 않았고, 이름은 설정에서 입력할 수 있습니다.
- 독서 기록과 설정은 **기기 로컬(AsyncStorage)에만** 저장됩니다. 계정·광고·분석 SDK가 없습니다.
- 오프라인에서도 기록·통계·보상이 모두 동작합니다. 인터넷은 책 검색/표지 불러오기에만 쓰입니다.

## 핵심 기능

| 영역 | 기능 |
|---|---|
| 기록 | 제목, 장르, 읽은 페이지, 시간(분), 별점, 한 줄 소감, 완독 여부, 날짜, 저자/출판사/ISBN/전체 페이지. 수정·삭제 가능 |
| 표지 찾기 | ① 표지 사진 촬영/선택 → 기기 내 OCR(한국어)로 제목 추출 → 도서 검색 후보 제시 ② 뒷표지 ISBN 바코드 스캔 → ISBN 조회(가장 정확) ③ 제목 직접 검색. 후보를 선택하면 실제 표지·저자·출판사·ISBN·페이지 수가 등록됨. 실패 시 찍은 사진을 표지로 쓰거나 수동 입력으로 이어짐 |
| 게임 요소 | XP(기본 10 + 시간·페이지 각 최대 60 + 완독 50 + 소감 10 + 별점×2), 레벨 10단계(새싹 독서가 → 전설의 독서가), 스티커 16종, 뱃지 20종, 기록 시 축하 화면, 오늘의 퀘스트 3개, 연속 독서일 |
| 통계 | 완독 권수, 총 페이지/시간, 오늘·주간 목표 달성률, 최근 7일 그래프, 장르 비율 도넛, 월별 완독, 독서 달력 |
| 책장 | 실제 표지 카드, 검색, 장르/완독 필터, 기록 상세 |
| 설정 | 아이 이름, 하루 목표(분), 주간 완독 목표(권), 데이터 초기화, 개인정보 안내 |

## 표지 사진 인식이 동작하는 방식 (중요)

- **사진은 외부로 전송되지 않습니다.** 표지 글자 인식(OCR)은 로컬 Expo 네이티브 모듈
  `modules/reading-ocr`의 Google ML Kit **온디바이스 한국어 인식**으로 수행됩니다.
- 외부로 나가는 것은 **검색어뿐**입니다: OCR로 읽은 제목 후보 또는 ISBN이 도서 검색 API로 전송되고,
  선택한 후보의 표지 이미지를 불러옵니다. 이 과정에서 일반적인 네트워크 요청과 마찬가지로
  기기의 IP 주소가 해당 서비스에 전달됩니다.
- 도서 검색 제공자:
  - 1차: Google Books(제목 일치 검색 + 일반 검색, 한국어 결과 제한) + Open Library 보조.
    키 없이도 동작하지만, Google Cloud Console에서 프로젝트를 만들고 Books API를
    사용 설정한 뒤 API 키를 발급해 `.env`의 `EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY`에 넣으면
    본인 프로젝트 쿼터로 호출되어 안정적입니다. 키 제한은 API 제한에서 Books API만
    허용하세요. 애플리케이션 제한은 지금 단계에서는 '없음'으로 두세요 — 하나의 키를
    Android/iOS 양쪽 REST 호출에 공용으로 쓰기 때문에 한쪽 플랫폼으로 제한하면 다른 쪽이 막힙니다.
    공개 서비스로 키울 때는 플랫폼별 키 분리나 프록시 서버를 검토하세요.
  - 2차(앱 등록 후): 카카오 책 검색, 네이버 책 검색 — 한국 도서 정확도가 높아집니다.
    `.env.example`을 참고해 `EXPO_PUBLIC_KAKAO_REST_API_KEY`,
    `EXPO_PUBLIC_NAVER_CLIENT_ID`, `EXPO_PUBLIC_NAVER_CLIENT_SECRET`를 넣으면 활성화됩니다.
  - ⚠️ `EXPO_PUBLIC_` 키는 앱 번들에 포함되어 추출될 수 있습니다. 가족용/테스트 단계에서는 괜찮지만,
    공개 서비스로 키울 때는 자체 프록시 서버를 거쳐 호출하는 구성을 권장합니다.
- 네이티브 모듈(ML Kit OCR, 카메라)이 필요하므로 **Expo Go에서는 표지 OCR과 바코드 스캔이 동작하지 않습니다.**
  아래 EAS 개발 빌드(development build)로 실행하세요. Expo Go에서도 나머지 기능과 제목 검색,
  사진 표지 등록은 동작하고, OCR 실패 시 수동 입력으로 자연스럽게 이어집니다.

## 실행 방법

```bash
npm install

# 아이콘/스플래시 PNG 자산 복원 (저장소에는 생성 스크립트만 포함됨, 최초 1회)
pip install pillow && python3 scripts/generate-assets.py

# 타입체크 / 단위 테스트 (XP·레벨·스티커·뱃지·통계·도서 검색/후보 선택, 네트워크는 목)
npm run typecheck
npm test

# JS 번들 검증
npm run export

# 개발 서버 (Expo Go: OCR/바코드 제외 동작)
npm start
```

### EAS 개발 빌드로 실기기 테스트 (OCR·바코드 포함)

자세한 단계별 안내(Expo 계정, EAS 환경변수에 Google Books 키 등록, 설치, 테스트
체크리스트, 문제 해결)는 [`docs/dev-build.md`](docs/dev-build.md)를 보세요. 요약:

```bash
npm install -g eas-cli   # 또는 npx eas-cli@latest
eas login                # Expo 계정 로그인 (없으면 expo.dev에서 가입)
eas init                 # EAS 프로젝트 생성, projectId가 app.config.js extra에 연결됨
# Google Books 키를 EAS 개발 환경변수로 등록 (값은 직접 입력, 저장소에 커밋 금지)
eas env:create --environment development --name EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY --visibility sensitive
npm run build:dev:android   # Android 개발 빌드 (APK, 내부 배포)
# 빌드 완료 링크/QR로 폰에 설치한 뒤:
npm run start:dev
```

> 로컬 네이티브 모듈(`modules/reading-ocr`)은 이 저장소에서 네이티브 컴파일(Android/iOS)까지
> 검증하지 못했습니다. 첫 EAS 개발 빌드에서 컴파일 오류가 나면 로그를 확인해 주세요.
> JS 번들링, 타입체크, 단위 테스트, prebuild(네이티브 프로젝트 생성·권한·모듈 autolinking)는 검증했습니다.

## 스토어 빌드/제출

```bash
# 프로덕션 빌드 (Android AAB / iOS IPA)
eas build --profile production --platform android
eas build --profile production --platform ios

# 제출 (eas.json의 REPLACE_WITH_* 값을 본인 계정 정보로 교체한 뒤)
eas submit --profile production --platform android
eas submit --profile production --platform ios
```

- `app.config.js`의 `bundleIdentifier`/`package`는 `com.jason.readingquest`로 확정됐습니다.
  **한 번 제출한 뒤에는 바꿀 수 없으니 제출 전에 마지막으로 확인하세요.**
- Android 제출에는 Google Play 서비스 계정 키(`google-service-account.json`, git 제외됨)가 필요합니다.
- 전체 절차, 개발자 계정/수수료, 아동 대상 정책, 스크린샷 규격은
  [`docs/submission-checklist.md`](docs/submission-checklist.md)를 보세요.
- 개인정보처리방침 초안: [`docs/privacy-policy.md`](docs/privacy-policy.md) (공개 URL로 게시 필요)
- 한국어 스토어 등록 문구 초안: [`docs/store-listing-ko.md`](docs/store-listing-ko.md)

## 프로젝트 구조

```
App.tsx                  # 전체 UI (홈/기록/책장/통계/보상/설정, 표지 찾기, 바코드 스캐너)
src/logic.ts             # XP·레벨·스티커·뱃지·퀘스트·통계 순수 로직
src/bookSearch.ts        # 도서 검색 어댑터 (Google/OpenLibrary/카카오/네이버), ISBN·OCR 검색어 처리
src/ocr.ts               # 표지 OCR 진입점
src/storage.ts           # AsyncStorage 로컬 저장
src/config.ts            # 선택적 검색 API 키 주입
src/types.ts             # 타입/장르
modules/reading-ocr/     # 로컬 Expo 네이티브 모듈: ML Kit 온디바이스 한국어 OCR (Kotlin/Swift)
plugins/withNoMicrophone.js  # 마이크 권한 설명 제거 config plugin
__tests__/               # node:test 단위 테스트
assets/                  # 앱 아이콘, adaptive icon, splash
docs/                    # 개인정보처리방침, 스토어 문구, 제출 체크리스트
app.config.js / eas.json # Expo/EAS 설정
```

## 데이터/개인정보 요약

- 저장: 독서 기록, 설정, 선택한 표지 이미지 URL, 찍은 표지 사진의 로컬 URI — 전부 기기 안.
- 전송: 책 검색 시 검색어(ISBN/제목 후보)만 도서 검색 API로 전송. 사진·기록·이름은 전송하지 않음.
- 광고/분석/추적 SDK 없음. 계정 없음.
- 자세한 내용은 `docs/privacy-policy.md` 참고. 스토어 제출 전 실제 구현과 일치하는지 다시 확인하세요.
