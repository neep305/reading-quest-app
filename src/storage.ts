import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReadingLog, Settings } from './types';
import { DEFAULT_SETTINGS } from './types';

const LOGS_KEY = 'reading-quest:logs:v1';
const SETTINGS_KEY = 'reading-quest:settings:v1';

/** 모든 데이터는 기기 로컬(AsyncStorage)에만 저장된다. 서버 전송 없음. */
export async function loadLogs(): Promise<ReadingLog[]> {
  try {
    const raw = await AsyncStorage.getItem(LOGS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReadingLog[]) : [];
  } catch {
    return [];
  }
}

export async function saveLogs(logs: ReadingLog[]): Promise<void> {
  await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs));
}

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function clearAllData(): Promise<void> {
  await AsyncStorage.multiRemove([LOGS_KEY, SETTINGS_KEY]);
}
