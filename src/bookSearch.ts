import type { BookCandidate } from './types';

/**
 * 도서 검색 어댑터.
 *
 * 1차: Google Books (키 없이도 동작, EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY를 넣으면
 *   본인 프로젝트 쿼터로 호출되어 안정적이다) + Open Library 보조
 * 2차(앱 등록 후): 카카오 책 검색 / 네이버 책 검색
 *   - app.config.js 의 extra 또는 환경변수로 키를 넣으면 활성화된다.
 *     EXPO_PUBLIC_KAKAO_REST_API_KEY, EXPO_PUBLIC_NAVER_CLIENT_ID/SECRET
 *   - 주의: EXPO_PUBLIC_ 키는 앱 번들에 포함되므로, 상용 서비스에서는
 *     자체 프록시 서버를 거치는 구성을 권장한다(README 참고).
 *
 * 개인정보: 책 표지 사진 자체는 외부로 전송하지 않는다(OCR은 기기 안에서 수행).
 * 검색어(OCR로 읽은 제목 후보 또는 ISBN)만 선택된 도서 검색 API로 전송된다.
 */

export interface BookSearchKeys {
  googleBooksApiKey?: string;
  kakaoRestApiKey?: string;
  naverClientId?: string;
  naverClientSecret?: string;
}

export type FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

const defaultFetch: FetchLike = (url, init) => fetch(url, init) as ReturnType<FetchLike>;

// ---------- ISBN ----------

/** 바코드/입력 문자열에서 ISBN-13 또는 ISBN-10을 정규화한다. 유효하지 않으면 null. */
export function normalizeIsbn(raw: string): string | null {
  const cleaned = raw.replace(/[^0-9Xx]/g, '').toUpperCase();
  if (cleaned.length === 13 && /^\d{13}$/.test(cleaned)) {
    // ISBN-13 체크디지트 검증 (978/979 접두가 아니어도 EAN-13 규칙으로 검증)
    let sum = 0;
    for (let i = 0; i < 12; i += 1) sum += Number(cleaned[i]) * (i % 2 === 0 ? 1 : 3);
    const check = (10 - (sum % 10)) % 10;
    return check === Number(cleaned[12]) ? cleaned : null;
  }
  if (cleaned.length === 10 && /^\d{9}[0-9X]$/.test(cleaned)) {
    let sum = 0;
    for (let i = 0; i < 10; i += 1) {
      const v = cleaned[i] === 'X' ? 10 : Number(cleaned[i]);
      sum += v * (10 - i);
    }
    return sum % 11 === 0 ? cleaned : null;
  }
  return null;
}

/** 바코드 스캔 결과에서 ISBN을 뽑는다. EAN-13 도서 바코드(978/979)만 ISBN으로 인정한다. */
export function isbnFromBarcode(data: string): string | null {
  const isbn = normalizeIsbn(data);
  if (!isbn) return null;
  if (isbn.length === 13 && !isbn.startsWith('978') && !isbn.startsWith('979')) return null;
  return isbn;
}

// ---------- OCR 텍스트 → 검색어 ----------

const NOISE_PATTERNS = [
  /^(isbn|www\.|http)/i,
  /출판사|펴낸곳|정가|가격|원$|쪽$|페이지/,
  /^\d+$/,
];

/**
 * 표지 사진 OCR 결과(줄 단위)에서 제목일 가능성이 높은 줄을 골라 검색어를 만든다.
 * - 너무 짧거나 숫자/안내 문구인 줄 제외
 * - 긴 줄을 우선하되 원래 순서를 유지해 최대 2줄 결합
 */
export function queryFromOcrLines(lines: string[]): string {
  const cleaned = lines
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 2 && l.length <= 60)
    .filter((l) => !NOISE_PATTERNS.some((p) => p.test(l)))
    .filter((l) => /[가-힣a-zA-Z]/.test(l));
  if (cleaned.length === 0) return '';
  const sorted = [...cleaned].sort((a, b) => b.length - a.length);
  const picked = sorted.slice(0, 2);
  // 원래 등장 순서로 다시 정렬해 제목+부제 흐름 유지
  picked.sort((a, b) => cleaned.indexOf(a) - cleaned.indexOf(b));
  return picked.join(' ').slice(0, 80).trim();
}

