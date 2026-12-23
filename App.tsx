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

import type { BookCandidate, Genre, ReadingLog, Settings } from './src/types';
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
} from './src/logic';
import { applyCandidate, isbnFromBarcode, searchBooksByIsbn, searchBooksByQuery } from './src/bookSearch';
import { getBookSearchKeys } from './src/config';
import { recognizeCoverQuery } from './src/ocr';
import { clearAllData, loadLogs, loadSettings, saveLogs, saveSettings } from './src/storage';

type Tab = 'home' | 'record' | 'shelf' | 'stats' | 'rewards' | 'settings';
const TABS: { id: Tab; label: string; emoji: string }[] = [
  { id: 'home', label: '홈', emoji: '🏠' },
  { id: 'record', label: '기록', emoji: '✏️' },
  { id: 'shelf', label: '책장', emoji: '📚' },
  { id: 'stats', label: '통계', emoji: '📊' },
  { id: 'rewards', label: '보상', emoji: '🏅' },
  { id: 'settings', label: '설정', emoji: '⚙️' },
];
const GENRE_COLORS = ['#6C4CF1', '#FF8A5B', '#2BB3A3', '#FFC24B', '#EF6AA5', '#4B9BFF', '#8BC34A', '#9E9E9E'];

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
    return <Image source={{ uri }} style={{ width, height, borderRadius: 10, backgroundColor: '#EDE7FF' }} resizeMode="cover" />;
  }
  return (
    <View style={{ width, height, borderRadius: 10, backgroundColor: '#6C4CF1', alignItems: 'center', justifyContent: 'center', padding: 6 }}>
      <Text style={{ fontSize: 28 }}>📖</Text>
      <Text numberOfLines={3} style={{ color: '#fff', fontWeight: '700', textAlign: 'center', fontSize: 12 }}>{log.title}</Text>
    </View>
  );
}

