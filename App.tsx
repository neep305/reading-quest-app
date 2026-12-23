import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Circle } from 'react-native-svg';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import type { BookCandidate, Genre, Language, ReadingLog, Settings } from './src/types';
import { DEFAULT_SETTINGS, GENRES } from './src/types';
import {
  BADGES,
  STICKERS,
  calendarMonth,
  celebrationFor,
  dailyGoal,
  filterLogs,
  genreStats,
  isValidDateKey,
  last7Days,
  levelForXp,
  monthlyFinished,
  rewardStates,
  summarize,
  todayKey,
  todaysQuests,
  weeklyGoal,
  type Celebration,
  type FinishedFilter,
  type Quest,
} from './src/logic';
import { applyCandidate, isbnFromBarcode, searchBooksByIsbn, searchBooksByQuery } from './src/bookSearch';
import { getBookSearchKeys } from './src/config';
import { recognizeCoverQuery } from './src/ocr';
import { clearAllData, loadLogs, loadSettings, saveLogs, saveSettings } from './src/storage';
import {
  genreLabel,
  levelName,
  monthLabel,
  rewardText,
  translator,
  weekdayLabel,
  type Translator,
} from './src/i18n';
import { CatMascot, Checkbox, Icon, StarIcon, type IconName } from './src/icons';

type Tab = 'home' | 'record' | 'shelf' | 'stats' | 'rewards' | 'settings';
const TABS: { id: Tab; labelKey: 'tabHome' | 'tabRecord' | 'tabShelf' | 'tabStats' | 'tabRewards' | 'tabSettings'; icon: IconName }[] = [
  { id: 'home', labelKey: 'tabHome', icon: 'home' },
  { id: 'record', labelKey: 'tabRecord', icon: 'pencil' },
  { id: 'shelf', labelKey: 'tabShelf', icon: 'books' },
  { id: 'stats', labelKey: 'tabStats', icon: 'chart' },
  { id: 'rewards', labelKey: 'tabRewards', icon: 'medal' },
  { id: 'settings', labelKey: 'tabSettings', icon: 'gear' },
];
const GENRE_COLORS = ['#6C4CF1', '#FF8A5B', '#2BB3A3', '#FFC24B', '#EF6AA5', '#4B9BFF', '#8BC34A', '#9E9E9E'];
const REWARD_COLORS = ['#FF8A5B', '#2BB3A3', '#EF6AA5', '#6C4CF1', '#FFC24B', '#4B9BFF'];

const COLORS = {
  ink: '#3B2A6D',
  inkSoft: '#2E2452',
  muted: '#7A6FA0',
  purple: '#6C4CF1',
  purpleDark: '#4B2FB8',
  purpleSoft: '#EDE7FF',
  cream: '#FFF8EC',
  orange: '#FF8A5B',
  teal: '#2BB3A3',
  yellow: '#FFC24B',
  pink: '#EF6AA5',
  red: '#E53935',
};

interface Draft {
  title: string;
  genre: Genre;
  pages: string;
  minutes: string;
  rating: number;
  note: string;
  finished: boolean;
  date: string;
  author: string;
  publisher: string;
  isbn: string;
  totalPages: string;
  coverUrl?: string;
  coverPhotoUri?: string;
}

function emptyDraft(): Draft {
  return {
    title: '', genre: GENRES[0], pages: '', minutes: '', rating: 0, note: '',
    finished: false, date: todayKey(), author: '', publisher: '', isbn: '', totalPages: '',
  };
}

function draftFromLog(log: ReadingLog): Draft {
  return {
    title: log.title, genre: log.genre, pages: String(log.pages || ''), minutes: String(log.minutes || ''),
    rating: log.rating, note: log.note, finished: log.finished, date: log.date,
    author: log.author ?? '', publisher: log.publisher ?? '', isbn: log.isbn ?? '',
    totalPages: log.totalPages ? String(log.totalPages) : '',
    coverUrl: log.coverUrl, coverPhotoUri: log.coverPhotoUri,
  };
}

function CoverImage({ log, width, height }: { log: Pick<ReadingLog, 'title' | 'coverUrl' | 'coverPhotoUri'>; width: number; height: number }) {
  const uri = log.coverUrl ?? log.coverPhotoUri;
  if (uri) {
    return <Image source={{ uri }} style={{ width, height, borderRadius: 10, backgroundColor: COLORS.purpleSoft }} resizeMode="cover" />;
  }
  return (
    <View style={{ width, height, borderRadius: 10, backgroundColor: COLORS.purple, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4 }}>
      <Icon name="book" size={Math.min(30, width * 0.42)} color="#FFFFFF" />
      <Text numberOfLines={3} style={{ color: '#fff', fontWeight: '700', textAlign: 'center', fontSize: 12 }}>{log.title}</Text>
    </View>
  );
}

function ProgressBar({ rate, color = COLORS.purple, height = 14 }: { rate: number; color?: string; height?: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, rate)) * 100);
  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2 }]}>
      <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: color, borderRadius: height / 2 }]} />
    </View>
  );
}

/** 입체감 있는 게임 스타일 버튼 (아래쪽 그림자 면이 눌리면 줄어든다) */
function GameButton({
  label,
  icon,
  onPress,
  color = COLORS.purple,
  shadowColor = COLORS.purpleDark,
  textColor = '#FFFFFF',
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  color?: string;
  shadowColor?: string;
  textColor?: string;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.gameButton,
        {
          backgroundColor: color,
          borderBottomColor: shadowColor,
          borderBottomWidth: pressed ? 1 : 5,
          transform: [{ translateY: pressed ? 4 : 0 }],
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={22} color={textColor} /> : null}
      <Text style={[styles.gameButtonText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

function OutlineButton({
  label,
  icon,
  onPress,
  color = COLORS.purple,
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  color?: string;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.outlineButton,
        { borderColor: color, opacity: pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={color} /> : null}
      <Text style={[styles.outlineButtonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** 아이콘을 동그란 메달 안에 넣은 표시 */
function IconMedallion({ icon, color, size = 44, iconSize = 24, filled = false }: {
  icon: IconName | string; color: string; size?: number; iconSize?: number; filled?: boolean;
}) {
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2, backgroundColor: color,
      alignItems: 'center', justifyContent: 'center',
      borderWidth: 2, borderColor: 'rgba(255,255,255,0.65)',
    }}>
      <Icon name={icon} size={iconSize} color="#FFFFFF" filled={filled} />
    </View>
  );
}

function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  if (!rating) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} filled={rating >= n} size={size} />
      ))}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppRoot />
    </SafeAreaProvider>
  );
}