// ---------- 제공자별 응답 파싱 (순수 함수, 테스트 대상) ----------

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
}
function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function asString(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}
function asNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
}
function httpsUrl(url?: string): string | undefined {
  if (!url) return undefined;
  return url.startsWith('http://') ? `https://${url.slice('http://'.length)}` : url;
}

/** Google Books 표지 URL을 더 큰 이미지로 바꾼다(zoom=1 → zoom=2, 말린 모서리 효과 제거). */
export function googleCoverUrl(url?: string): string | undefined {
  const https = httpsUrl(url);
  if (!https) return undefined;
  return https.replace(/([?&])zoom=\d+/, '$1zoom=2').replace(/([?&])edge=curl&?/, '$1').replace(/[?&]$/, '');
}

/** Google Books 검색 URL. 한국어 검색어는 한국어 결과로 제한하고, 키가 있으면 붙인다. */
export function googleBooksUrl(query: string, apiKey?: string, maxResults = 10): string {
  const params = new URLSearchParams({
    q: query,
    maxResults: String(maxResults),
    printType: 'books',
    orderBy: 'relevance',
    country: 'KR',
  });
  if (/[가-힣]/.test(query)) params.set('langRestrict', 'ko');
  if (apiKey) params.set('key', apiKey);
  return `https://www.googleapis.com/books/v1/volumes?${params.toString()}`;
}

export function parseGoogleBooks(json: unknown): BookCandidate[] {
  return asArray(asRecord(json).items).flatMap((item) => {
    const info = asRecord(asRecord(item).volumeInfo);
    const title = asString(info.title);
    if (!title) return [];
    const identifiers = asArray(info.industryIdentifiers).map(asRecord);
    const isbn13 = identifiers.find((i) => i.type === 'ISBN_13');
    const isbn10 = identifiers.find((i) => i.type === 'ISBN_10');
    const imageLinks = asRecord(info.imageLinks);
    return [
      {
        source: 'google' as const,
        title,
        author: asArray(info.authors).filter((a): a is string => typeof a === 'string').join(', ') || undefined,
        publisher: asString(info.publisher),
        isbn: asString(isbn13?.identifier) ?? asString(isbn10?.identifier),
        totalPages: asNumber(info.pageCount),
        coverUrl: googleCoverUrl(asString(imageLinks.thumbnail) ?? asString(imageLinks.smallThumbnail)),
        publishedDate: asString(info.publishedDate),
      },
    ];
  });
}

export function parseOpenLibrary(json: unknown): BookCandidate[] {
  return asArray(asRecord(json).docs).flatMap((docRaw) => {
    const doc = asRecord(docRaw);
    const title = asString(doc.title);
    if (!title) return [];
    const isbnList = asArray(doc.isbn).filter((v): v is string => typeof v === 'string');
    const coverId = asNumber(doc.cover_i);
    return [
      {
        source: 'openlibrary' as const,
        title,
        author: asArray(doc.author_name).filter((a): a is string => typeof a === 'string').join(', ') || undefined,
        publisher: asArray(doc.publisher).find((p): p is string => typeof p === 'string'),
        isbn: isbnList.find((i) => i.length === 13) ?? isbnList[0],
        totalPages: asNumber(doc.number_of_pages_median),
        coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : undefined,
        publishedDate: asNumber(doc.first_publish_year)?.toString(),
      },
    ];
  });
}

export function parseKakaoBooks(json: unknown): BookCandidate[] {
  return asArray(asRecord(json).documents).flatMap((docRaw) => {
    const doc = asRecord(docRaw);
    const title = asString(doc.title);
    if (!title) return [];
    // 카카오 isbn 필드는 "ISBN10 ISBN13" 형태일 수 있다.
    const isbnParts = (asString(doc.isbn) ?? '').split(/\s+/).filter(Boolean);
    return [
      {
        source: 'kakao' as const,
        title,
        author: asArray(doc.authors).filter((a): a is string => typeof a === 'string').join(', ') || undefined,
        publisher: asString(doc.publisher),
        isbn: isbnParts.find((i) => i.length === 13) ?? isbnParts[0],
        coverUrl: httpsUrl(asString(doc.thumbnail)),
        publishedDate: asString(doc.datetime)?.slice(0, 10),
      },
    ];
  });
}

