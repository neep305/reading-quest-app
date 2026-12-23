import type { Genre, ReadingLog, Settings } from './types';
import { GENRES } from './types';

// ---------- 날짜 유틸 (로컬 날짜 기준) ----------

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDaysKey(key: string, delta: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return toDateKey(parseDateKey(key)) === key;
}

// ---------- XP / 레벨 ----------

/**
 * 기록 1건의 XP.
 * 기본 10 + 읽은 시간(분, 최대 60) + 읽은 페이지(최대 60)
 * + 완독 50 + 한 줄 소감 10 + 별점×2
 */
export function xpForLog(log: Pick<ReadingLog, 'pages' | 'minutes' | 'rating' | 'note' | 'finished'>): number {
  const minutes = Math.min(Math.max(log.minutes || 0, 0), 60);
  const pages = Math.min(Math.max(log.pages || 0, 0), 60);
  return (
    10 +
    minutes +
    pages +
    (log.finished ? 50 : 0) +
    (log.note.trim() ? 10 : 0) +
    Math.min(Math.max(log.rating || 0, 0), 5) * 2
  );
}

export interface LevelDef {
  level: number;
  name: string;
  requiredXp: number;
}

export const LEVELS: LevelDef[] = [
  { level: 1, name: '새싹 독서가', requiredXp: 0 },
  { level: 2, name: '잎새 독서가', requiredXp: 100 },
  { level: 3, name: '꽃봉오리 독서가', requiredXp: 250 },
  { level: 4, name: '책벌레 탐험가', requiredXp: 450 },
  { level: 5, name: '이야기 여행자', requiredXp: 700 },
  { level: 6, name: '지식 탐험가', requiredXp: 1000 },
  { level: 7, name: '책장 수호자', requiredXp: 1400 },
  { level: 8, name: '독서 마법사', requiredXp: 1900 },
  { level: 9, name: '독서 챔피언', requiredXp: 2500 },
  { level: 10, name: '전설의 독서가', requiredXp: 3300 },
];

export interface LevelProgress {
  current: LevelDef;
  next: LevelDef | null;
  totalXp: number;
  /** 현재 레벨 구간 안에서의 진행률 0~1 */
  progress: number;
  xpToNext: number;
}

export function levelForXp(totalXp: number): LevelProgress {
  let current = LEVELS[0];
  for (const lv of LEVELS) {
    if (totalXp >= lv.requiredXp) current = lv;
  }
  const next = LEVELS.find((lv) => lv.level === current.level + 1) ?? null;
  const progress = next
    ? Math.min(1, Math.max(0, (totalXp - current.requiredXp) / (next.requiredXp - current.requiredXp)))
    : 1;
  return {
    current,
    next,
    totalXp,
    progress,
    xpToNext: next ? Math.max(0, next.requiredXp - totalXp) : 0,
  };
}

// ---------- 요약 지표 ----------

export interface Summary {
  logCount: number;
  finishedCount: number;
  totalPages: number;
  totalMinutes: number;
  totalXp: number;
  genreCount: number;
  noteCount: number;
  fiveStarCount: number;
  streak: number;
  maxStreak: number;
}

