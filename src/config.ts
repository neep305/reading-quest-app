import Constants from 'expo-constants';
import type { BookSearchKeys } from './bookSearch';

/**
 * 선택적 도서 검색 API 키.
 * app.config.js 의 extra 또는 EXPO_PUBLIC_* 환경변수로 주입한다.
 * 키가 없어도 Google Books / Open Library 로 기본 검색이 동작한다.
 */
export function getBookSearchKeys(): BookSearchKeys {
  const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  const pick = (extraKey: string, envValue: string | undefined): string | undefined => {
    const fromExtra = extra[extraKey];
    if (typeof fromExtra === 'string' && fromExtra.trim()) return fromExtra.trim();
    return envValue?.trim() ? envValue.trim() : undefined;
  };
  return {
    kakaoRestApiKey: pick('kakaoRestApiKey', process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY),
    naverClientId: pick('naverClientId', process.env.EXPO_PUBLIC_NAVER_CLIENT_ID),
    naverClientSecret: pick('naverClientSecret', process.env.EXPO_PUBLIC_NAVER_CLIENT_SECRET),
  };
}
