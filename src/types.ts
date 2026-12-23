export const GENRES = [
  '동화·이야기',
  '과학·자연',
  '역사·인물',
  '만화·그래픽노블',
  '시·동요',
  '지식·교양',
  '외국어',
  '기타',
] as const;

export type Genre = (typeof GENRES)[number];

export interface ReadingLog {
  id: string;
  title: string;
  genre: Genre;
  /** 이번에 읽은 페이지 수 */
  pages: number;
  /** 이번에 읽은 시간(분) */
  minutes: number;
  /** 1~5, 0이면 미평가 */
  rating: number;
  note: string;
  finished: boolean;
  /** YYYY-MM-DD (기기 로컬 날짜) */
  date: string;
  author?: string;
  publisher?: string;
  isbn?: string;
  /** 책 전체 페이지 수 (도서 검색으로 가져온 경우) */
  totalPages?: number;
  /** 실제 책 표지 이미지 URL (도서 검색 후보에서 선택) */
  coverUrl?: string;
  /** 사용자가 찍은 표지 사진의 로컬 URI (후보를 못 찾았을 때 등) */
  coverPhotoUri?: string;
  createdAt: number;
}

export type Language = 'ko' | 'en';

export interface Settings {
  childName: string;
  dailyGoalMinutes: number;
  weeklyGoalBooks: number;
  language: Language;
}

export const DEFAULT_SETTINGS: Settings = {
  childName: '',
  dailyGoalMinutes: 15,
  weeklyGoalBooks: 3,
  language: 'ko',
};

export interface BookCandidate {
  source: 'google' | 'openlibrary' | 'kakao' | 'naver';
  title: string;
  author?: string;
  publisher?: string;
  isbn?: string;
  totalPages?: number;
  coverUrl?: string;
  publishedDate?: string;
}