/** 오늘(또는 어제)까지 이어지는 연속 독서일. 오늘 아직 안 읽었어도 어제까지의 연속은 유지로 본다. */
export function currentStreak(logs: ReadingLog[], today: string = todayKey()): number {
  const days = new Set(logs.map((l) => l.date));
  let cursor = days.has(today) ? today : addDaysKey(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

export function maxStreak(logs: ReadingLog[]): number {
  const days = [...new Set(logs.map((l) => l.date))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of days) {
    run = prev !== null && addDaysKey(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

export function summarize(logs: ReadingLog[], today: string = todayKey()): Summary {
  return {
    logCount: logs.length,
    finishedCount: logs.filter((l) => l.finished).length,
    totalPages: logs.reduce((s, l) => s + (l.pages || 0), 0),
    totalMinutes: logs.reduce((s, l) => s + (l.minutes || 0), 0),
    totalXp: logs.reduce((s, l) => s + xpForLog(l), 0),
    genreCount: new Set(logs.map((l) => l.genre)).size,
    noteCount: logs.filter((l) => l.note.trim()).length,
    fiveStarCount: logs.filter((l) => l.rating >= 5).length,
    streak: currentStreak(logs, today),
    maxStreak: maxStreak(logs),
  };
}

// ---------- 스티커 16종 / 뱃지 20종 ----------

export interface RewardDef {
  id: string;
  /** src/icons.tsx의 IconName 키 */
  icon: string;
  name: string;
  description: string;
  unlocked: (s: Summary) => boolean;
}

export const STICKERS: RewardDef[] = [
  { id: 'st-chick', icon: 'egg', name: '아기 병아리', description: '첫 독서 기록', unlocked: (s) => s.logCount >= 1 },
  { id: 'st-sprout', icon: 'sprout', name: '새싹', description: '기록 3번', unlocked: (s) => s.logCount >= 3 },
  { id: 'st-rabbit', icon: 'rabbit', name: '토끼', description: '완독 1권', unlocked: (s) => s.finishedCount >= 1 },
  { id: 'st-cat', icon: 'cat', name: '고양이', description: '완독 3권', unlocked: (s) => s.finishedCount >= 3 },
  { id: 'st-fox', icon: 'fox', name: '여우', description: '연속 3일 읽기', unlocked: (s) => s.maxStreak >= 3 },
  { id: 'st-owl', icon: 'owl', name: '부엉이', description: '총 100페이지', unlocked: (s) => s.totalPages >= 100 },
  { id: 'st-panda', icon: 'panda', name: '판다', description: '총 60분 읽기', unlocked: (s) => s.totalMinutes >= 60 },
  { id: 'st-unicorn', icon: 'unicorn', name: '유니콘', description: '완독 5권', unlocked: (s) => s.finishedCount >= 5 },
  { id: 'st-rocket', icon: 'rocket', name: '로켓', description: '연속 7일 읽기', unlocked: (s) => s.maxStreak >= 7 },
  { id: 'st-whale', icon: 'whale', name: '고래', description: '총 300페이지', unlocked: (s) => s.totalPages >= 300 },
  { id: 'st-lion', icon: 'lion', name: '사자', description: '완독 10권', unlocked: (s) => s.finishedCount >= 10 },
  { id: 'st-butterfly', icon: 'butterfly', name: '나비', description: '장르 3가지 읽기', unlocked: (s) => s.genreCount >= 3 },
  { id: 'st-rainbow', icon: 'rainbow', name: '무지개', description: '한 줄 소감 5번', unlocked: (s) => s.noteCount >= 5 },
  { id: 'st-dragon', icon: 'dragon', name: '용', description: '연속 14일 읽기', unlocked: (s) => s.maxStreak >= 14 },
  { id: 'st-crown', icon: 'crown', name: '왕관', description: '완독 20권', unlocked: (s) => s.finishedCount >= 20 },
  { id: 'st-star', icon: 'star', name: '황금 별', description: '총 1000페이지', unlocked: (s) => s.totalPages >= 1000 },
];

export const BADGES: RewardDef[] = [
  { id: 'bd-first-step', icon: 'footprints', name: '첫 발걸음', description: '첫 독서 기록', unlocked: (s) => s.logCount >= 1 },
  { id: 'bd-first-finish', icon: 'flag', name: '첫 완독', description: '처음으로 책 한 권 완독', unlocked: (s) => s.finishedCount >= 1 },
  { id: 'bd-finish-3', icon: 'books', name: '책 세 권', description: '완독 3권', unlocked: (s) => s.finishedCount >= 3 },
  { id: 'bd-finish-5', icon: 'backpack', name: '책가방 가득', description: '완독 5권', unlocked: (s) => s.finishedCount >= 5 },
  { id: 'bd-finish-10', icon: 'trophy', name: '열 권 달성', description: '완독 10권', unlocked: (s) => s.finishedCount >= 10 },
  { id: 'bd-finish-20', icon: 'medal', name: '스무 권 달성', description: '완독 20권', unlocked: (s) => s.finishedCount >= 20 },
  { id: 'bd-finish-50', icon: 'gem', name: '독서 보석', description: '완독 50권', unlocked: (s) => s.finishedCount >= 50 },
  { id: 'bd-streak-3', icon: 'flame', name: '3일 연속', description: '연속 3일 읽기', unlocked: (s) => s.maxStreak >= 3 },
  { id: 'bd-streak-7', icon: 'sparkles', name: '일주일 연속', description: '연속 7일 읽기', unlocked: (s) => s.maxStreak >= 7 },
  { id: 'bd-streak-14', icon: 'comet', name: '2주 연속', description: '연속 14일 읽기', unlocked: (s) => s.maxStreak >= 14 },
  { id: 'bd-streak-30', icon: 'moon', name: '한 달 연속', description: '연속 30일 읽기', unlocked: (s) => s.maxStreak >= 30 },
  { id: 'bd-pages-100', icon: 'page', name: '100페이지', description: '총 100페이지 읽기', unlocked: (s) => s.totalPages >= 100 },
  { id: 'bd-pages-500', icon: 'book', name: '500페이지', description: '총 500페이지 읽기', unlocked: (s) => s.totalPages >= 500 },
  { id: 'bd-pages-1000', icon: 'layers', name: '1000페이지 탑', description: '총 1000페이지 읽기', unlocked: (s) => s.totalPages >= 1000 },
  { id: 'bd-min-60', icon: 'clock', name: '한 시간 독서', description: '총 60분 읽기', unlocked: (s) => s.totalMinutes >= 60 },
  { id: 'bd-min-300', icon: 'hourglass', name: '다섯 시간 독서', description: '총 300분 읽기', unlocked: (s) => s.totalMinutes >= 300 },
  { id: 'bd-min-600', icon: 'clock', name: '열 시간 독서', description: '총 600분 읽기', unlocked: (s) => s.totalMinutes >= 600 },
  { id: 'bd-genre-3', icon: 'compass', name: '장르 탐험가', description: '장르 3가지 읽기', unlocked: (s) => s.genreCount >= 3 },
  { id: 'bd-note-5', icon: 'pencil', name: '소감 작가', description: '한 줄 소감 5번 쓰기', unlocked: (s) => s.noteCount >= 5 },
  { id: 'bd-star-3', icon: 'heart', name: '최고의 책', description: '별점 5점 3번 주기', unlocked: (s) => s.fiveStarCount >= 3 },
];

export interface RewardState {
  def: RewardDef;
  unlocked: boolean;
}

export function rewardStates(defs: RewardDef[], summary: Summary): RewardState[] {
  return defs.map((def) => ({ def, unlocked: def.unlocked(summary) }));
}

/** 기록 추가 전후를 비교해 새로 얻은 보상과 레벨업 여부를 계산한다. */
export interface Celebration {
  gainedXp: number;
  newStickers: RewardDef[];
  newBadges: RewardDef[];
  leveledUp: boolean;
  newLevel: LevelProgress;
}

export function celebrationFor(before: ReadingLog[], after: ReadingLog[], today: string = todayKey()): Celebration {
  const beforeSummary = summarize(before, today);
  const afterSummary = summarize(after, today);
  const beforeLevel = levelForXp(beforeSummary.totalXp);
  const newLevel = levelForXp(afterSummary.totalXp);
  const newly = (defs: RewardDef[]) =>
    defs.filter((d) => !d.unlocked(beforeSummary) && d.unlocked(afterSummary));
  return {
    gainedXp: Math.max(0, afterSummary.totalXp - beforeSummary.totalXp),
    newStickers: newly(STICKERS),
    newBadges: newly(BADGES),
    leveledUp: newLevel.current.level > beforeLevel.current.level,
    newLevel,
  };
}

// ---------- 오늘의 퀘스트 ----------

export interface Quest {
  id: string;
  title: string;
  description: string;
  done: boolean;
  progressText: string;
  current: number;
  total: number;
  unit?: 'minutes';
}

export function todaysQuests(logs: ReadingLog[], settings: Settings, today: string = todayKey()): Quest[] {
  const todays = logs.filter((l) => l.date === today);
  const minutes = todays.reduce((s, l) => s + l.minutes, 0);
  const hasNote = todays.some((l) => l.note.trim());
  return [
    {
      id: 'q-record',
      title: '오늘 책 기록하기',
      description: '읽은 책을 한 번 기록해요',
      done: todays.length > 0,
      progressText: `${Math.min(todays.length, 1)}/1`,
      current: Math.min(todays.length, 1),
      total: 1,
    },
    {
      id: 'q-minutes',
      title: `${settings.dailyGoalMinutes}분 읽기`,
      description: '하루 목표 시간만큼 읽어요',
      done: minutes >= settings.dailyGoalMinutes,
      progressText: `${minutes}/${settings.dailyGoalMinutes}분`,
      current: minutes,
      total: settings.dailyGoalMinutes,
      unit: 'minutes',
    },
    {
      id: 'q-note',
      title: '한 줄 소감 쓰기',
      description: '가장 재미있었던 장면을 적어봐요',
      done: hasNote,
      progressText: hasNote ? '1/1' : '0/1',
      current: hasNote ? 1 : 0,
      total: 1,
    },
  ];
}

// ---------- 통계 ----------

export interface DayStat {
  date: string;
  label: string;
  weekday: number;
  minutes: number;
  pages: number;
  count: number;
}

export function last7Days(logs: ReadingLog[], today: string = todayKey()): DayStat[] {
  const labels = ['일', '월', '화', '수', '목', '금', '토'];
  const result: DayStat[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const date = addDaysKey(today, -i);
    const dayLogs = logs.filter((l) => l.date === date);
    result.push({
      date,
      label: labels[parseDateKey(date).getDay()],
      weekday: parseDateKey(date).getDay(),
      minutes: dayLogs.reduce((s, l) => s + l.minutes, 0),
      pages: dayLogs.reduce((s, l) => s + l.pages, 0),
      count: dayLogs.length,
    });
  }
  return result;
}

export interface GenreStat {
  genre: Genre;
  count: number;
  ratio: number;
}

export function genreStats(logs: ReadingLog[]): GenreStat[] {
  const total = logs.length;
  return GENRES.map((genre) => {
    const count = logs.filter((l) => l.genre === genre).length;
    return { genre, count, ratio: total === 0 ? 0 : count / total };
  })
    .filter((g) => g.count > 0)
    .sort((a, b) => b.count - a.count);
}

export interface MonthStat {
  month: string; // YYYY-MM
  label: string;
  monthNumber: number;
  finished: number;
}

export function monthlyFinished(logs: ReadingLog[], today: string = todayKey(), months = 6): MonthStat[] {
  const base = parseDateKey(today);
  const result: MonthStat[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    result.push({
      month,
      label: `${d.getMonth() + 1}월`,
      monthNumber: d.getMonth() + 1,
      finished: logs.filter((l) => l.finished && l.date.startsWith(month)).length,
    });
  }
  return result;
}

/** 이번 주(월~일) 완독 권수와 주간 목표 달성률 */
export function weeklyGoal(logs: ReadingLog[], settings: Settings, today: string = todayKey()) {
  const dow = parseDateKey(today).getDay(); // 0=일
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = addDaysKey(today, mondayOffset);
  const sunday = addDaysKey(monday, 6);
  const finished = logs.filter((l) => l.finished && l.date >= monday && l.date <= sunday).length;
  const goal = Math.max(1, settings.weeklyGoalBooks);
  return { finished, goal, rate: Math.min(1, finished / goal), monday, sunday };
}

export function dailyGoal(logs: ReadingLog[], settings: Settings, today: string = todayKey()) {
  const minutes = logs.filter((l) => l.date === today).reduce((s, l) => s + l.minutes, 0);
  const goal = Math.max(1, settings.dailyGoalMinutes);
  return { minutes, goal, rate: Math.min(1, minutes / goal) };
}

/** 독서 달력: 해당 월의 날짜별 기록 수 */
export function calendarMonth(logs: ReadingLog[], year: number, month1to12: number) {
  const daysInMonth = new Date(year, month1to12, 0).getDate();
  const firstDow = new Date(year, month1to12 - 1, 1).getDay();
  const cells: { date: string | null; day: number | null; count: number; finished: boolean }[] = [];
  for (let i = 0; i < firstDow; i += 1) cells.push({ date: null, day: null, count: 0, finished: false });
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${year}-${String(month1to12).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayLogs = logs.filter((l) => l.date === date);
    cells.push({ date, day, count: dayLogs.length, finished: dayLogs.some((l) => l.finished) });
  }
  return cells;
}

// ---------- 책장 필터 ----------

export type FinishedFilter = 'all' | 'finished' | 'reading';

export function filterLogs(
  logs: ReadingLog[],
  query: string,
  genre: Genre | 'all',
  finished: FinishedFilter,
): ReadingLog[] {
  const q = query.trim().toLowerCase();
  return logs
    .filter((l) => (genre === 'all' ? true : l.genre === genre))
    .filter((l) => (finished === 'all' ? true : finished === 'finished' ? l.finished : !l.finished))
    .filter(
      (l) =>
        !q ||
        l.title.toLowerCase().includes(q) ||
        (l.author ?? '').toLowerCase().includes(q) ||
        l.note.toLowerCase().includes(q),
    )
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}