function stripHtml(s?: string): string | undefined {
  return s?.replace(/<[^>]*>/g, '').trim() || undefined;
}

export function parseNaverBooks(json: unknown): BookCandidate[] {
  return asArray(asRecord(json).items).flatMap((itemRaw) => {
    const item = asRecord(itemRaw);
    const title = stripHtml(asString(item.title));
    if (!title) return [];
    const isbnParts = (asString(item.isbn) ?? '').split(/\s+/).filter(Boolean);
    return [
      {
        source: 'naver' as const,
        title,
        author: stripHtml(asString(item.author)),
        publisher: stripHtml(asString(item.publisher)),
        isbn: isbnParts.find((i) => i.length === 13) ?? isbnParts[0],
        coverUrl: httpsUrl(asString(item.image)),
        publishedDate: asString(item.pubdate),
      },
    ];
  });
}

// ---------- 후보 병합/순위 ----------

/** ISBN 또는 제목+저자 기준으로 중복을 제거하고, 표지·메타데이터가 풍부한 후보를 앞에 둔다. */
export function mergeCandidates(candidates: BookCandidate[], query: string, limit = 10): BookCandidate[] {
  const byKey = new Map<string, BookCandidate>();
  for (const c of candidates) {
    const key = c.isbn ? `isbn:${c.isbn}` : `title:${c.title.toLowerCase()}|${(c.author ?? '').toLowerCase()}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, c);
    } else {
      // 빈 필드를 다른 제공자 정보로 채운다.
      byKey.set(key, {
        ...existing,
        author: existing.author ?? c.author,
        publisher: existing.publisher ?? c.publisher,
        isbn: existing.isbn ?? c.isbn,
        totalPages: existing.totalPages ?? c.totalPages,
        coverUrl: existing.coverUrl ?? c.coverUrl,
        publishedDate: existing.publishedDate ?? c.publishedDate,
      });
    }
  }
  const q = query.trim().toLowerCase();
  const score = (c: BookCandidate) => {
    let s = 0;
    if (c.coverUrl) s += 4;
    if (c.isbn) s += 2;
    if (c.author) s += 1;
    if (c.totalPages) s += 1;
    if (q && c.title.toLowerCase() === q) s += 6;
    else if (q && c.title.toLowerCase().includes(q)) s += 3;
    // 한국 도서 정확도가 높은 제공자를 약간 우대 (1차 Google, 앱 등록 후 카카오/네이버)
    if (c.source === 'kakao' || c.source === 'naver') s += 1;
    else if (c.source === 'google') s += 0.5;
    return s;
  };
  return [...byKey.values()].sort((a, b) => score(b) - score(a)).slice(0, limit);
}

// ---------- 검색 실행 ----------

export interface SearchOptions {
  keys?: BookSearchKeys;
  fetchFn?: FetchLike;
  limit?: number;
}

async function safeJson(fetchFn: FetchLike, url: string, headers?: Record<string, string>): Promise<unknown | null> {
  try {
    const res = await fetchFn(url, headers ? { headers } : undefined);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** 제목/검색어로 도서 후보를 찾는다. 일부 제공자가 실패해도 나머지로 계속 진행한다. */
export async function searchBooksByQuery(query: string, options: SearchOptions = {}): Promise<BookCandidate[]> {
  const q = query.trim();
  if (!q) return [];
  const fetchFn = options.fetchFn ?? defaultFetch;
  const keys = options.keys ?? {};
  const tasks: Promise<BookCandidate[]>[] = [
    // Google Books 1차: 제목 일치(intitle) 검색과 일반 검색을 함께 돌려 후보를 합친다.
    // OCR 검색어에 저자/부제가 섞여 있어도 일반 검색이, 제목만 정확해도 intitle이 잡는다.
    safeJson(fetchFn, googleBooksUrl(`intitle:${q}`, keys.googleBooksApiKey, 10)).then((j) =>
      j ? parseGoogleBooks(j) : [],
    ),
    safeJson(fetchFn, googleBooksUrl(q, keys.googleBooksApiKey, 10)).then((j) => (j ? parseGoogleBooks(j) : [])),
    safeJson(
      fetchFn,
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=10&fields=title,author_name,publisher,isbn,cover_i,number_of_pages_median,first_publish_year`,
    ).then((j) => (j ? parseOpenLibrary(j) : [])),
  ];
  if (keys.kakaoRestApiKey) {
    tasks.push(
      safeJson(fetchFn, `https://dapi.kakao.com/v3/search/book?query=${encodeURIComponent(q)}&size=10`, {
        Authorization: `KakaoAK ${keys.kakaoRestApiKey}`,
      }).then((j) => (j ? parseKakaoBooks(j) : [])),
    );
  }
  if (keys.naverClientId && keys.naverClientSecret) {
    tasks.push(
      safeJson(fetchFn, `https://openapi.naver.com/v1/search/book.json?query=${encodeURIComponent(q)}&display=10`, {
        'X-Naver-Client-Id': keys.naverClientId,
        'X-Naver-Client-Secret': keys.naverClientSecret,
      }).then((j) => (j ? parseNaverBooks(j) : [])),
    );
  }
  const results = await Promise.all(tasks);
  return mergeCandidates(results.flat(), q, options.limit ?? 10);
}