function ProgressBar({ rate, color = '#6C4CF1' }: { rate: number; color?: string }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${Math.round(Math.min(1, Math.max(0, rate)) * 100)}%`, backgroundColor: color }]} />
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
      Alert.alert('수정 완료', '기록을 고쳤어요.');
    } else {
      const newLog: ReadingLog = { ...base, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now() };
      const after = [newLog, ...logs];
      setCelebration(celebrationFor(logs, after));
      setLogs(after);
      setFormKey((k) => k + 1);
      setTab('home');
    }
  }, [editing, logs]);

  const handleDelete = useCallback((log: ReadingLog) => {
    Alert.alert('기록 삭제', `“${log.title}” 기록을 지울까요?`, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => { setLogs((prev) => prev.filter((l) => l.id !== log.id)); setDetail(null); } },
    ]);
  }, []);

  if (!loaded) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={{ fontSize: 48 }}>📚</Text>
        <ActivityIndicator color="#6C4CF1" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headerTitle}>독서 퀘스트</Text>
        <Text style={styles.headerSub}>Lv.{level.current.level} {level.current.name} · 🔥 {summary.streak}일 연속</Text>
      </View>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
        {tab === 'home' && <HomeScreen logs={logs} settings={settings} onRecord={startNewRecord} onOpen={setDetail} />}
        {tab === 'record' && (
          <RecordForm
            key={formKey}
            initial={editing ? draftFromLog(editing) : emptyDraft()}
            isEditing={!!editing}
            onSave={handleSave}
            onCancelEdit={() => { setEditing(null); setFormKey((k) => k + 1); }}
          />
        )}
        {tab === 'shelf' && <ShelfScreen logs={logs} onOpen={setDetail} onRecord={startNewRecord} />}
        {tab === 'stats' && <StatsScreen logs={logs} settings={settings} />}
        {tab === 'rewards' && <RewardsScreen logs={logs} />}
        {tab === 'settings' && (
          <SettingsScreen
            settings={settings}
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
        {TABS.map((t) => (
          <Pressable key={t.id} style={styles.tabItem} onPress={() => setTab(t.id)} accessibilityRole="button">
            <Text style={{ fontSize: 20, opacity: tab === t.id ? 1 : 0.45 }}>{t.emoji}</Text>
            <Text style={[styles.tabLabel, tab === t.id && styles.tabLabelActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      <CelebrationModal celebration={celebration} onClose={() => setCelebration(null)} />
      <DetailModal log={detail} onClose={() => setDetail(null)} onEdit={startEdit} onDelete={handleDelete} />
    </View>
  );
}

function HomeScreen({ logs, settings, onRecord, onOpen }: { logs: ReadingLog[]; settings: Settings; onRecord: () => void; onOpen: (log: ReadingLog) => void }) {
  const summary = summarize(logs);
  const level = levelForXp(summary.totalXp);
  const quests = todaysQuests(logs, settings);
  const daily = dailyGoal(logs, settings);
  const recent = [...logs].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
  const name = settings.childName.trim();
  return (
    <View>
      <Text style={styles.greeting}>{name ? `${name}의 독서 모험` : '오늘도 책 속으로 출발!'}</Text>
      <View style={[styles.card, { backgroundColor: '#6C4CF1' }]}>
        <Text style={{ color: '#EDE7FF', fontWeight: '700' }}>레벨 {level.current.level} · {level.current.name}</Text>
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '900', marginVertical: 4 }}>{summary.totalXp} XP</Text>
        <ProgressBar rate={level.progress} color="#FFC24B" />
        <Text style={{ color: '#EDE7FF', marginTop: 6 }}>
          {level.next ? `다음 레벨(${level.next.name})까지 ${level.xpToNext} XP` : '최고 레벨 달성! 🎉'}
        </Text>
        <Text style={{ color: '#fff', marginTop: 8, fontWeight: '700' }}>
          🔥 연속 {summary.streak}일 · 완독 {summary.finishedCount}권 · 총 {summary.totalPages}페이지
        </Text>
      </View>
      <Text style={styles.sectionTitle}>오늘의 퀘스트</Text>
      {quests.map((q) => (
        <View key={q.id} style={[styles.card, styles.rowBetween]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{q.done ? '✅ ' : '⬜ '}{q.title}</Text>
            <Text style={styles.muted}>{q.description}</Text>
          </View>
          <Text style={styles.badgeText}>{q.progressText}</Text>
        </View>
      ))}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>오늘 목표 {daily.minutes}/{daily.goal}분</Text>
        <ProgressBar rate={daily.rate} color="#2BB3A3" />
      </View>
      <Pressable style={styles.primaryButton} onPress={onRecord} accessibilityRole="button">
        <Text style={styles.primaryButtonText}>📖 오늘 읽은 책 기록하기</Text>
      </Pressable>
      <Text style={styles.sectionTitle}>최근 읽은 책</Text>
      {recent.length === 0 ? (
        <View style={styles.card}><Text style={styles.muted}>아직 기록이 없어요. 첫 책을 기록하고 스티커를 받아보세요!</Text></View>
      ) : recent.map((log) => (
        <Pressable key={log.id} style={[styles.card, styles.row]} onPress={() => onOpen(log)}>
          <CoverImage log={log} width={48} height={68} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.cardTitle} numberOfLines={2}>{log.title} {log.finished ? '🏁' : ''}</Text>
            <Text style={styles.muted}>{log.date} · {log.pages}페이지 · {log.minutes}분{log.rating ? ` · ${'⭐'.repeat(log.rating)}` : ''}</Text>
            {log.note ? <Text numberOfLines={1}>“{log.note}”</Text> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function RecordForm({ initial, isEditing, onSave, onCancelEdit }: {
  initial: Draft; isEditing: boolean; onSave: (draft: Draft) => void; onCancelEdit: () => void;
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
    if (!q) { setSearchMessage('찾을 책 제목을 입력해 주세요.'); return; }
    setSearching(true);
    setSearchMessage('책을 찾고 있어요…');
    try {
      const found = await searchBooksByQuery(q, { keys });
      setCandidates(found);
      setSearchMessage(found.length > 0
        ? '이 책이 맞나요? 표지를 눌러 선택하세요.'
        : '검색 결과가 없어요. 제목을 바꿔 다시 찾거나, 아래에 직접 입력해 등록할 수 있어요.');
    } catch {
      setCandidates([]);
      setSearchMessage('검색에 실패했어요. 인터넷 연결을 확인하거나 직접 입력해 주세요.');
    } finally { setSearching(false); }
  }, [keys]);

  const runIsbnSearch = useCallback(async (isbn: string) => {
    setSearching(true);
    setSearchMessage(`ISBN ${isbn} 로 책을 찾고 있어요…`);
    try {
      const found = await searchBooksByIsbn(isbn, { keys });
      setCandidates(found);
      setSearchMessage(found.length > 0
        ? '바코드로 찾았어요! 표지를 눌러 선택하세요.'
        : 'ISBN으로 찾지 못했어요. 제목으로 찾거나 직접 입력해 주세요.');
    } catch {
      setCandidates([]);
      setSearchMessage('검색에 실패했어요. 직접 입력해 주세요.');
    } finally { setSearching(false); }
  }, [keys]);

  const handlePhoto = useCallback(async (uri: string) => {
    setDraft((d) => ({ ...d, coverPhotoUri: uri, coverUrl: undefined }));
    setCandidates([]);
    setSearching(true);
    setSearchMessage('표지 사진에서 제목을 읽고 있어요… (사진은 기기 밖으로 나가지 않아요)');
    try {
      const query = await recognizeCoverQuery(uri);
      setSearching(false);
      if (query) {
        setSearchQuery(query);
        await runSearch(query);
      } else {
        setSearchMessage('사진에서 제목을 읽지 못했어요. 제목을 입력해 찾거나, 찍은 사진을 표지로 그대로 등록할 수 있어요.');
      }
    } catch {
      setSearching(false);
      setSearchMessage('이 빌드에서는 표지 글자 인식(OCR)을 쓸 수 없어요. 제목을 입력해 찾거나, 찍은 사진을 표지로 그대로 등록할 수 있어요.');
    }
  }, [runSearch]);

  const pickFromCamera = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('카메라 권한 필요', '책 표지를 찍으려면 카메라 권한을 허용해 주세요. 설정에서 바꿀 수 있어요.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!result.canceled && result.assets[0]) await handlePhoto(result.assets[0].uri);
  }, [handlePhoto]);

  const pickFromLibrary = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('사진 권한 필요', '표지 사진을 고르려면 사진 접근 권한을 허용해 주세요.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!result.canceled && result.assets[0]) await handlePhoto(result.assets[0].uri);
  }, [handlePhoto]);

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
    setSearchMessage('실제 책 표지로 등록했어요. 아래 내용을 확인하고 저장하세요.');
  }, []);

  const submit = () => {
    if (!draft.title.trim()) { Alert.alert('제목 필요', '책 제목을 입력해 주세요.'); return; }
    if (!isValidDateKey(draft.date)) { Alert.alert('날짜 확인', '날짜를 YYYY-MM-DD 형식으로 입력해 주세요. 예: 2026-12-23'); return; }
    onSave(draft);
  };

  return (
    <View>
      <Text style={styles.greeting}>{isEditing ? '기록 고치기' : '오늘 읽은 책 기록하기'}</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📷 표지 사진으로 찾기</Text>
        <Text style={styles.muted}>
          표지를 찍으면 기기 안에서 글자를 읽어 실제 책 표지를 찾아드려요. 뒷표지 바코드 스캔이 가장 정확해요.
          사진 자체는 외부로 전송되지 않고, 검색어(ISBN 또는 읽은 제목)만 도서 검색 서비스로 보내요.
        </Text>
        <View style={[styles.row, { marginTop: 10, gap: 8 }]}>
          {(draft.coverUrl || draft.coverPhotoUri) && (
            <CoverImage log={{ title: draft.title || '책', coverUrl: draft.coverUrl, coverPhotoUri: draft.coverPhotoUri }} width={64} height={90} />
          )}
          <View style={{ flex: 1, gap: 8 }}>
            <Pressable style={styles.secondaryButton} onPress={pickFromCamera} accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>📸 표지 사진 찍기</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={pickFromLibrary} accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>🖼️ 사진에서 고르기</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => setScannerOpen(true)} accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>🔢 ISBN 바코드 스캔</Text>
            </Pressable>
          </View>
        </View>
        <View style={[styles.row, { marginTop: 12, gap: 8 }]}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="제목으로 직접 찾기"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            onSubmitEditing={() => void runSearch(searchQuery || draft.title)}
          />
          <Pressable style={[styles.secondaryButton, { paddingHorizontal: 16 }]} onPress={() => void runSearch(searchQuery || draft.title)} accessibilityRole="button">
            <Text style={styles.secondaryButtonText}>찾기</Text>
          </Pressable>
        </View>
        {searching && <ActivityIndicator color="#6C4CF1" style={{ marginTop: 10 }} />}
        {!!searchMessage && <Text style={[styles.muted, { marginTop: 8 }]}>{searchMessage}</Text>}
        {candidates.map((c, idx) => (
          <Pressable key={`${c.source}-${c.isbn ?? c.title}-${idx}`} style={styles.candidateRow} onPress={() => chooseCandidate(c)}>
            <CoverImage log={{ title: c.title, coverUrl: c.coverUrl }} width={48} height={68} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.cardTitle} numberOfLines={2}>{c.title}</Text>
              <Text style={styles.muted} numberOfLines={2}>
                {[c.author, c.publisher, c.publishedDate, c.totalPages ? `${c.totalPages}쪽` : undefined].filter(Boolean).join(' · ')}
              </Text>
              {c.isbn ? <Text style={styles.muted}>ISBN {c.isbn}</Text> : null}
            </View>
            <Text style={styles.badgeText}>선택</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>책 제목 *</Text>
      <TextInput style={styles.input} placeholder="예: 어린 왕자" value={draft.title} onChangeText={(v) => set('title', v)} />
      <Text style={styles.label}>저자 / 출판사 (선택)</Text>
      <View style={[styles.row, { gap: 8 }]}>
        <TextInput style={[styles.input, { flex: 1 }]} placeholder="저자" value={draft.author} onChangeText={(v) => set('author', v)} />
        <TextInput style={[styles.input, { flex: 1 }]} placeholder="출판사" value={draft.publisher} onChangeText={(v) => set('publisher', v)} />
      </View>
      {!!draft.isbn && <Text style={[styles.muted, { marginTop: 6 }]}>ISBN {draft.isbn}{draft.totalPages ? ` · 전체 ${draft.totalPages}쪽` : ''}</Text>}

      <Text style={styles.label}>장르</Text>
      <View style={styles.chipWrap}>
        {GENRES.map((g) => (
          <Pressable key={g} style={[styles.chip, draft.genre === g && styles.chipActive]} onPress={() => set('genre', g)}>
            <Text style={draft.genre === g ? styles.chipTextActive : styles.chipText}>{g}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.row, { gap: 8 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>읽은 페이지</Text>
          <TextInput style={styles.input} placeholder="0" keyboardType="number-pad" value={draft.pages} onChangeText={(v) => set('pages', v.replace(/[^0-9]/g, ''))} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>읽은 시간(분)</Text>
          <TextInput style={styles.input} placeholder="0" keyboardType="number-pad" value={draft.minutes} onChangeText={(v) => set('minutes', v.replace(/[^0-9]/g, ''))} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>날짜</Text>
          <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={draft.date} onChangeText={(v) => set('date', v)} />
        </View>
      </View>

      <Text style={styles.label}>재미 별점</Text>
      <View style={styles.row}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => set('rating', draft.rating === n ? 0 : n)} accessibilityRole="button">
            <Text style={{ fontSize: 34, opacity: draft.rating >= n ? 1 : 0.25 }}>⭐</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>한 줄 소감</Text>
      <TextInput style={styles.input} placeholder="가장 재미있었던 장면은?" value={draft.note} onChangeText={(v) => set('note', v)} maxLength={120} />

      <Pressable style={[styles.card, styles.rowBetween, { marginTop: 16 }]} onPress={() => set('finished', !draft.finished)}>
        <Text style={styles.cardTitle}>🏁 이 책을 다 읽었어요 (완독)</Text>
        <Text style={{ fontSize: 24 }}>{draft.finished ? '✅' : '⬜'}</Text>
      </Pressable>

      <Pressable style={styles.primaryButton} onPress={submit} accessibilityRole="button">
        <Text style={styles.primaryButtonText}>{isEditing ? '수정 저장하기' : '기록하고 XP 받기 🎉'}</Text>
      </Pressable>
      {isEditing && (
        <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={onCancelEdit} accessibilityRole="button">
          <Text style={styles.secondaryButtonText}>수정 취소</Text>
        </Pressable>
      )}
      <BarcodeScannerModal
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanned={(isbn) => { setScannerOpen(false); void runIsbnSearch(isbn); }}
      />
    </View>
  );
}

function BarcodeScannerModal({ visible, onClose, onScanned }: { visible: boolean; onClose: () => void; onScanned: (isbn: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const scannedRef = useRef(false);
  useEffect(() => { if (visible) scannedRef.current = false; }, [visible]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { padding: 20 }]}>
        <Text style={styles.greeting}>뒷표지 바코드를 비춰 주세요</Text>
        <Text style={styles.muted}>ISBN 바코드(978 또는 979로 시작)를 읽으면 실제 책 표지를 가장 정확하게 찾을 수 있어요.</Text>
        {!permission?.granted ? (
          <View style={{ marginTop: 24, gap: 12 }}>
            <Text>바코드를 스캔하려면 카메라 권한이 필요해요.</Text>
            <Pressable style={styles.primaryButton} onPress={() => void requestPermission()} accessibilityRole="button">
              <Text style={styles.primaryButtonText}>카메라 권한 허용하기</Text>
            </Pressable>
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
        <Pressable style={styles.secondaryButton} onPress={onClose} accessibilityRole="button">
          <Text style={styles.secondaryButtonText}>닫기</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function ShelfScreen({ logs, onOpen, onRecord }: { logs: ReadingLog[]; onOpen: (l: ReadingLog) => void; onRecord: () => void }) {
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<Genre | 'all'>('all');
  const [finished, setFinished] = useState<FinishedFilter>('all');
  const filtered = filterLogs(logs, query, genre, finished);
  return (
    <View>
      <Text style={styles.greeting}>내 책장 ({logs.length}개 기록)</Text>
      <TextInput style={styles.input} placeholder="제목·저자·소감 검색" value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        <View style={styles.row}>
          <Pressable style={[styles.chip, genre === 'all' && styles.chipActive]} onPress={() => setGenre('all')}>
            <Text style={genre === 'all' ? styles.chipTextActive : styles.chipText}>전체 장르</Text>
          </Pressable>
          {GENRES.map((g) => (
            <Pressable key={g} style={[styles.chip, genre === g && styles.chipActive]} onPress={() => setGenre(g)}>
              <Text style={genre === g ? styles.chipTextActive : styles.chipText}>{g}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={styles.row}>
        {([['all', '전체'], ['finished', '완독'], ['reading', '읽는 중']] as [FinishedFilter, string][]).map(([id, label]) => (
          <Pressable key={id} style={[styles.chip, finished === id && styles.chipActive]} onPress={() => setFinished(id)}>
            <Text style={finished === id ? styles.chipTextActive : styles.chipText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {filtered.length === 0 ? (
        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.muted}>보여줄 책이 없어요.</Text>
          <Pressable style={[styles.primaryButton, { marginTop: 12 }]} onPress={onRecord} accessibilityRole="button">
            <Text style={styles.primaryButtonText}>첫 책 기록하기</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.shelfGrid}>
          {filtered.map((log) => (
            <Pressable key={log.id} style={styles.shelfCard} onPress={() => onOpen(log)}>
              <CoverImage log={log} width={96} height={136} />
              <Text style={[styles.cardTitle, { marginTop: 8 }]} numberOfLines={2}>{log.title}</Text>
              <Text style={styles.muted} numberOfLines={1}>{log.author ?? log.genre}</Text>
              <Text style={styles.muted}>{log.finished ? '🏁 완독' : '📖 읽는 중'}{log.rating ? ` · ${'⭐'.repeat(log.rating)}` : ''}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function StatsScreen({ logs, settings }: { logs: ReadingLog[]; settings: Settings }) {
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
  return (
    <View>
      <Text style={styles.greeting}>독서 통계 인포그래픽</Text>
      <View style={styles.statGrid}>
        {[
          ['🏁 완독', `${summary.finishedCount}권`],
          ['📄 총 페이지', `${summary.totalPages}쪽`],
          ['⏱️ 총 시간', `${summary.totalMinutes}분`],
          ['🔥 연속 독서', `${summary.streak}일`],
        ].map(([label, value]) => (
          <View key={label} style={styles.statCard}>
            <Text style={styles.muted}>{label}</Text>
            <Text style={styles.statValue}>{value}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.card, { marginTop: 10 }]}>
        <Text style={styles.cardTitle}>오늘 목표 달성률 {Math.round(daily.rate * 100)}%</Text>
        <ProgressBar rate={daily.rate} color="#2BB3A3" />
        <Text style={[styles.cardTitle, { marginTop: 14 }]}>
          이번 주 완독 목표 {weekly.finished}/{weekly.goal}권 ({Math.round(weekly.rate * 100)}%)
        </Text>
        <ProgressBar rate={weekly.rate} color="#FF8A5B" />
      </View>
      <Text style={styles.sectionTitle}>최근 7일 독서 시간</Text>
      <View style={[styles.card, styles.barChart]}>
        {days.map((d) => (
          <View key={d.date} style={styles.barColumn}>
            <Text style={styles.muted}>{d.minutes}분</Text>
            <View style={[styles.bar, { height: Math.max(6, (d.minutes / maxMinutes) * 110) }]} />
            <Text style={{ fontWeight: d.date === today ? '900' : '400' }}>{d.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.sectionTitle}>장르 비율</Text>
      <View style={styles.card}>
        {genres.length === 0 ? (
          <Text style={styles.muted}>기록이 쌓이면 장르 비율이 보여요.</Text>
        ) : (
          <View style={styles.row}>
            <Svg width={150} height={150} viewBox="0 0 150 150">
              <Circle cx={75} cy={75} r={radius} stroke="#EDE7FF" strokeWidth={20} fill="none" />
              {donutSegments.map((seg) => (
                <Circle
                  key={seg.genre} cx={75} cy={75} r={radius} stroke={seg.color} strokeWidth={20} fill="none"
                  strokeDasharray={`${seg.ratio * circumference} ${circumference}`}
                  strokeDashoffset={-seg.offset * circumference}
                  rotation={-90} origin="75, 75"
                />
              ))}
            </Svg>
            <View style={{ flex: 1, marginLeft: 12, gap: 6 }}>
              {donutSegments.map((seg) => (
                <Text key={seg.genre}>
                  <Text style={{ color: seg.color }}>■ </Text>
                  {seg.genre} {seg.count}회 ({Math.round(seg.ratio * 100)}%)
                </Text>
              ))}
            </View>
          </View>
        )}
      </View>
      <Text style={styles.sectionTitle}>월별 완독</Text>
      <View style={[styles.card, styles.barChart]}>
        {months.map((m) => (
          <View key={m.month} style={styles.barColumn}>
            <Text style={styles.muted}>{m.finished}권</Text>
            <View style={[styles.bar, { height: Math.max(6, (m.finished / maxMonth) * 110), backgroundColor: '#FF8A5B' }]} />
            <Text>{m.label}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.rowBetween, { marginTop: 18 }]}>
        <Pressable onPress={() => moveMonth(-1)} accessibilityRole="button"><Text style={{ fontSize: 22 }}>◀</Text></Pressable>
        <Text style={[styles.sectionTitle, { marginTop: 0 }]}>{calYear}년 {calMonth}월 독서 달력</Text>
        <Pressable onPress={() => moveMonth(1)} accessibilityRole="button"><Text style={{ fontSize: 22 }}>▶</Text></Pressable>
      </View>
      <View style={[styles.card, { marginTop: 10 }]}>
        <View style={styles.calendarRow}>
          {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
            <Text key={d} style={[styles.calendarCell, styles.muted]}>{d}</Text>
          ))}
        </View>
        <View style={styles.calendarWrap}>
          {cells.map((cell, i) => (
            <View key={i} style={styles.calendarCellBox}>
              {cell.day !== null && (
                <View style={[
                  styles.calendarDay,
                  cell.count > 0 && { backgroundColor: cell.finished ? '#FFC24B' : '#C9BBFF' },
                  cell.date === today && { borderWidth: 2, borderColor: '#6C4CF1' },
                ]}>
                  <Text style={{ fontWeight: cell.count > 0 ? '800' : '400' }}>{cell.day}</Text>
                  {cell.count > 0 && <Text style={{ fontSize: 9 }}>{cell.finished ? '🏁' : '📖'}</Text>}
                </View>
              )}
            </View>
          ))}
        </View>
        <Text style={[styles.muted, { marginTop: 8 }]}>📖 읽은 날 · 🏁 완독한 날</Text>
      </View>
    </View>
  );
}

function RewardsScreen({ logs }: { logs: ReadingLog[] }) {
  const summary = summarize(logs);
  const stickers = rewardStates(STICKERS, summary);
  const badges = rewardStates(BADGES, summary);
  return (
    <View>
      <Text style={styles.greeting}>스티커와 뱃지 모으기</Text>
      <Text style={styles.sectionTitle}>스티커 {stickers.filter((s) => s.unlocked).length}/{STICKERS.length}</Text>
      <View style={styles.rewardGrid}>
        {stickers.map(({ def, unlocked }) => (
          <View key={def.id} style={[styles.rewardCard, !unlocked && { opacity: 0.35 }]}>
            <Text style={{ fontSize: 40 }}>{unlocked ? def.emoji : '🔒'}</Text>
            <Text style={{ fontWeight: '800', textAlign: 'center' }}>{def.name}</Text>
            <Text style={[styles.muted, { textAlign: 'center', fontSize: 11 }]}>{def.description}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.sectionTitle}>뱃지 {badges.filter((b) => b.unlocked).length}/{BADGES.length}</Text>
      <View style={styles.rewardGrid}>
        {badges.map(({ def, unlocked }) => (
          <View key={def.id} style={[styles.rewardCard, !unlocked && { opacity: 0.35 }]}>
            <Text style={{ fontSize: 36 }}>{unlocked ? def.emoji : '🔒'}</Text>
            <Text style={{ fontWeight: '800', textAlign: 'center' }}>{def.name}</Text>
            <Text style={[styles.muted, { textAlign: 'center', fontSize: 11 }]}>{def.description}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function SettingsScreen({ settings, onChange, onReset }: {
  settings: Settings; onChange: (s: Settings) => void; onReset: () => Promise<void>;
}) {
  const [name, setName] = useState(settings.childName);
  const [daily, setDaily] = useState(String(settings.dailyGoalMinutes));
  const [weekly, setWeekly] = useState(String(settings.weeklyGoalBooks));
  const keys = useMemo(getBookSearchKeys, []);
  const save = () => {
    onChange({
      childName: name.trim(),
      dailyGoalMinutes: Math.max(1, Number(daily) || DEFAULT_SETTINGS.dailyGoalMinutes),
      weeklyGoalBooks: Math.max(1, Number(weekly) || DEFAULT_SETTINGS.weeklyGoalBooks),
    });
    Alert.alert('저장 완료', '설정을 저장했어요.');
  };
  return (
    <View>
      <Text style={styles.greeting}>설정</Text>
      <Text style={styles.label}>아이 이름 (선택)</Text>
      <TextInput style={styles.input} placeholder="이름을 입력하면 홈에 표시돼요" value={name} onChangeText={setName} />
      <Text style={styles.label}>하루 목표 시간(분)</Text>
      <TextInput style={styles.input} keyboardType="number-pad" value={daily} onChangeText={(v) => setDaily(v.replace(/[^0-9]/g, ''))} />
      <Text style={styles.label}>주간 완독 목표(권)</Text>
      <TextInput style={styles.input} keyboardType="number-pad" value={weekly} onChangeText={(v) => setWeekly(v.replace(/[^0-9]/g, ''))} />
      <Pressable style={styles.primaryButton} onPress={save} accessibilityRole="button">
        <Text style={styles.primaryButtonText}>설정 저장</Text>
      </Pressable>
      <View style={[styles.card, { marginTop: 20 }]}>
        <Text style={styles.cardTitle}>개인정보 안내</Text>
        <Text style={styles.muted}>
          독서 기록과 설정은 이 기기에만 저장돼요. 계정·광고가 없고, 기록을 서버로 보내지 않아요.
          표지 사진 글자 인식(OCR)은 기기 안에서 수행되며 사진은 외부로 전송되지 않아요.
          책을 찾을 때만 검색어(ISBN 또는 읽은 제목)가 도서 검색 서비스(Google Books, Open Library
          {keys.kakaoRestApiKey ? ', 카카오 책 검색' : ''}
          {keys.naverClientId ? ', 네이버 책 검색' : ''})로 전송되고, 선택한 표지 이미지를 불러와요.
        </Text>
      </View>
      <Pressable
        style={[styles.secondaryButton, { marginTop: 16, borderColor: '#E53935' }]}
        onPress={() => Alert.alert('데이터 초기화', '모든 독서 기록과 설정을 지울까요? 되돌릴 수 없어요.', [
          { text: '취소', style: 'cancel' },
          {
            text: '모두 지우기', style: 'destructive',
            onPress: () => {
              void onReset().then(() => {
                setName('');
                setDaily(String(DEFAULT_SETTINGS.dailyGoalMinutes));
                setWeekly(String(DEFAULT_SETTINGS.weeklyGoalBooks));
              });
            },
          },
        ])}
        accessibilityRole="button"
      >
        <Text style={[styles.secondaryButtonText, { color: '#E53935' }]}>모든 데이터 초기화</Text>
      </Pressable>
    </View>
  );
}

function CelebrationModal({ celebration, onClose }: { celebration: Celebration | null; onClose: () => void }) {
  if (!celebration) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={{ fontSize: 56, textAlign: 'center' }}>🎉</Text>
          <Text style={[styles.greeting, { textAlign: 'center' }]}>+{celebration.gainedXp} XP 획득!</Text>
          {celebration.leveledUp && (
            <Text style={styles.celebrationText}>⬆️ 레벨 {celebration.newLevel.current.level} {celebration.newLevel.current.name} 달성!</Text>
          )}
          {celebration.newStickers.map((s) => (
            <Text key={s.id} style={styles.celebrationText}>{s.emoji} 새 스티커: {s.name}</Text>
          ))}
          {celebration.newBadges.map((b) => (
            <Text key={b.id} style={styles.celebrationText}>{b.emoji} 새 뱃지: {b.name}</Text>
          ))}
          {!celebration.leveledUp && celebration.newStickers.length === 0 && celebration.newBadges.length === 0 && (
            <Text style={styles.celebrationText}>잘했어요! 다음 보상까지 조금만 더 읽어봐요.</Text>
          )}
          <Pressable style={styles.primaryButton} onPress={onClose} accessibilityRole="button">
            <Text style={styles.primaryButtonText}>좋아요!</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function DetailModal({ log, onClose, onEdit, onDelete }: {
  log: ReadingLog | null; onClose: () => void; onEdit: (log: ReadingLog) => void; onDelete: (log: ReadingLog) => void;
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
            <Text style={[styles.greeting, { textAlign: 'center', marginTop: 12 }]}>{log.title}</Text>
            <Text style={[styles.muted, { textAlign: 'center' }]}>
              {[log.author, log.publisher, log.genre].filter(Boolean).join(' · ')}
            </Text>
            {log.isbn ? <Text style={[styles.muted, { textAlign: 'center' }]}>ISBN {log.isbn}</Text> : null}
            <Text style={{ textAlign: 'center', marginTop: 10, lineHeight: 22 }}>
              {log.date} · {log.pages}페이지 · {log.minutes}분{'\n'}
              {log.finished ? '🏁 완독했어요' : '📖 읽는 중이에요'}
              {log.rating ? `\n${'⭐'.repeat(log.rating)}` : ''}
              {log.totalPages ? `\n전체 ${log.totalPages}쪽` : ''}
            </Text>
            {log.note ? <Text style={{ textAlign: 'center', marginTop: 10, fontSize: 16 }}>“{log.note}”</Text> : null}
            <Pressable style={styles.primaryButton} onPress={() => onEdit(log)} accessibilityRole="button">
              <Text style={styles.primaryButtonText}>기록 고치기</Text>
            </Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => onDelete(log)} accessibilityRole="button">
              <Text style={[styles.secondaryButtonText, { color: '#E53935' }]}>기록 삭제</Text>
            </Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={onClose} accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>닫기</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8EC' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: { paddingHorizontal: 20, paddingBottom: 10 },
  headerTitle: { fontSize: 26, fontWeight: '900', color: '#3B2A6D' },
  headerSub: { color: '#7A6FA0', fontWeight: '700', marginTop: 2 },
  body: { flex: 1 },
  bodyContent: { padding: 20, paddingBottom: 32 },
  greeting: { fontSize: 22, fontWeight: '900', color: '#3B2A6D', marginBottom: 14 },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: '#3B2A6D', marginTop: 20, marginBottom: 10 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 10,
    shadowColor: '#3B2A6D', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#2E2452' },
  muted: { color: '#7A6FA0', marginTop: 2, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badgeText: { fontWeight: '900', color: '#6C4CF1' },
  progressTrack: { height: 12, borderRadius: 6, backgroundColor: 'rgba(108,76,241,0.15)', overflow: 'hidden', marginTop: 8 },
  progressFill: { height: '100%', borderRadius: 6 },
  primaryButton: { backgroundColor: '#6C4CF1', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 14 },
  primaryButtonText: { color: '#fff', fontSize: 17, fontWeight: '900' },
  secondaryButton: {
    borderWidth: 2, borderColor: '#6C4CF1', borderRadius: 14, paddingVertical: 11,
    alignItems: 'center', backgroundColor: '#FFFFFF',
  },
  secondaryButtonText: { color: '#6C4CF1', fontWeight: '800' },
  label: { fontWeight: '800', color: '#3B2A6D', marginTop: 16, marginBottom: 6 },
  input: {
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E3D9FF', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1.5, borderColor: '#C9BBFF', borderRadius: 999, paddingHorizontal: 12,
    paddingVertical: 7, marginRight: 8, marginBottom: 8, backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: '#6C4CF1', borderColor: '#6C4CF1' },
  chipText: { color: '#3B2A6D', fontWeight: '700' },
  chipTextActive: { color: '#fff', fontWeight: '800' },
  candidateRow: {
    flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#EFE9FF',
    paddingVertical: 10, marginTop: 6,
  },
  shelfGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  shelfCard: { width: '31%', minWidth: 104, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 10, alignItems: 'center' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16 },
  statValue: { fontSize: 26, fontWeight: '900', color: '#3B2A6D', marginTop: 4 },
  barChart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', minHeight: 170 },
  barColumn: { alignItems: 'center', flex: 1, gap: 4 },
  bar: { width: 26, borderRadius: 8, backgroundColor: '#6C4CF1' },
  calendarRow: { flexDirection: 'row' },
  calendarWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarCell: { width: '14.28%', textAlign: 'center', fontWeight: '700', marginBottom: 6 },
  calendarCellBox: { width: '14.28%', alignItems: 'center', marginBottom: 6 },
  calendarDay: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rewardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rewardCard: { width: '31%', minWidth: 100, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, alignItems: 'center', gap: 4 },
  tabBar: {
    flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#EFE9FF',
    paddingTop: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 2 },
  tabLabel: { fontSize: 12, color: '#7A6FA0', fontWeight: '700' },
  tabLabelActive: { color: '#6C4CF1', fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(46,36,82,0.45)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFF8EC', borderRadius: 24, padding: 22 },
  celebrationText: { fontSize: 17, fontWeight: '800', textAlign: 'center', marginTop: 8, color: '#3B2A6D' },
});
