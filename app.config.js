// Expo 앱 설정
// bundleIdentifier / package 는 임시값(com.neep305.readingquest)이다.
// 스토어에 처음 제출하기 전에 본인 소유 식별자로 확정해야 하며,
// 한 번 제출한 뒤에는 바꿀 수 없으니 제출 전 반드시 확인할 것 (README 참고).
module.exports = {
  expo: {
    name: '독서 퀘스트',
    slug: 'reading-quest-app',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    scheme: 'readingquest',
    userInterfaceStyle: 'light',
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#FFF8EC',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.neep305.readingquest',
      infoPlist: {
        NSCameraUsageDescription:
          '책 표지를 찍거나 뒷표지 바코드를 스캔해 실제 책 표지를 찾기 위해 카메라를 사용합니다.',
        NSPhotoLibraryUsageDescription:
          '책 표지 사진을 골라 실제 책 표지를 찾기 위해 사진에 접근합니다.',
      },
    },
    android: {
      package: 'com.neep305.readingquest',
      adaptiveIcon: {
        backgroundColor: '#6C4CF1',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      permissions: ['android.permission.CAMERA'],
      blockedPermissions: ['android.permission.RECORD_AUDIO'],
      predictiveBackGestureEnabled: false,
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: [
      // withInfoPlist 모드는 역순 실행되므로 마이크 제거 플러그인을 맨 앞에 둔다.
      './plugins/withNoMicrophone',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 220,
          resizeMode: 'contain',
          backgroundColor: '#FFF8EC',
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission:
            '책 표지 사진을 골라 실제 책 표지를 찾기 위해 사진에 접근합니다.',
          cameraPermission:
            '책 표지를 찍거나 뒷표지 바코드를 스캔해 실제 책 표지를 찾기 위해 카메라를 사용합니다.',
        },
      ],
      [
        'expo-camera',
        {
          cameraPermission:
            '책 표지를 찍거나 뒷표지 바코드를 스캔해 실제 책 표지를 찾기 위해 카메라를 사용합니다.',
          microphonePermission: false,
          recordAudioAndroid: false,
        },
      ],
    ],
    extra: {
      // 선택적 도서 검색 API 키. 비워 두면 Google Books/Open Library만 사용한다.
      // 환경변수 EXPO_PUBLIC_KAKAO_REST_API_KEY 등으로도 주입 가능.
      // 주의: EXPO_PUBLIC_ 키는 앱 번들에 포함된다. 상용 배포 시 프록시 서버 권장 (README 참고).
      kakaoRestApiKey: process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY ?? '',
      naverClientId: process.env.EXPO_PUBLIC_NAVER_CLIENT_ID ?? '',
      naverClientSecret: process.env.EXPO_PUBLIC_NAVER_CLIENT_SECRET ?? '',
      eas: {
        // `eas init` 실행 시 자동으로 채워진다.
        projectId: process.env.EAS_PROJECT_ID ?? '',
      },
    },
  },
};
