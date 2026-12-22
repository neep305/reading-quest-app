import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyCandidate,
  googleBooksUrl,
  googleCoverUrl,
  isbnFromBarcode,
  mergeCandidates,
  normalizeIsbn,
  parseGoogleBooks,
  parseKakaoBooks,
  parseNaverBooks,
  parseOpenLibrary,
  queryFromOcrLines,
  searchBooksByIsbn,
  searchBooksByQuery,
  type FetchLike,
} from '../src/bookSearch';
import type { BookCandidate } from '../src/types';

describe('ISBN 정규화/바코드', () => {
  it('유효한 ISBN-13 (어린 왕자 예시 ISBN)', () => {
    // 체크디지트가 맞는 ISBN-13
    assert.equal(normalizeIsbn('978-89-01-12345-9'), null); // 체크디지트 불일치면 거부
    assert.equal(normalizeIsbn('9780132350884'), '9780132350884');
  });
  it('ISBN-10 검증', () => {
    assert.equal(normalizeIsbn('0-13-235088-2'), '0132350882');
    assert.equal(normalizeIsbn('0132350883'), null);
  });
  it('바코드는 978/979 도서 바코드만 ISBN으로 인정', () => {
    assert.equal(isbnFromBarcode('9780132350884'), '9780132350884');
    // 일반 상품 EAN-13 (체크디지트 유효하지만 978 아님)
    assert.equal(isbnFromBarcode('8801234567893'), null);
    assert.equal(isbnFromBarcode('hello'), null);
  });
});

describe('OCR 텍스트에서 검색어 추출', () => {
  it('짧은 줄/안내 문구를 거르고 제목 후보를 결합', () => {
    const q = queryFromOcrLines(['어린 왕자', '생텍쥐페리', 'ISBN 978', '정가 12,000원', '출판사']);
    assert.ok(q.includes('어린 왕자'));
    assert.ok(!q.includes('ISBN'));
  });
  it('읽을 수 없으면 빈 문자열', () => {
    assert.equal(queryFromOcrLines(['123', '']), '');
  });
});

describe('제공자 응답 파싱', () => {
  it('Google Books', () => {
    const parsed = parseGoogleBooks({
      items: [{
        volumeInfo: {
          title: '어린 왕자', authors: ['생텍쥐페리'], publisher: '열린책들', pageCount: 136,
          publishedDate: '2015', imageLinks: { thumbnail: 'http://books.google.com/cover.jpg' },
          industryIdentifiers: [{ type: 'ISBN_13', identifier: '9788932917245' }],
        },
      }],
    });
    assert.equal(parsed[0].title, '어린 왕자');
    assert.equal(parsed[0].coverUrl, 'https://books.google.com/cover.jpg');
    assert.equal(parsed[0].totalPages, 136);
    assert.equal(parsed[0].isbn, '9788932917245');
  });
  it('Open Library', () => {
    const parsed = parseOpenLibrary({
      docs: [{ title: 'The Little Prince', author_name: ['Antoine de Saint-Exupéry'], cover_i: 123, isbn: ['9780156012195'], number_of_pages_median: 96 }],
    });
    assert.equal(parsed[0].coverUrl, 'https://covers.openlibrary.org/b/id/123-L.jpg');
    assert.equal(parsed[0].totalPages, 96);
  });
  it('카카오 (isbn 두 개 중 13자리 선택)', () => {
    const parsed = parseKakaoBooks({
      documents: [{ title: '어린 왕자', authors: ['생텍쥐페리'], publisher: '열린책들', isbn: '8932917243 9788932917245', thumbnail: 'https://img/cover.jpg', datetime: '2015-01-01T00:00:00.000+09:00' }],
    });
    assert.equal(parsed[0].isbn, '9788932917245');
    assert.equal(parsed[0].publishedDate, '2015-01-01');
  });
  it('네이버 (HTML 태그 제거)', () => {
    const parsed = parseNaverBooks({
      items: [{ title: '<b>어린</b> 왕자', author: '생텍쥐페리', publisher: '열린책들', isbn: '9788932917245', image: 'https://img/cover.jpg' }],
    });
    assert.equal(parsed[0].title, '어린 왕자');
  });
  it('Google 표지 URL은 큰 이미지로 변환', () => {
    assert.equal(
      googleCoverUrl('http://books.google.com/books?id=x&zoom=1&edge=curl'),
      'https://books.google.com/books?id=x&zoom=2',
    );
    assert.equal(googleCoverUrl(undefined), undefined);
  });
  it('Google 검색 URL: 한국어 제한과 API 키', () => {
    const url = googleBooksUrl('intitle:어린 왕자', 'test-key', 10);
    assert.ok(url.includes('langRestrict=ko'));
    assert.ok(url.includes('key=test-key'));
    assert.ok(url.includes('country=KR'));
    assert.ok(!googleBooksUrl('The Little Prince').includes('langRestrict'));
    assert.ok(!googleBooksUrl('어린 왕자').includes('key='));
  });
  it('깨진 응답에도 안전', () => {
    assert.deepEqual(parseGoogleBooks(null), []);
    assert.deepEqual(parseOpenLibrary({}), []);
    assert.deepEqual(parseKakaoBooks('x'), []);
    assert.deepEqual(parseNaverBooks(undefined), []);
  });
});

