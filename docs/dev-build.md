# Expo 개발 빌드 가이드 (실기기 테스트)

표지 OCR(ML Kit 온디바이스 한국어)과 바코드 스캔은 네이티브 모듈이라
Expo Go에서는 동작하지 않습니다. EAS 개발 빌드(development build)를
실기기에 설치해야 확인할 수 있습니다. **Android부터 하는 것을 권장합니다**
(스토어 개발자 계정 없이 APK를 바로 설치할 수 있음).

## 0. 준비물

- Expo 계정 (없으면 expo.dev에서 무료 가입)
- PC에 Node.js, 이 저장소 클론
- Android 실기기 (카메라 있는 폰)
- Google Books API 키 (발급 완료 상태, 값은 본인만 보관)

## 1. 프로젝트 준비 (PC)

```bash
git clone https://github.com/neep305/reading-quest-app.git
cd reading-quest-app
npm install
pip install pillow && python3 scripts/generate-assets.py   # 아이콘 PNG 복원 (최초 1회)
npm run typecheck && npm test                              # 정상인지 먼저 확인
```

로컬 `.env` 파일도 만들어 두세요 (git에 올라가지 않습니다):

```text
EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY=발급받은키
```

## 2. EAS 프로젝트 연결 (최초 1회)

```bash
npm install -g eas-cli
eas login        # Expo 계정으로 로그인
eas init         # EAS 프로젝트 생성. app.config.js extra에 projectId가 연결됨
```

`eas init`이 `app.config.js`를 수정하면 그 변경을 커밋/푸시해 두세요.
(projectId는 비밀이 아닙니다.)

## 3. Google Books 키를 EAS 환경변수로 등록

EAS 클라우드 빌드는 로컬 `.env`를 읽지 않으므로, 키를 EAS 환경변수로
등록해야 빌드된 앱에서 Google Books 검색이 키를 사용합니다.
값은 명령 실행 중 직접 입력하세요. **키를 저장소 파일이나 채팅에 넣지 마세요.**

```bash
eas env:create --environment development \
  --name EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY --visibility sensitive
# 프롬프트에 키 값을 붙여 넣기
eas env:list --environment development   # 등록됐는지 이름만 확인
```

나중에 preview/production 빌드에도 같은 키가 필요하면
`--environment preview`, `--environment production`으로 각각 등록하세요.

## 4. Android 개발 빌드

```bash
npm run build:dev:android
# = eas build --profile development --platform android
```

- 처음 빌드하면 Android 키스토어를 EAS가 만들지 물어봅니다. **Generate new keystore**를 선택하세요 (EAS가 보관).
- 빌드는 클라우드에서 진행되고, 끝나면 설치 링크와 QR 코드가 나옵니다.
- 폰으로 QR을 찍거나 링크를 열어 APK를 설치하세요. "출처를 알 수 없는 앱" 설치 허용이 필요할 수 있습니다.

## 5. 개발 서버 연결하고 테스트

PC에서 개발 서버를 켜고, 폰의 개발 빌드 앱으로 접속합니다.
같은 Wi-Fi가 아니면 `--tunnel`을 붙이세요.

```bash
npm run start:dev            # = expo start --dev-client
# 다른 네트워크면: npx expo start --dev-client --tunnel
```

### 실기기 테스트 체크리스트

- [ ] 앱이 열리고 홈/기록/책장/통계/보상/설정 탭 이동
- [ ] 기록 화면에서 **표지 촬영** → 한국어 제목 OCR → Google Books 후보 표시
- [ ] 후보 선택 시 실제 표지·저자·출판사·ISBN이 채워지고, 저장하면 책장에 표지 카드 표시
- [ ] **바코드 스캔**으로 뒷표지 ISBN 인식 → 정확한 책 후보
- [ ] 제목 직접 검색으로 후보 표시 (Google Books 키 동작 확인)
- [ ] 사진 선택(갤러리)으로 표지 등록
- [ ] 카메라/사진 권한 문구가 한국어로 표시
- [ ] 기록 저장 시 XP·스티커·뱃지 축하 화면, 통계 그래프 반영
- [ ] 앱을 껐다 켜도 기록 유지 (로컬 저장)

## 6. iOS 개발 빌드 (선택)

iOS 실기기 빌드는 Apple 개발자 계정(연 99 USD)이 있어야 서명할 수 있습니다.

```bash
npm run build:dev:ios
# = eas build --profile development-ios-device --platform ios
```

Mac이 있으면 시뮬레이터용 프로필(`development`, ios.simulator=true)로
`eas build --profile development --platform ios`도 가능합니다.
단, 시뮬레이터에서는 카메라 촬영/바코드 테스트가 제한됩니다.

## 문제 해결

- **네이티브 컴파일 오류**: 로컬 OCR 모듈(`modules/reading-ocr`)은 아직
  네이티브 컴파일 검증 전입니다. 첫 빌드에서 오류가 나면 EAS 빌드 로그의
  실패 단계와 오류 메시지를 확인하세요. 로그 링크를 공유하면 원인 분석을 도울 수 있습니다.
- **검색 결과가 없음/429**: EAS 환경변수에 키가 등록됐는지, 키 제한이
  Books API만 허용 + 애플리케이션 제한 없음인지 확인하세요.
- **개발 서버 접속 안 됨**: PC와 폰이 같은 Wi-Fi인지 확인하고, 아니면 `--tunnel` 사용.
- **아이콘 없음 오류**: `python3 scripts/generate-assets.py`로 PNG 자산을 먼저 복원하세요.