function AppRoot() {
  const insets = useSafeAreaInsets();
  const [loaded, setLoaded] = useState(false);
  const [logs, setLogs] = useState<ReadingLog[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [tab, setTab] = useState<Tab>('home');
  const [editing, setEditing] = useState<ReadingLog | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [detail, setDetail] = useState<ReadingLog | null>(null);

  const lang: Language = settings.language ?? 'ko';
  const t = useMemo(() => translator(lang), [lang]);

  useEffect(() => {
    (async () => {
      const [savedLogs, savedSettings] = await Promise.all([loadLogs(), loadSettings()]);
      setLogs(savedLogs);
      setSettings(savedSettings);
      setLoaded(true);
    })();
  }, []);

  useEffect(() => { if (loaded) void saveLogs(logs); }, [logs, loaded]);
  useEffect(() => { if (loaded) void saveSettings(settings); }, [settings, loaded]);

  const summary = useMemo(() => summarize(logs), [logs]);
  const level = useMemo(() => levelForXp(summary.totalXp), [summary.totalXp]);

  const startNewRecord = useCallback(() => {
    setEditing(null);
    setFormKey((k) => k + 1);
    setTab('record');
  }, []);

  const startEdit = useCallback((log: ReadingLog) => {
    setDetail(null);
    setEditing(log);
    setFormKey((k) => k + 1);
    setTab('record');
  }, []);

  const handleSave = useCallback((draft: Draft) => {
    const base: Omit<ReadingLog, 'id' | 'createdAt'> = {
      title: draft.title.trim(), genre: draft.genre,
      pages: Number(draft.pages) || 0, minutes: Number(draft.minutes) || 0,
      rating: draft.rating, note: draft.note.trim(), finished: draft.finished, date: draft.date,
      author: draft.author.trim() || undefined, publisher: draft.publisher.trim() || undefined,
      isbn: draft.isbn.trim() || undefined, totalPages: Number(draft.totalPages) || undefined,
      coverUrl: draft.coverUrl, coverPhotoUri: draft.coverPhotoUri,
    };
    if (editing) {
      setLogs((prev) => prev.map((l) => (l.id === editing.id ? { ...l, ...base } : l)));
      setEditing(null);
      setTab('shelf');
      Alert.alert(t('editedTitle'), t('editedBody'));
    } else {
      const newLog: ReadingLog = { ...base, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now() };
      const after = [newLog, ...logs];
      setCelebration(celebrationFor(logs, after));
      setLogs(after);
      setFormKey((k) => k + 1);
      setTab('home');
    }
  }, [editing, logs, t]);

  const handleDelete = useCallback((log: ReadingLog) => {
    Alert.alert(t('deleteTitle'), t('deleteBody', { title: log.title }), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => { setLogs((prev) => prev.filter((l) => l.id !== log.id)); setDetail(null); } },
    ]);
  }, [t]);

  if (!loaded) {
    return (
      <View style={[styles.container, styles.center]}>
        <CatMascot size={150} level={1} mood="sleepy" />
        <ActivityIndicator color={COLORS.purple} />
        <Text style={styles.muted}>{t('loading')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{t('appName')}</Text>
          <View style={[styles.row, { gap: 6, marginTop: 4, flexWrap: 'wrap' }]}>
            <View style={styles.headerPill}>
              <Icon name="star" size={13} color={COLORS.yellow} filled />
              <Text style={styles.headerPillText}>
                {t('headerLevel', { level: level.current.level, name: levelName(lang, level.current.level, level.current.name) })}
              </Text>
            </View>
            <View style={[styles.headerPill, { backgroundColor: '#FFE9DE' }]}>
              <Icon name="flame" size={13} color="#F26722" filled />
              <Text style={[styles.headerPillText, { color: '#B44A12' }]}>{t('headerStreak', { days: summary.streak })}</Text>
            </View>
          </View>
        </View>
        <Pressable
          style={styles.langToggle}
          accessibilityRole="button"
          accessibilityLabel={t('languageTitle')}
          onPress={() => setSettings((s) => ({ ...s, language: lang === 'ko' ? 'en' : 'ko' }))}
        >
          <Icon name="globe" size={17} color={COLORS.purple} />
          <Text style={styles.langToggleText}>{lang === 'ko' ? 'EN' : '한국어'}</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
        {tab === 'home' && <HomeScreen logs={logs} settings={settings} lang={lang} t={t} onRecord={startNewRecord} onOpen={setDetail} />}
        {tab === 'record' && (
          <RecordForm
            key={formKey}
            initial={editing ? draftFromLog(editing) : emptyDraft()}
            isEditing={!!editing}
            lang={lang}
            t={t}
            onSave={handleSave}
            onCancelEdit={() => { setEditing(null); setFormKey((k) => k + 1); }}
          />
        )}
        {tab === 'shelf' && <ShelfScreen logs={logs} lang={lang} t={t} onOpen={setDetail} onRecord={startNewRecord} />}
        {tab === 'stats' && <StatsScreen logs={logs} settings={settings} lang={lang} t={t} />}
        {tab === 'rewards' && <RewardsScreen logs={logs} lang={lang} t={t} />}
        {tab === 'settings' && (
          <SettingsScreen
            settings={settings}
            lang={lang}
            t={t}
            onChange={setSettings}
            onReset={async () => {
              await clearAllData();
              setLogs([]);
              setSettings(DEFAULT_SETTINGS);
              setEditing(null);
              setFormKey((k) => k + 1);
            }}
          />
        )}
      </ScrollView>
      <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <Pressable key={item.id} style={styles.tabItem} onPress={() => setTab(item.id)} accessibilityRole="button">
              <View style={styles.tabIconWrap}>
                <Icon name={item.icon} size={25} color={active ? COLORS.purpleDark : '#B9AED6'} />
              </View>
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t(item.labelKey)}</Text>
              <View style={[styles.tabUnderline, active && styles.tabUnderlineActive]} />
            </Pressable>
          );
        })}
      </View>
      <CelebrationModal celebration={celebration} lang={lang} t={t} onClose={() => setCelebration(null)} />
      <DetailModal log={detail} lang={lang} t={t} onClose={() => setDetail(null)} onEdit={startEdit} onDelete={handleDelete} />
    </View>
  );
}

function questText(t: Translator, quest: Quest): { title: string; description: string; progress: string } {
  const progress = quest.unit === 'minutes'
    ? t('questProgressMinutes', { current: quest.current, total: quest.total })
    : t('questProgressCount', { current: quest.current, total: quest.total });
  if (quest.id === 'q-record') return { title: t('questRecordTitle'), description: t('questRecordDesc'), progress };
  if (quest.id === 'q-minutes') return { title: t('questMinutesTitle', { minutes: quest.total }), description: t('questMinutesDesc'), progress };
  return { title: t('questNoteTitle'), description: t('questNoteDesc'), progress };
}

const QUEST_ICONS: Record<string, { icon: IconName; color: string }> = {
  'q-record': { icon: 'book', color: COLORS.purple },
  'q-minutes': { icon: 'clock', color: COLORS.teal },
  'q-note': { icon: 'pencil', color: COLORS.pink },
};