describe('후보 병합/선택 적용', () => {
  const a: BookCandidate = { source: 'google', title: '어린 왕자', isbn: '9788932917245', coverUrl: 'https://img/a.jpg' };
  const b: BookCandidate = { source: 'kakao', title: '어린 왕자', isbn: '9788932917245', author: '생텍쥐페리', totalPages: 136 };
  it('같은 ISBN은 합치고 빈 필드를 채운다', () => {
    const merged = mergeCandidates([a, b], '어린 왕자');
    assert.equal(merged.length, 1);
    assert.equal(merged[0].author, '생텍쥐페리');
    assert.equal(merged[0].coverUrl, 'https://img/a.jpg');
    assert.equal(merged[0].totalPages, 136);
  });
  it('후보 선택 시 실제 표지와 메타데이터가 초안에 들어간다', () => {
    const draft = applyCandidate({ title: '', author: '직접 입력한 저자' } as { title: string; author?: string; publisher?: string; coverUrl?: string }, { ...a, author: '생텍쥐페리', publisher: '열린책들' });
    assert.equal(draft.title, '어린 왕자');
    assert.equal(draft.coverUrl, 'https://img/a.jpg');
    assert.equal(draft.author, '직접 입력한 저자'); // 사용자 입력 보존
    assert.equal(draft.publisher, '열린책들');
  });
});

describe('검색 실행 (네트워크 목)', () => {
  const mockFetch = (routes: Record<string, unknown>): FetchLike => async (url) => {
    const key = Object.keys(routes).find((k) => url.includes(k));
    if (!key) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => routes[key] };
  };

  it('Google API 키가 있으면 Google 호출에 키가 붙는다', async () => {
    const called: string[] = [];
    const fetchFn: FetchLike = async (url) => {
      called.push(url);
      return { ok: true, status: 200, json: async () => ({}) };
    };
    await searchBooksByQuery('어린 왕자', { fetchFn, keys: { googleBooksApiKey: 'g-key' } });
    const googleCalls = called.filter((u) => u.includes('googleapis.com'));
    assert.ok(googleCalls.length >= 2); // intitle + 일반 검색
    assert.ok(googleCalls.every((u) => u.includes('key=g-key')));
    assert.ok(googleCalls.some((u) => decodeURIComponent(u.replace(/\+/g, ' ')).includes('intitle:어린 왕자')));
  });

  it('키 없이 Google+OpenLibrary로 검색', async () => {
    const fetchFn = mockFetch({
      'googleapis.com': { items: [{ volumeInfo: { title: '어린 왕자', imageLinks: { thumbnail: 'https://img/g.jpg' }, industryIdentifiers: [{ type: 'ISBN_13', identifier: '9788932917245' }] } }] },
      'openlibrary.org': { docs: [] },
    });
    const found = await searchBooksByQuery('어린 왕자', { fetchFn });
    assert.equal(found.length, 1);
    assert.equal(found[0].coverUrl, 'https://img/g.jpg');
  });

  it('카카오 키가 있으면 카카오도 호출', async () => {
    const called: string[] = [];
    const fetchFn: FetchLike = async (url) => {
      called.push(url);
      if (url.includes('dapi.kakao.com')) {
        return { ok: true, status: 200, json: async () => ({ documents: [{ title: '어린 왕자', isbn: '9788932917245', thumbnail: 'https://img/k.jpg' }] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const found = await searchBooksByQuery('어린 왕자', { fetchFn, keys: { kakaoRestApiKey: 'test-key' } });
    assert.ok(called.some((u) => u.includes('dapi.kakao.com')));
    assert.equal(found[0].source, 'kakao');
  });

  it('한 제공자가 실패해도 나머지로 결과 반환', async () => {
    const fetchFn: FetchLike = async (url) => {
      if (url.includes('googleapis.com')) throw new Error('network down');
      return { ok: true, status: 200, json: async () => ({ docs: [{ title: '어린 왕자', cover_i: 7 }] }) };
    };
    const found = await searchBooksByQuery('어린 왕자', { fetchFn });
    assert.equal(found.length, 1);
    assert.equal(found[0].source, 'openlibrary');
  });

  it('ISBN 검색은 일치 후보를 맨 앞에', async () => {
    const fetchFn = mockFetch({
      'googleapis.com': {
        items: [
          { volumeInfo: { title: '다른 책', industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780000000002' }] } },
          { volumeInfo: { title: '어린 왕자', imageLinks: { thumbnail: 'https://img/g.jpg' }, industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780132350884' }] } },
        ],
      },
      'openlibrary.org': { docs: [] },
    });
    const found = await searchBooksByIsbn('9780132350884', { fetchFn });
    assert.equal(found[0].isbn, '9780132350884');
  });

  it('잘못된 ISBN/빈 검색어는 빈 결과', async () => {
    assert.deepEqual(await searchBooksByIsbn('123', { fetchFn: mockFetch({}) }), []);
    assert.deepEqual(await searchBooksByQuery('  ', { fetchFn: mockFetch({}) }), []);
  });
});
