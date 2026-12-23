import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  BADGES,
  STICKERS,
  calendarMonth,
  celebrationFor,
  currentStreak,
  dailyGoal,
  filterLogs,
  genreStats,
  last7Days,
  levelForXp,
  maxStreak,
  monthlyFinished,
  summarize,
  todaysQuests,
  weeklyGoal,
  xpForLog,
} from '../src/logic';
import type { ReadingLog, Settings } from '../src/types';

const settings: Settings = { childName: '', dailyGoalMinutes: 15, weeklyGoalBooks: 3, language: 'ko' };

function log(partial: Partial<ReadingLog>): ReadingLog {
  return {
    id: Math.random().toString(36).slice(2),
    title: '테스트 책',
    genre: '동화·이야기',
    pages: 20,
    minutes: 15,
    rating: 5,
    note: '재미있었다',
    finished: true,
    date: '2026-12-23',
    createdAt: 1,
    ...partial,
  };
}

describe('XP와 레벨', () => {
  it('XP 공식: 기본10+시간+페이지+완독50+소감10+별점×2', () => {
    assert.equal(xpForLog(log({})), 10 + 15 + 20 + 50 + 10 + 10);
  });
  it('시간·페이지 기여는 각각 60으로 제한된다', () => {
    assert.equal(
      xpForLog(log({ minutes: 999, pages: 999, finished: false, note: '', rating: 0 })),
      10 + 60 + 60,
    );
  });
  it('레벨 경계와 이름', () => {
    assert.equal(levelForXp(0).current.name, '새싹 독서가');
    assert.equal(levelForXp(99).current.level, 1);
    assert.equal(levelForXp(100).current.level, 2);
    assert.equal(levelForXp(3300).current.name, '전설의 독서가');
    assert.equal(levelForXp(99999).next, null);
    assert.equal(levelForXp(50).xpToNext, 50);
  });
});

describe('스티커/뱃지/축하', () => {
  it('스티커 16종, 뱃지 20종', () => {
    assert.equal(STICKERS.length, 16);
    assert.equal(BADGES.length, 20);
    assert.equal(new Set(STICKERS.map((s) => s.id)).size, 16);
    assert.equal(new Set(BADGES.map((b) => b.id)).size, 20);
  });
  it('첫 완독 기록 시 새 스티커·뱃지와 레벨업 계산', () => {
    const after = [log({})];
    const c = celebrationFor([], after, '2026-12-23');
    assert.equal(c.gainedXp, 115);
    assert.equal(c.leveledUp, true);
    assert.ok(c.newStickers.some((s) => s.name === '아기 병아리'));
    assert.ok(c.newBadges.some((b) => b.name === '첫 발걸음'));
    assert.ok(c.newBadges.some((b) => b.name === '첫 완독'));
  });
  it('빈 기록 요약은 0', () => {
    const s = summarize([], '2026-12-23');
    assert.equal(s.totalXp, 0);
    assert.equal(s.finishedCount, 0);
    assert.equal(s.streak, 0);
  });
});

describe('연속 독서일', () => {
  const logs = [
    log({ date: '2026-12-21' }),
    log({ date: '2026-12-22' }),
    log({ date: '2026-12-23' }),
    log({ date: '2026-12-19' }),
  ];
  it('오늘 포함 연속 3일', () => assert.equal(currentStreak(logs, '2026-12-23'), 3));
  it('오늘 아직 안 읽어도 어제까지 연속 유지', () =>
    assert.equal(currentStreak(logs, '2026-12-24'), 3));
  it('이틀 비면 0', () => assert.equal(currentStreak(logs, '2026-12-25'), 0));
  it('최대 연속', () => assert.equal(maxStreak(logs), 3));
});

describe('퀘스트와 목표', () => {
  it('오늘 퀘스트 3개 완료 판정', () => {
    const quests = todaysQuests([log({})], settings, '2026-12-23');
    assert.equal(quests.length, 3);
    assert.ok(quests.every((q) => q.done));
  });
  it('하루/주간 목표 달성률', () => {
    const logs = [log({ minutes: 15 }), log({ date: '2026-12-22' })];
    assert.equal(dailyGoal(logs, settings, '2026-12-23').rate, 1);
    // 2026-12-23은 수요일, 같은 주 월요일은 2026-12-21
    const weekly = weeklyGoal(logs, settings, '2026-12-23');
    assert.equal(weekly.monday, '2026-12-21');
    assert.equal(weekly.finished, 2);
  });
});

describe('통계', () => {
  const logs = [
    log({ date: '2026-12-23', minutes: 30, pages: 40, genre: '과학·자연' }),
    log({ date: '2026-12-22', minutes: 10, pages: 10, finished: false }),
    log({ date: '2026-11-15', minutes: 20, pages: 20 }),
  ];
  it('최근 7일', () => {
    const days = last7Days(logs, '2026-12-23');
    assert.equal(days.length, 7);
    assert.equal(days[6].minutes, 30);
    assert.equal(days[5].minutes, 10);
  });
  it('장르 비율 합은 1', () => {
    const stats = genreStats(logs);
    assert.ok(Math.abs(stats.reduce((s, g) => s + g.ratio, 0) - 1) < 1e-9);
  });
  it('월별 완독', () => {
    const months = monthlyFinished(logs, '2026-12-23');
    assert.equal(months.length, 6);
    assert.equal(months[5].finished, 1);
    assert.equal(months[4].finished, 1);
  });
  it('독서 달력', () => {
    const cells = calendarMonth(logs, 2026, 12);
    const day23 = cells.find((c) => c.day === 23);
    assert.equal(day23?.count, 1);
    assert.equal(day23?.finished, true);
  });
  it('책장 필터', () => {
    assert.equal(filterLogs(logs, '', 'all', 'finished').length, 2);
    assert.equal(filterLogs(logs, '테스트', '과학·자연', 'all').length, 1);
    assert.equal(filterLogs(logs, '없는책', 'all', 'all').length, 0);
  });
});