function HomeScreen({ logs, settings, lang, t, onRecord, onOpen }: {
  logs: ReadingLog[]; settings: Settings; lang: Language; t: Translator;
  onRecord: () => void; onOpen: (log: ReadingLog) => void;
}) {
  const summary = summarize(logs);
  const level = levelForXp(summary.totalXp);
  const quests = todaysQuests(logs, settings);
  const daily = dailyGoal(logs, settings);
  const recent = [...logs].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
  const name = settings.childName.trim();
  const doneCount = quests.filter((q) => q.done).length;
  const catLine = doneCount === quests.length
    ? t('catLineQuestDone')
    : doneCount > 0
      ? t('catLineAlmost')
      : summary.streak >= 2
        ? t('catLineStreak', { days: summary.streak })
        : t('catLineStart');

  return (
    <View>
      <Text style={styles.greeting}>{name ? t('greetingNamed', { name }) : t('greetingDefault')}</Text>

      {/* 고양이 히어로 */}
      <View style={styles.heroCard}>
        <View style={[styles.heroBubble, { width: 130, height: 130, borderRadius: 65, top: -46, right: -30 }]} />
        <View style={[styles.heroBubble, { width: 74, height: 74, borderRadius: 37, bottom: -26, left: -18 }]} />
        <View style={[styles.heroBubble, { width: 34, height: 34, borderRadius: 17, top: 54, left: 16 }]} />
        <View style={styles.speechBubble}>
          <Text style={styles.speechName}>{t('catName')}</Text>
          <Text style={styles.speechText}>{catLine}</Text>
          <View style={styles.speechTail} />
        </View>
        <View style={{ alignItems: 'center', marginTop: 2 }}>
          <CatMascot size={196} level={level.current.level} mood={doneCount === quests.length ? 'celebrate' : 'happy'} animated />
        </View>
        <View style={[styles.row, { justifyContent: 'space-between', marginTop: 2 }]}>
          <View style={styles.levelBadge}>
            <Icon name="star" size={16} color="#FFFFFF" filled />
            <Text style={styles.levelBadgeText}>{t('levelBadge', { level: level.current.level })}</Text>
          </View>
          <Text style={styles.heroLevelName}>{levelName(lang, level.current.level, level.current.name)}</Text>
          <Text style={styles.heroXp}>{t('xpTotal', { xp: summary.totalXp })}</Text>
        </View>
        <View style={{ marginTop: 10 }}>
          <ProgressBar rate={level.progress} color={COLORS.yellow} height={16} />
        </View>
        <Text style={styles.heroSub}>
          {level.next
            ? t('xpToNext', { name: levelName(lang, level.next.level, level.next.name), xp: level.xpToNext })
            : t('xpMaxLevel')}
        </Text>
        <View style={[styles.row, { gap: 8, marginTop: 12, flexWrap: 'wrap' }]}>
          <View style={styles.heroChip}>
            <Icon name="flame" size={15} color="#F26722" filled />
            <Text style={styles.heroChipText}>{t('streakDays', { days: summary.streak })}</Text>
          </View>
          <View style={styles.heroChip}>
            <Icon name="flag" size={15} color={COLORS.teal} />
            <Text style={styles.heroChipText}>{t('finishedBooks', { count: summary.finishedCount })}</Text>
          </View>
          <View style={styles.heroChip}>
            <Icon name="page" size={15} color={COLORS.purple} />
            <Text style={styles.heroChipText}>{t('totalPagesShort', { pages: summary.totalPages })}</Text>
          </View>
        </View>
      </View>

      {/* 오늘의 퀘스트 */}
      <View style={[styles.rowBetween, { marginTop: 20, marginBottom: 10 }]}>
        <Text style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>{t('todaysQuests')}</Text>
        <View style={[styles.headerPill, doneCount === quests.length && { backgroundColor: '#D9F4EE' }]}>
          <Icon name="target" size={13} color={COLORS.teal} />
          <Text style={[styles.headerPillText, { color: '#14705F' }]}>
            {doneCount === quests.length ? t('questAllDone') : `${doneCount}/${quests.length}`}
          </Text>
        </View>
      </View>
      {quests.map((q) => {
        const meta = QUEST_ICONS[q.id] ?? { icon: 'star' as IconName, color: COLORS.purple };
        const text = questText(t, q);
        const rate = q.total > 0 ? Math.min(1, q.current / q.total) : 0;
        return (
          <View key={q.id} style={[styles.card, q.done && styles.questDoneCard]}>
            <View style={styles.row}>
              <IconMedallion icon={meta.icon} color={q.done ? COLORS.teal : meta.color} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.cardTitle, q.done && { color: '#14705F' }]}>{text.title}</Text>
                <Text style={styles.muted}>{text.description}</Text>
              </View>
              <Checkbox checked={q.done} size={30} />
            </View>
            <View style={[styles.row, { gap: 10, marginTop: 10 }]}>
              <View style={{ flex: 1 }}>
                <ProgressBar rate={rate} color={q.done ? COLORS.teal : meta.color} height={10} />
              </View>
              <Text style={[styles.badgeText, q.done && { color: COLORS.teal }]}>{text.progress}</Text>
            </View>
          </View>
        );
      })}

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.row}>
            <Icon name="target" size={19} color={COLORS.teal} />
            <Text style={[styles.cardTitle, { marginLeft: 7 }]}>{t('dailyGoalTitle', { minutes: daily.minutes, goal: daily.goal })}</Text>
          </View>
          <Text style={[styles.badgeText, { color: COLORS.teal }]}>{Math.round(daily.rate * 100)}%</Text>
        </View>
        <ProgressBar rate={daily.rate} color={COLORS.teal} />
      </View>

      <GameButton label={t('recordTodayButton')} icon="book" onPress={onRecord} style={{ marginTop: 8 }} />

      <Text style={styles.sectionTitle}>{t('recentBooks')}</Text>
      {recent.length === 0 ? (
        <View style={[styles.card, { alignItems: 'center', paddingVertical: 20 }]}>
          <CatMascot size={110} level={level.current.level} mood="sleepy" />
          <Text style={[styles.muted, { textAlign: 'center', marginTop: 6 }]}>{t('emptyRecent')}</Text>
        </View>
      ) : recent.map((log) => (
        <Pressable key={log.id} style={[styles.card, styles.row]} onPress={() => onOpen(log)}>
          <CoverImage log={log} width={48} height={68} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <View style={[styles.row, { gap: 6 }]}>
              <Text style={[styles.cardTitle, { flexShrink: 1 }]} numberOfLines={2}>{log.title}</Text>
              {log.finished && (
                <View style={styles.finishedChip}>
                  <Icon name="flag" size={11} color="#FFFFFF" />
                  <Text style={styles.finishedChipText}>{t('finishedMark')}</Text>
                </View>
              )}
            </View>
            <Text style={styles.muted}>{t('logMeta', { date: log.date, pages: log.pages, minutes: log.minutes })}</Text>
            <Stars rating={log.rating} />
            {log.note ? <Text numberOfLines={1} style={{ marginTop: 2 }}>“{log.note}”</Text> : null}
          </View>
          <Icon name="chevron-right" size={20} color="#C9BBFF" />
        </Pressable>
      ))}
    </View>
  );
}