/** ISBN으로 도서 후보를 찾는다(바코드 스캔 경로). */
export async function searchBooksByIsbn(isbnRaw: string, options: SearchOptions = {}): Promise<BookCandidate[]> {
  const isbn = normalizeIsbn(isbnRaw);
  if (!isbn) return [];
  const fetchFn = options.fetchFn ?? defaultFetch;
  const keys = options.keys ?? {};
  const tasks: Promise<BookCandidate[]>[] = [
    safeJson(fetchFn, googleBooksUrl(`isbn:${isbn}`, keys.googleBooksApiKey, 5)).then((j) =>
      j ? parseGoogleBooks(j) : [],
    ),
    safeJson(
      fetchFn,
      `https://openlibrary.org/search.json?q=isbn:${isbn}&limit=5&fields=title,author_name,publisher,isbn,cover_i,number_of_pages_median,first_publish_year`,
    ).then((j) => (j ? parseOpenLibrary(j) : [])),
  ];
  if (keys.kakaoRestApiKey) {
    tasks.push(
      safeJson(fetchFn, `https://dapi.kakao.com/v3/search/book?target=isbn&query=${isbn}`, {
        Authorization: `KakaoAK ${keys.kakaoRestApiKey}`,
      }).then((j) => (j ? parseKakaoBooks(j) : [])),
    );
  }
  if (keys.naverClientId && keys.naverClientSecret) {
    tasks.push(
      safeJson(fetchFn, `https://openapi.naver.com/v1/search/book_adv.json?d_isbn=${isbn}`, {
        'X-Naver-Client-Id': keys.naverClientId,
        'X-Naver-Client-Secret': keys.naverClientSecret,
      }).then((j) => (j ? parseNaverBooks(j) : [])),
    );
  }
  const results = await Promise.all(tasks);
  const merged = mergeCandidates(results.flat(), '', options.limit ?? 10);
  // ISBN이 정확히 일치하는 후보를 맨 앞으로
  return merged.sort((a, b) => Number(b.isbn === isbn) - Number(a.isbn === isbn));
}

/** 선택한 후보를 기록 폼 초안에 적용한다. 사용자가 이미 입력한 값은 덮어쓰지 않는다(제목 제외). */
export interface LogDraftLike {
  title: string;
  author?: string;
  publisher?: string;
  isbn?: string;
  totalPages?: number;
  coverUrl?: string;
}

export function applyCandidate<T extends LogDraftLike>(draft: T, candidate: BookCandidate): T {
  return {
    ...draft,
    title: candidate.title,
    author: draft.author?.trim() ? draft.author : candidate.author,
    publisher: draft.publisher?.trim() ? draft.publisher : candidate.publisher,
    isbn: candidate.isbn ?? draft.isbn,
    totalPages: candidate.totalPages ?? draft.totalPages,
    coverUrl: candidate.coverUrl ?? draft.coverUrl,
  };
}
