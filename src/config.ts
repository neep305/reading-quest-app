import Constants from 'expo-constants';
import type { BookSearchKeys } from './bookSearch';

/**
 * 선택적 도서 검색 API 키.
 * app.config.js 의 extra 또는 EXPO_PUBLIC_* 환경변수로 주입한다.
 * 1차는 Google Books: 키가 없어도 동작하지만, 본인 Google Cloud 프로젝트에서
 * Books API 키를 발급해 넣으면 쿼터가 안정적이다.
 * 카카오/네이버는 앱 등록 후 키를 넣으면 활성화된다.
 */
export function getBookSearchKeys(): BookSearchKeys {
  const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  const pick = (extraKey: string, envValue: string | undefined): string | undefined => {
    const fromExtra = extra[extraKey];
    if (typeof fromExtra === 'string' && fromExtra.trim()) return fromExtra.trim();
    return envValue?.trim() ? envValue.trim() : undefined;
  };
  return {
    googleBooksApiKey: pick('googleBooksApiKey', process.env.EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY),
    kakaoRestApiKey: pick('kakaoRestApiKey', process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY),
    naverClientId: pick('naverClientId', process.env.EXPO_PUBLIC_NAVER_CLIENT_ID),
    naverClientSecret: pick('naverClientSecret', process.env.EXPO_PUBLIC_NAVER_CLIENT_SECRET),
  };
}