function RecordForm({ initial, isEditing, lang, t, onSave, onCancelEdit }: {
  initial: Draft; isEditing: boolean; lang: Language; t: Translator;
  onSave: (draft: Draft) => void; onCancelEdit: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [candidates, setCandidates] = useState<BookCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const keys = useMemo(getBookSearchKeys, []);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const runSearch = useCallback(async (query: string) => {
    const q = query.trim();
    if (!q) { setSearchMessage(t('searchEmptyQuery')); return; }
    setSearching(true);
    setSearchMessage(t('searchingBooks'));
    try {
      const found = await searchBooksByQuery(q, { keys });
      setCandidates(found);
      setSearchMessage(found.length > 0 ? t('searchFound') : t('searchNotFound'));
    } catch {
      setCandidates([]);
      setSearchMessage(t('searchFailed'));
    } finally { setSearching(false); }
  }, [keys, t]);

  const runIsbnSearch = useCallback(async (isbn: string) => {
    setSearching(true);
    setSearchMessage(t('isbnSearching', { isbn }));
    try {
      const found = await searchBooksByIsbn(isbn, { keys });
      setCandidates(found);
      setSearchMessage(found.length > 0 ? t('isbnFound') : t('isbnNotFound'));
    } catch {
      setCandidates([]);
      setSearchMessage(t('isbnSearchFailed'));
    } finally { setSearching(false); }
  }, [keys, t]);

  const handlePhoto = useCallback(async (uri: string) => {
    setDraft((d) => ({ ...d, coverPhotoUri: uri, coverUrl: undefined }));
    setCandidates([]);
    setSearching(true);
    setSearchMessage(t('ocrReading'));
    try {
      const query = await recognizeCoverQuery(uri);
      setSearching(false);
      if (query) {
        setSearchQuery(query);
        await runSearch(query);
      } else {
        setSearchMessage(t('ocrFailed'));
      }
    } catch {
      setSearching(false);
      setSearchMessage(t('ocrUnavailable'));
    }
  }, [runSearch, t]);

  const pickFromCamera = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('cameraPermissionTitle'), t('cameraPermissionBody'));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!result.canceled && result.assets[0]) await handlePhoto(result.assets[0].uri);
  }, [handlePhoto, t]);

  const pickFromLibrary = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('photoPermissionTitle'), t('photoPermissionBody'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!result.canceled && result.assets[0]) await handlePhoto(result.assets[0].uri);
  }, [handlePhoto, t]);

  const chooseCandidate = useCallback((candidate: BookCandidate) => {
    setDraft((d) => {
      const applied = applyCandidate({
        title: d.title, author: d.author, publisher: d.publisher, isbn: d.isbn,
        totalPages: Number(d.totalPages) || undefined, coverUrl: d.coverUrl,
      }, candidate);
      return {
        ...d, title: applied.title, author: applied.author ?? '', publisher: applied.publisher ?? '',
        isbn: applied.isbn ?? '', totalPages: applied.totalPages ? String(applied.totalPages) : d.totalPages,
        coverUrl: applied.coverUrl,
      };
    });
    setCandidates([]);
    setSearchMessage(t('candidateApplied'));
  }, [t]);

  const submit = () => {
    if (!draft.title.trim()) { Alert.alert(t('titleRequiredTitle'), t('titleRequiredBody')); return; }
    if (!isValidDateKey(draft.date)) { Alert.alert(t('dateCheckTitle'), t('dateCheckBody')); return; }
    onSave(draft);
  };

  return (
    <View>
      <Text style={styles.greeting}>{isEditing ? t('recordTitleEdit') : t('recordTitleNew')}</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <IconMedallion icon="camera" color={COLORS.orange} size={38} iconSize={21} />
          <Text style={[styles.cardTitle, { marginLeft: 10, flex: 1 }]}>{t('coverFindTitle')}</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 8 }]}>{t('coverFindDesc')}</Text>
        <View style={[styles.row, { marginTop: 12, gap: 10, alignItems: 'flex-start' }]}>
          {(draft.coverUrl || draft.coverPhotoUri) && (
            <CoverImage log={{ title: draft.title || 'Book', coverUrl: draft.coverUrl, coverPhotoUri: draft.coverPhotoUri }} width={64} height={90} />
          )}
          <View style={{ flex: 1, gap: 8 }}>
            <OutlineButton label={t('takeCoverPhoto')} icon="camera" onPress={pickFromCamera} />
            <OutlineButton label={t('pickCoverPhoto')} icon="image" onPress={pickFromLibrary} />
            <OutlineButton label={t('scanBarcode')} icon="barcode" onPress={() => setScannerOpen(true)} />
          </View>
        </View>
        <View style={[styles.row, { marginTop: 12, gap: 8 }]}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder={t('searchPlaceholder')}
            placeholderTextColor="#B7ABD9"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            onSubmitEditing={() => void runSearch(searchQuery || draft.title)}
          />
          <Pressable
            style={({ pressed }) => [styles.searchButton, pressed && { opacity: 0.8 }]}
            onPress={() => void runSearch(searchQuery || draft.title)}
            accessibilityRole="button"
          >
            <Icon name="search" size={18} color="#FFFFFF" />
            <Text style={styles.searchButtonText}>{t('searchButton')}</Text>
          </Pressable>
        </View>
        {searching && <ActivityIndicator color={COLORS.purple} style={{ marginTop: 10 }} />}
        {!!searchMessage && <Text style={[styles.muted, { marginTop: 8 }]}>{searchMessage}</Text>}
        {candidates.map((c, idx) => (
          <Pressable key={`${c.source}-${c.isbn ?? c.title}-${idx}`} style={styles.candidateRow} onPress={() => chooseCandidate(c)}>
            <CoverImage log={{ title: c.title, coverUrl: c.coverUrl }} width={48} height={68} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.cardTitle} numberOfLines={2}>{c.title}</Text>
              <Text style={styles.muted} numberOfLines={2}>
                {[c.author, c.publisher, c.publishedDate, c.totalPages ? t('pagesUnit', { pages: c.totalPages }) : undefined].filter(Boolean).join(' · ')}
              </Text>
              {c.isbn ? <Text style={styles.muted}>ISBN {c.isbn}</Text> : null}
            </View>
            <View style={styles.pickChip}>
              <Text style={styles.pickChipText}>{t('selectCandidate')}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>{t('fieldTitle')}</Text>
      <TextInput style={styles.input} placeholder={t('fieldTitlePlaceholder')} placeholderTextColor="#B7ABD9" value={draft.title} onChangeText={(v) => set('title', v)} />
      <Text style={styles.label}>{t('fieldAuthorPublisher')}</Text>
      <View style={[styles.row, { gap: 8 }]}>
        <TextInput style={[styles.input, { flex: 1 }]} placeholder={t('fieldAuthor')} placeholderTextColor="#B7ABD9" value={draft.author} onChangeText={(v) => set('author', v)} />
        <TextInput style={[styles.input, { flex: 1 }]} placeholder={t('fieldPublisher')} placeholderTextColor="#B7ABD9" value={draft.publisher} onChangeText={(v) => set('publisher', v)} />
      </View>
      {!!draft.isbn && (
        <Text style={[styles.muted, { marginTop: 6 }]}>
          {draft.totalPages ? t('isbnTotalPages', { isbn: draft.isbn, pages: draft.totalPages }) : `ISBN ${draft.isbn}`}
        </Text>
      )}

      <Text style={styles.label}>{t('fieldGenre')}</Text>
      <View style={styles.chipWrap}>
        {GENRES.map((g) => (
          <Pressable key={g} style={[styles.chip, draft.genre === g && styles.chipActive]} onPress={() => set('genre', g)}>
            <Text style={draft.genre === g ? styles.chipTextActive : styles.chipText}>{genreLabel(lang, g)}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.row, { gap: 8, alignItems: 'flex-start' }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{t('fieldPages')}</Text>
          <TextInput style={styles.input} placeholder="0" placeholderTextColor="#B7ABD9" keyboardType="number-pad" value={draft.pages} onChangeText={(v) => set('pages', v.replace(/[^0-9]/g, ''))} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{t('fieldMinutes')}</Text>
          <TextInput style={styles.input} placeholder="0" placeholderTextColor="#B7ABD9" keyboardType="number-pad" value={draft.minutes} onChangeText={(v) => set('minutes', v.replace(/[^0-9]/g, ''))} />
        </View>
        <View style={{ flex: 1.25 }}>
          <Text style={styles.label}>{t('fieldDate')}</Text>
          <TextInput style={styles.input} placeholder="YYYY-MM-DD" placeholderTextColor="#B7ABD9" value={draft.date} onChangeText={(v) => set('date', v)} />
        </View>
      </View>

      <Text style={styles.label}>{t('fieldRating')}</Text>
      <View style={[styles.row, { gap: 4 }]}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => set('rating', draft.rating === n ? 0 : n)} accessibilityRole="button" hitSlop={4}>
            <StarIcon filled={draft.rating >= n} size={38} />
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>{t('fieldNote')}</Text>
      <TextInput style={styles.input} placeholder={t('fieldNotePlaceholder')} placeholderTextColor="#B7ABD9" value={draft.note} onChangeText={(v) => set('note', v)} maxLength={120} />

      <Pressable
        style={[styles.card, styles.rowBetween, { marginTop: 16 }, draft.finished && styles.questDoneCard]}
        onPress={() => set('finished', !draft.finished)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: draft.finished }}
      >
        <View style={styles.row}>
          <IconMedallion icon="flag" color={draft.finished ? COLORS.teal : '#C9BBFF'} size={38} iconSize={20} />
          <Text style={[styles.cardTitle, { marginLeft: 10 }]}>{t('finishedToggle')}</Text>
        </View>
        <Checkbox checked={draft.finished} size={32} />
      </Pressable>

      <GameButton
        label={isEditing ? t('submitEdit') : t('submitNew')}
        icon={isEditing ? 'check' : 'sparkles'}
        onPress={submit}
        color={COLORS.orange}
        shadowColor="#D96A33"
        style={{ marginTop: 10 }}
      />
      {isEditing && (
        <OutlineButton label={t('cancelEdit')} onPress={onCancelEdit} style={{ marginTop: 10 }} />
      )}
      <BarcodeScannerModal
        visible={scannerOpen}
        t={t}
        onClose={() => setScannerOpen(false)}
        onScanned={(isbn) => { setScannerOpen(false); void runIsbnSearch(isbn); }}
      />
    </View>
  );
}

function BarcodeScannerModal({ visible, t, onClose, onScanned }: {
  visible: boolean; t: Translator; onClose: () => void; onScanned: (isbn: string) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const scannedRef = useRef(false);
  useEffect(() => { if (visible) scannedRef.current = false; }, [visible]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { padding: 20 }]}>
        <View style={styles.row}>
          <IconMedallion icon="barcode" color={COLORS.purple} size={42} iconSize={23} />
          <Text style={[styles.greeting, { marginLeft: 10, marginBottom: 0, flex: 1 }]}>{t('scannerTitle')}</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 8 }]}>{t('scannerDesc')}</Text>
        {!permission?.granted ? (
          <View style={{ marginTop: 24, gap: 12, alignItems: 'center' }}>
            <CatMascot size={130} level={1} mood="sleepy" />
            <Text style={{ textAlign: 'center' }}>{t('scannerPermission')}</Text>
            <GameButton label={t('scannerAllow')} icon="camera" onPress={() => void requestPermission()} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : (
          <CameraView
            style={{ flex: 1, borderRadius: 16, overflow: 'hidden', marginVertical: 16 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8'] }}
            onBarcodeScanned={({ data }) => {
              if (scannedRef.current) return;
              const isbn = isbnFromBarcode(data);
              if (isbn) { scannedRef.current = true; onScanned(isbn); }
            }}
          />
        )}
        <OutlineButton label={t('close')} icon="x" onPress={onClose} style={{ marginTop: 12 }} />
      </View>
    </Modal>
  );
}

function ShelfScreen({ logs, lang, t, onOpen, onRecord }: {
  logs: ReadingLog[]; lang: Language; t: Translator; onOpen: (l: ReadingLog) => void; onRecord: () => void;
}) {
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<Genre | 'all'>('all');
  const [finished, setFinished] = useState<FinishedFilter>('all');
  const filtered = filterLogs(logs, query, genre, finished);
  return (
    <View>
      <Text style={styles.greeting}>{t('shelfTitle', { count: logs.length })}</Text>
      <View style={[styles.row, styles.searchBox]}>
        <Icon name="search" size={19} color="#A79BCB" />
        <TextInput
          style={{ flex: 1, fontSize: 16, marginLeft: 8, paddingVertical: 2 }}
          placeholder={t('shelfSearchPlaceholder')}
          placeholderTextColor="#B7ABD9"
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        <View style={styles.row}>
          <Pressable style={[styles.chip, genre === 'all' && styles.chipActive]} onPress={() => setGenre('all')}>
            <Text style={genre === 'all' ? styles.chipTextActive : styles.chipText}>{t('allGenres')}</Text>
          </Pressable>
          {GENRES.map((g) => (
            <Pressable key={g} style={[styles.chip, genre === g && styles.chipActive]} onPress={() => setGenre(g)}>
              <Text style={genre === g ? styles.chipTextActive : styles.chipText}>{genreLabel(lang, g)}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={styles.row}>
        {([['all', t('filterAll')], ['finished', t('filterFinished')], ['reading', t('filterReading')]] as [FinishedFilter, string][]).map(([id, label]) => (
          <Pressable key={id} style={[styles.chip, finished === id && styles.chipActive]} onPress={() => setFinished(id)}>
            <Text style={finished === id ? styles.chipTextActive : styles.chipText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {filtered.length === 0 ? (
        <View style={[styles.card, { marginTop: 16, alignItems: 'center', paddingVertical: 22 }]}>
          <CatMascot size={120} level={1} mood="sleepy" />
          <Text style={[styles.muted, { textAlign: 'center', marginTop: 6 }]}>{t('shelfEmpty')}</Text>
          <GameButton label={t('shelfEmptyButton')} icon="book" onPress={onRecord} style={{ marginTop: 14, alignSelf: 'stretch' }} />
        </View>
      ) : (
        <View style={styles.shelfGrid}>
          {filtered.map((log) => (
            <Pressable key={log.id} style={styles.shelfCard} onPress={() => onOpen(log)}>
              <CoverImage log={log} width={96} height={136} />
              <Text style={[styles.cardTitle, { marginTop: 8, textAlign: 'center' }]} numberOfLines={2}>{log.title}</Text>
              <Text style={[styles.muted, { textAlign: 'center' }]} numberOfLines={1}>
                {log.author ?? genreLabel(lang, log.genre)}
              </Text>
              <View style={[styles.row, { gap: 4, marginTop: 5 }]}>
                <Icon name={log.finished ? 'flag' : 'book'} size={13} color={log.finished ? COLORS.teal : COLORS.purple} />
                <Text style={[styles.muted, { marginTop: 0, fontWeight: '700', color: log.finished ? '#14705F' : COLORS.purple }]}>
                  {log.finished ? t('shelfFinished') : t('shelfReading')}
                </Text>
              </View>
              <View style={{ marginTop: 3 }}>
                <Stars rating={log.rating} size={13} />
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function StatsScreen({ logs, settings, lang, t }: { logs: ReadingLog[]; settings: Settings; lang: Language; t: Translator }) {
  const summary = summarize(logs);
  const daily = dailyGoal(logs, settings);
  const weekly = weeklyGoal(logs, settings);
  const days = last7Days(logs);
  const maxMinutes = Math.max(1, ...days.map((d) => d.minutes));
  const genres = genreStats(logs);
  const months = monthlyFinished(logs);
  const maxMonth = Math.max(1, ...months.map((m) => m.finished));
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const cells = calendarMonth(logs, calYear, calMonth);
  const today = todayKey();
  const moveMonth = (delta: number) => {
    const d = new Date(calYear, calMonth - 1 + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth() + 1);
  };
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let acc = 0;
  const donutSegments = genres.map((g, i) => {
    const seg = { ...g, color: GENRE_COLORS[i % GENRE_COLORS.length], offset: acc };
    acc += g.ratio;
    return seg;
  });
  const statCards: { icon: IconName; color: string; label: string; value: string }[] = [
    { icon: 'flag', color: COLORS.teal, label: t('statFinished'), value: t('statFinishedValue', { count: summary.finishedCount }) },
    { icon: 'page', color: COLORS.purple, label: t('statPages'), value: t('statPagesValue', { pages: summary.totalPages }) },
    { icon: 'clock', color: COLORS.orange, label: t('statMinutes'), value: t('statMinutesValue', { minutes: summary.totalMinutes }) },
    { icon: 'flame', color: '#F26722', label: t('statStreak'), value: t('statStreakValue', { days: summary.streak }) },
  ];
  return (
    <View>
      <Text style={styles.greeting}>{t('statsTitle')}</Text>
      <View style={styles.statGrid}>
        {statCards.map((card) => (
          <View key={card.label} style={styles.statCard}>
            <IconMedallion icon={card.icon} color={card.color} size={40} iconSize={22} filled={card.icon === 'flame'} />
            <Text style={[styles.muted, { marginTop: 8 }]}>{card.label}</Text>
            <Text style={styles.statValue}>{card.value}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.card, { marginTop: 10 }]}>
        <View style={styles.rowBetween}>
          <View style={styles.row}>
            <Icon name="target" size={18} color={COLORS.teal} />
            <Text style={[styles.cardTitle, { marginLeft: 7 }]}>{t('dailyGoalRate', { rate: Math.round(daily.rate * 100) })}</Text>
          </View>
        </View>
        <ProgressBar rate={daily.rate} color={COLORS.teal} />
        <View style={[styles.row, { marginTop: 16 }]}>
          <Icon name="calendar" size={18} color={COLORS.orange} />
          <Text style={[styles.cardTitle, { marginLeft: 7 }]}>
            {t('weeklyGoalRate', { finished: weekly.finished, goal: weekly.goal, rate: Math.round(weekly.rate * 100) })}
          </Text>
        </View>
        <ProgressBar rate={weekly.rate} color={COLORS.orange} />
      </View>
      <Text style={styles.sectionTitle}>{t('last7Title')}</Text>
      <View style={[styles.card, styles.barChart]}>
        {days.map((d) => (
          <View key={d.date} style={styles.barColumn}>
            <Text style={styles.muted}>{t('minutesShort', { minutes: d.minutes })}</Text>
            <View style={[styles.bar, {
              height: Math.max(6, (d.minutes / maxMinutes) * 110),
              backgroundColor: d.date === today ? COLORS.orange : COLORS.purple,
            }]} />
            <Text style={{ fontWeight: d.date === today ? '900' : '400', color: d.date === today ? COLORS.ink : COLORS.muted }}>
              {weekdayLabel(lang, d.weekday)}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.sectionTitle}>{t('genreRatioTitle')}</Text>
      <View style={styles.card}>
        {genres.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 8 }}>
            <CatMascot size={100} level={1} mood="sleepy" />
            <Text style={[styles.muted, { textAlign: 'center' }]}>{t('genreEmpty')}</Text>
          </View>
        ) : (
          <View style={styles.row}>
            <Svg width={150} height={150} viewBox="0 0 150 150">
              <Circle cx={75} cy={75} r={radius} stroke={COLORS.purpleSoft} strokeWidth={20} fill="none" />
              {donutSegments.map((seg) => (
                <Circle
                  key={seg.genre} cx={75} cy={75} r={radius} stroke={seg.color} strokeWidth={20} fill="none"
                  strokeDasharray={`${seg.ratio * circumference} ${circumference}`}
                  strokeDashoffset={-seg.offset * circumference}
                  rotation={-90} origin="75, 75"
                />
              ))}
            </Svg>
            <View style={{ flex: 1, marginLeft: 12, gap: 7 }}>
              {donutSegments.map((seg) => (
                <View key={seg.genre} style={[styles.row, { gap: 7 }]}>
                  <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: seg.color }} />
                  <Text style={{ flex: 1 }}>
                    {t('genreLegend', { genre: genreLabel(lang, seg.genre), count: seg.count, rate: Math.round(seg.ratio * 100) })}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
      <Text style={styles.sectionTitle}>{t('monthlyTitle')}</Text>
      <View style={[styles.card, styles.barChart]}>
        {months.map((m) => (
          <View key={m.month} style={styles.barColumn}>
            <Text style={styles.muted}>{t('booksShort', { count: m.finished })}</Text>
            <View style={[styles.bar, { height: Math.max(6, (m.finished / maxMonth) * 110), backgroundColor: COLORS.orange }]} />
            <Text style={{ color: COLORS.muted }}>{monthLabel(lang, m.monthNumber)}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.rowBetween, { marginTop: 18 }]}>
        <Pressable style={styles.monthNavButton} onPress={() => moveMonth(-1)} accessibilityRole="button">
          <Icon name="chevron-left" size={20} color={COLORS.purple} />
        </Pressable>
        <Text style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>
          {t('calendarTitle', { year: calYear, month: calMonth })}
        </Text>
        <Pressable style={styles.monthNavButton} onPress={() => moveMonth(1)} accessibilityRole="button">
          <Icon name="chevron-right" size={20} color={COLORS.purple} />
        </Pressable>
      </View>
      <View style={[styles.card, { marginTop: 10 }]}>
        <View style={styles.calendarRow}>
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <Text key={d} style={[styles.calendarCell, styles.muted]}>{weekdayLabel(lang, d)}</Text>
          ))}
        </View>
        <View style={styles.calendarWrap}>
          {cells.map((cell, i) => (
            <View key={i} style={styles.calendarCellBox}>
              {cell.day !== null && (
                <View style={[
                  styles.calendarDay,
                  cell.count > 0 && { backgroundColor: cell.finished ? '#FFE3A3' : '#DDD2FF' },
                  cell.date === today && { borderWidth: 2, borderColor: COLORS.purple },
                ]}>
                  <Text style={{ fontWeight: cell.count > 0 ? '800' : '400', color: COLORS.inkSoft }}>{cell.day}</Text>
                  {cell.count > 0 && (
                    <Icon name={cell.finished ? 'flag' : 'book'} size={11} color={cell.finished ? '#B97A08' : COLORS.purple} />
                  )}
                </View>
              )}
            </View>
          ))}
        </View>
        <View style={[styles.row, { gap: 16, marginTop: 10 }]}>
          <View style={[styles.row, { gap: 5 }]}>
            <Icon name="book" size={14} color={COLORS.purple} />
            <Text style={[styles.muted, { marginTop: 0 }]}>{t('calendarLegendRead')}</Text>
          </View>
          <View style={[styles.row, { gap: 5 }]}>
            <Icon name="flag" size={14} color="#B97A08" />
            <Text style={[styles.muted, { marginTop: 0 }]}>{t('calendarLegendFinished')}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function RewardsScreen({ logs, lang, t }: { logs: ReadingLog[]; lang: Language; t: Translator }) {
  const summary = summarize(logs);
  const level = levelForXp(summary.totalXp);
  const stickers = rewardStates(STICKERS, summary);
  const badges = rewardStates(BADGES, summary);
  const renderReward = (def: (typeof STICKERS)[number], unlocked: boolean, index: number, kind: 'sticker' | 'badge') => {
    const text = rewardText(lang, def);
    const color = REWARD_COLORS[index % REWARD_COLORS.length];
    return (
      <View key={def.id} style={[styles.rewardCard, !unlocked && { opacity: 0.55 }]}>
        {kind === 'sticker' ? (
          <View style={[styles.stickerBadge, { backgroundColor: unlocked ? color : '#D8D0EE' }]}>
            <View style={styles.stickerInner}>
              <Icon name={unlocked ? def.icon : 'lock'} size={30} color={unlocked ? color : '#A79BCB'} filled={def.icon === 'star' || def.icon === 'heart'} />
            </View>
          </View>
        ) : (
          <View style={[styles.medalBadge, { backgroundColor: unlocked ? color : '#D8D0EE' }]}>
            <Icon name={unlocked ? def.icon : 'lock'} size={28} color="#FFFFFF" filled={def.icon === 'flame' || def.icon === 'heart'} />
          </View>
        )}
        <Text style={{ fontWeight: '800', textAlign: 'center', color: COLORS.inkSoft }}>{text.name}</Text>
        <Text style={[styles.muted, { textAlign: 'center', fontSize: 11 }]}>{text.description}</Text>
      </View>
    );
  };
  return (
    <View>
      <View style={[styles.row, { gap: 12, marginBottom: 4 }]}>
        <CatMascot size={92} level={level.current.level} mood="happy" />
        <View style={{ flex: 1 }}>
          <Text style={[styles.greeting, { marginBottom: 4 }]}>{t('rewardsTitle')}</Text>
          <View style={[styles.row, { gap: 6, flexWrap: 'wrap' }]}>
            <View style={styles.headerPill}>
              <Icon name="sparkles" size={13} color={COLORS.pink} />
              <Text style={styles.headerPillText}>{t('stickersTitle', { unlocked: stickers.filter((s) => s.unlocked).length, total: STICKERS.length })}</Text>
            </View>
            <View style={[styles.headerPill, { backgroundColor: '#FFF1D6' }]}>
              <Icon name="medal" size={13} color="#B97A08" />
              <Text style={[styles.headerPillText, { color: '#8A5A06' }]}>{t('badgesTitle', { unlocked: badges.filter((b) => b.unlocked).length, total: BADGES.length })}</Text>
            </View>
          </View>
        </View>
      </View>
      <Text style={styles.sectionTitle}>{t('stickersTitle', { unlocked: stickers.filter((s) => s.unlocked).length, total: STICKERS.length })}</Text>
      <View style={styles.rewardGrid}>
        {stickers.map(({ def, unlocked }, i) => renderReward(def, unlocked, i, 'sticker'))}
      </View>
      <Text style={styles.sectionTitle}>{t('badgesTitle', { unlocked: badges.filter((b) => b.unlocked).length, total: BADGES.length })}</Text>
      <View style={styles.rewardGrid}>
        {badges.map(({ def, unlocked }, i) => renderReward(def, unlocked, i, 'badge'))}
      </View>
    </View>
  );
}

function SettingsScreen({ settings, lang, t, onChange, onReset }: {
  settings: Settings; lang: Language; t: Translator;
  onChange: (s: Settings) => void; onReset: () => Promise<void>;
}) {
  const [name, setName] = useState(settings.childName);
  const [daily, setDaily] = useState(String(settings.dailyGoalMinutes));
  const [weekly, setWeekly] = useState(String(settings.weeklyGoalBooks));
  const keys = useMemo(getBookSearchKeys, []);
  const services = [
    'Google Books',
    'Open Library',
    ...(keys.kakaoRestApiKey ? [lang === 'en' ? 'Kakao Books' : '카카오 책 검색'] : []),
    ...(keys.naverClientId ? [lang === 'en' ? 'Naver Books' : '네이버 책 검색'] : []),
  ].join(', ');
  const save = () => {
    onChange({
      childName: name.trim(),
      dailyGoalMinutes: Math.max(1, Number(daily) || DEFAULT_SETTINGS.dailyGoalMinutes),
      weeklyGoalBooks: Math.max(1, Number(weekly) || DEFAULT_SETTINGS.weeklyGoalBooks),
      language: settings.language,
    });
    Alert.alert(t('savedTitle'), t('savedBody'));
  };
  const languageOption = (value: Language, label: string) => {
    const active = lang === value;
    return (
      <Pressable
        key={value}
        style={[styles.languageOption, active && styles.languageOptionActive]}
        onPress={() => onChange({ ...settings, language: value })}
        accessibilityRole="radio"
        accessibilityState={{ selected: active }}
      >
        <Icon name="globe" size={22} color={active ? '#FFFFFF' : COLORS.purple} />
        <Text style={[styles.languageOptionText, active && { color: '#FFFFFF' }]}>{label}</Text>
        {active && <Icon name="check" size={20} color="#FFFFFF" />}
      </Pressable>
    );
  };
  return (
    <View>
      <Text style={styles.greeting}>{t('settingsTitle')}</Text>

      {/* 언어 선택: 가장 위에 눈에 띄게 */}
      <View style={[styles.card, styles.languageCard]}>
        <View style={styles.row}>
          <IconMedallion icon="globe" color={COLORS.purple} size={42} iconSize={23} />
          <View style={{ flex: 1, marginLeft: 11 }}>
            <Text style={styles.cardTitle}>{t('languageTitle')}</Text>
            <Text style={styles.muted}>{t('languageDesc')}</Text>
          </View>
        </View>
        <View style={[styles.row, { gap: 10, marginTop: 14 }]}>
          {languageOption('ko', t('languageKo'))}
          {languageOption('en', t('languageEn'))}
        </View>
      </View>

      <Text style={styles.label}>{t('childNameLabel')}</Text>
      <TextInput style={styles.input} placeholder={t('childNamePlaceholder')} placeholderTextColor="#B7ABD9" value={name} onChangeText={setName} />
      <Text style={styles.label}>{t('dailyGoalLabel')}</Text>
      <TextInput style={styles.input} keyboardType="number-pad" value={daily} onChangeText={(v) => setDaily(v.replace(/[^0-9]/g, ''))} />
      <Text style={styles.label}>{t('weeklyGoalLabel')}</Text>
      <TextInput style={styles.input} keyboardType="number-pad" value={weekly} onChangeText={(v) => setWeekly(v.replace(/[^0-9]/g, ''))} />
      <GameButton label={t('saveSettings')} icon="check" onPress={save} style={{ marginTop: 18 }} />
      <View style={[styles.card, { marginTop: 20 }]}>
        <View style={styles.row}>
          <Icon name="lock" size={19} color={COLORS.teal} />
          <Text style={[styles.cardTitle, { marginLeft: 7 }]}>{t('privacyTitle')}</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 8 }]}>{t('privacyBody', { services })}</Text>
      </View>
      <OutlineButton
        label={t('resetButton')}
        icon="x"
        color={COLORS.red}
        style={{ marginTop: 16 }}
        onPress={() => Alert.alert(t('resetTitle'), t('resetBody'), [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('resetConfirm'), style: 'destructive',
            onPress: () => {
              void onReset().then(() => {
                setName('');
                setDaily(String(DEFAULT_SETTINGS.dailyGoalMinutes));
                setWeekly(String(DEFAULT_SETTINGS.weeklyGoalBooks));
              });
            },
          },
        ])}
      />
    </View>
  );
}

function CelebrationModal({ celebration, lang, t, onClose }: {
  celebration: Celebration | null; lang: Language; t: Translator; onClose: () => void;
}) {
  if (!celebration) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={{ alignItems: 'center' }}>
            <CatMascot size={150} level={celebration.newLevel.current.level} mood="celebrate" animated />
          </View>
          <Text style={[styles.greeting, { textAlign: 'center', marginTop: 4 }]}>
            {t('celebrationXp', { xp: celebration.gainedXp })}
          </Text>
          {celebration.leveledUp && (
            <View style={[styles.row, styles.celebrationRow]}>
              <IconMedallion icon="crown" color={COLORS.yellow} size={38} iconSize={21} />
              <Text style={styles.celebrationText}>
                {t('celebrationLevelUp', {
                  level: celebration.newLevel.current.level,
                  name: levelName(lang, celebration.newLevel.current.level, celebration.newLevel.current.name),
                })}
              </Text>
            </View>
          )}
          {celebration.newStickers.map((s, i) => (
            <View key={s.id} style={[styles.row, styles.celebrationRow]}>
              <IconMedallion icon={s.icon} color={REWARD_COLORS[i % REWARD_COLORS.length]} size={38} iconSize={21} />
              <Text style={styles.celebrationText}>{t('celebrationSticker', { name: rewardText(lang, s).name })}</Text>
            </View>
          ))}
          {celebration.newBadges.map((b, i) => (
            <View key={b.id} style={[styles.row, styles.celebrationRow]}>
              <IconMedallion icon={b.icon} color={REWARD_COLORS[(i + 2) % REWARD_COLORS.length]} size={38} iconSize={21} />
              <Text style={styles.celebrationText}>{t('celebrationBadge', { name: rewardText(lang, b).name })}</Text>
            </View>
          ))}
          {!celebration.leveledUp && celebration.newStickers.length === 0 && celebration.newBadges.length === 0 && (
            <Text style={[styles.celebrationText, { textAlign: 'center' }]}>{t('celebrationKeepGoing')}</Text>
          )}
          <GameButton label={t('celebrationButton')} icon="heart" onPress={onClose} color={COLORS.pink} shadowColor="#C94F7E" style={{ marginTop: 16 }} />
        </View>
      </View>
    </Modal>
  );
}

function DetailModal({ log, lang, t, onClose, onEdit, onDelete }: {
  log: ReadingLog | null; lang: Language; t: Translator;
  onClose: () => void; onEdit: (log: ReadingLog) => void; onDelete: (log: ReadingLog) => void;
}) {
  if (!log) return null;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.modalCard, { maxHeight: '90%' }]}>
          <ScrollView>
            <View style={{ alignItems: 'center' }}>
              <CoverImage log={log} width={150} height={212} />
            </View>
            <Text style={[styles.greeting, { textAlign: 'center', marginTop: 12, marginBottom: 2 }]}>{log.title}</Text>
            <Text style={[styles.muted, { textAlign: 'center' }]}>
              {[log.author, log.publisher, genreLabel(lang, log.genre)].filter(Boolean).join(' · ')}
            </Text>
            {log.isbn ? <Text style={[styles.muted, { textAlign: 'center' }]}>ISBN {log.isbn}</Text> : null}
            <View style={{ alignItems: 'center', marginTop: 12, gap: 7 }}>
              <Text style={{ color: COLORS.inkSoft, fontWeight: '700' }}>
                {t('logMeta', { date: log.date, pages: log.pages, minutes: log.minutes })}
              </Text>
              <View style={[styles.row, { gap: 6 }]}>
                <Icon name={log.finished ? 'flag' : 'book'} size={17} color={log.finished ? COLORS.teal : COLORS.purple} />
                <Text style={{ color: COLORS.inkSoft, fontWeight: '700' }}>
                  {log.finished ? t('detailFinished') : t('detailReading')}
                </Text>
              </View>
              <Stars rating={log.rating} size={20} />
              {log.totalPages ? (
                <Text style={styles.muted}>{t('detailTotalPages', { pages: log.totalPages })}</Text>
              ) : null}
            </View>
            {log.note ? <Text style={{ textAlign: 'center', marginTop: 12, fontSize: 16, color: COLORS.inkSoft }}>“{log.note}”</Text> : null}
            <GameButton label={t('detailEdit')} icon="pencil" onPress={() => onEdit(log)} style={{ marginTop: 18 }} />
            <OutlineButton label={t('detailDelete')} icon="x" color={COLORS.red} onPress={() => onDelete(log)} style={{ marginTop: 10 }} />
            <OutlineButton label={t('close')} onPress={onClose} style={{ marginTop: 10 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.cream },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: {
    paddingHorizontal: 20, paddingBottom: 10, flexDirection: 'row', alignItems: 'flex-start',
  },
  headerTitle: { fontSize: 27, fontWeight: '900', color: COLORS.ink },
  headerPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: COLORS.purpleSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
  },
  headerPillText: { color: COLORS.purple, fontWeight: '800', fontSize: 12.5 },
  langToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4,
    backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#E3D9FF',
    borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8,
  },
  langToggleText: { color: COLORS.purple, fontWeight: '900', fontSize: 14 },
  body: { flex: 1 },
  bodyContent: { padding: 20, paddingTop: 8, paddingBottom: 36 },
  greeting: { fontSize: 23, fontWeight: '900', color: COLORS.ink, marginBottom: 14 },
  sectionTitle: { fontSize: 18.5, fontWeight: '900', color: COLORS.ink, marginTop: 22, marginBottom: 10 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, marginBottom: 11,
    borderWidth: 1.5, borderColor: '#F1E9FF',
    shadowColor: COLORS.ink, shadowOpacity: 0.07, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  questDoneCard: { backgroundColor: '#EFFAF7', borderColor: '#BFE9DF' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.inkSoft },
  muted: { color: COLORS.muted, marginTop: 2, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badgeText: { fontWeight: '900', color: COLORS.purple },
  progressTrack: {
    height: 14, borderRadius: 7, backgroundColor: 'rgba(108,76,241,0.14)',
    overflow: 'hidden', marginTop: 8,
  },
  progressFill: { height: '100%', borderRadius: 7 },
  // 히어로
  heroCard: {
    backgroundColor: COLORS.purple, borderRadius: 28, padding: 18, overflow: 'hidden',
    borderBottomWidth: 6, borderBottomColor: COLORS.purpleDark,
    shadowColor: COLORS.purpleDark, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 5,
  },
  heroBubble: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.13)' },
  speechBubble: {
    backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 15, paddingVertical: 11,
    alignSelf: 'stretch', position: 'relative',
  },
  speechTail: {
    position: 'absolute', bottom: -7, left: '50%', marginLeft: -8,
    width: 16, height: 16, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }],
    borderBottomRightRadius: 4,
  },
  speechName: { color: COLORS.pink, fontWeight: '900', fontSize: 12.5, marginBottom: 2 },
  speechText: { color: COLORS.inkSoft, fontWeight: '700', fontSize: 15.5, lineHeight: 21 },
  levelBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: COLORS.yellow, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
    borderBottomWidth: 3, borderBottomColor: '#D99A16',
  },
  levelBadgeText: { color: '#6B4A00', fontWeight: '900', fontSize: 13.5 },
  heroLevelName: { color: '#FFFFFF', fontWeight: '900', fontSize: 16.5, flexShrink: 1, textAlign: 'center' },
  heroXp: { color: '#FFE3A3', fontWeight: '900', fontSize: 16 },
  heroSub: { color: '#E4DBFF', marginTop: 7, fontWeight: '700', fontSize: 13 },
  heroChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7,
  },
  heroChipText: { color: COLORS.inkSoft, fontWeight: '800', fontSize: 13 },
  finishedChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: COLORS.teal, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3,
  },
  finishedChipText: { color: '#FFFFFF', fontWeight: '900', fontSize: 11 },
  // 버튼
  gameButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
    borderRadius: 18, paddingVertical: 16, paddingHorizontal: 18,
  },
  gameButtonText: { fontSize: 17, fontWeight: '900' },
  outlineButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 2, borderRadius: 15, paddingVertical: 12, paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
  },
  outlineButtonText: { fontWeight: '800', fontSize: 15 },
  searchButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.purple, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 4, borderBottomColor: COLORS.purpleDark,
  },
  searchButtonText: { color: '#FFFFFF', fontWeight: '900' },
  pickChip: {
    backgroundColor: COLORS.purpleSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
  },
  pickChipText: { color: COLORS.purple, fontWeight: '900' },
  // 폼
  label: { fontWeight: '800', color: COLORS.ink, marginTop: 16, marginBottom: 6 },
  input: {
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E3D9FF', borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: COLORS.inkSoft,
  },
  searchBox: {
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E3D9FF', borderRadius: 14,
    paddingHorizontal: 13, paddingVertical: 10,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1.5, borderColor: '#C9BBFF', borderRadius: 999, paddingHorizontal: 13,
    paddingVertical: 8, marginRight: 8, marginBottom: 8, backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: COLORS.purple, borderColor: COLORS.purpleDark, borderBottomWidth: 3 },
  chipText: { color: COLORS.ink, fontWeight: '700' },
  chipTextActive: { color: '#fff', fontWeight: '800' },
  candidateRow: {
    flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F1E9FF',
    paddingVertical: 10, marginTop: 6,
  },
  // 책장
  shelfGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  shelfCard: {
    width: '31%', minWidth: 104, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10,
    alignItems: 'center', borderWidth: 1.5, borderColor: '#F1E9FF',
    shadowColor: COLORS.ink, shadowOpacity: 0.06, shadowRadius: 7, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  // 통계
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '48%', backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16,
    borderWidth: 1.5, borderColor: '#F1E9FF',
    shadowColor: COLORS.ink, shadowOpacity: 0.06, shadowRadius: 7, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  statValue: { fontSize: 25, fontWeight: '900', color: COLORS.ink, marginTop: 3 },
  barChart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', minHeight: 172 },
  barColumn: { alignItems: 'center', flex: 1, gap: 5 },
  bar: { width: 26, borderRadius: 9, backgroundColor: COLORS.purple, borderBottomWidth: 4, borderBottomColor: 'rgba(59,42,109,0.28)' },
  monthNavButton: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF',
    borderWidth: 1.5, borderColor: '#E3D9FF', alignItems: 'center', justifyContent: 'center',
  },
  calendarRow: { flexDirection: 'row' },
  calendarWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarCell: { width: '14.28%', textAlign: 'center', fontWeight: '700', marginBottom: 6 },
  calendarCellBox: { width: '14.28%', alignItems: 'center', marginBottom: 6 },
  calendarDay: { width: 41, height: 43, borderRadius: 13, alignItems: 'center', justifyContent: 'center', gap: 1 },
  // 보상
  rewardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rewardCard: {
    width: '31%', minWidth: 100, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 13,
    alignItems: 'center', gap: 5, borderWidth: 1.5, borderColor: '#F1E9FF',
    shadowColor: COLORS.ink, shadowOpacity: 0.06, shadowRadius: 7, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  stickerBadge: {
    width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2.5, borderColor: '#FFFFFF',
    shadowColor: COLORS.ink, shadowOpacity: 0.18, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  stickerInner: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  medalBadge: {
    width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.7)',
    borderBottomWidth: 5, borderBottomColor: 'rgba(59,42,109,0.30)',
    transform: [{ rotate: '-4deg' }],
  },
  // 설정 언어
  languageCard: { borderColor: '#C9BBFF', borderWidth: 2, backgroundColor: '#FBF9FF' },
  languageOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 2, borderColor: '#C9BBFF', borderRadius: 16, paddingVertical: 15,
    backgroundColor: '#FFFFFF',
  },
  languageOptionActive: {
    backgroundColor: COLORS.purple, borderColor: COLORS.purpleDark, borderBottomWidth: 5,
  },
  languageOptionText: { color: COLORS.ink, fontWeight: '900', fontSize: 16 },
  // 탭바
  tabBar: {
    flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1.5, borderTopColor: '#F1E9FF',
    paddingTop: 8, paddingHorizontal: 6,
    shadowColor: COLORS.ink, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: -3 }, elevation: 6,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabIconWrap: {
    width: 46, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
  },
  tabLabel: { fontSize: 12, color: '#B9AED6', fontWeight: '700' },
  tabLabelActive: { color: COLORS.purpleDark, fontWeight: '900' },
  tabUnderline: { width: 34, height: 4, borderRadius: 99, backgroundColor: 'transparent' },
  tabUnderlineActive: { backgroundColor: '#3B1E9E' },
  // 모달
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(46,36,82,0.5)', justifyContent: 'center', padding: 20 },
  modalCard: {
    backgroundColor: COLORS.cream, borderRadius: 28, padding: 22,
    borderWidth: 2, borderColor: '#E3D9FF',
  },
  celebrationRow: { gap: 11, marginTop: 10, justifyContent: 'center' },
  celebrationText: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink, flexShrink: 1 },
});
