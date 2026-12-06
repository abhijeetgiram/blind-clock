import AsyncStorage from "@react-native-async-storage/async-storage";

const BEST_DELTA_KEY = "@blind_clock_best_delta_ms";
const DAILY_RESULT_PREFIX = "@blind_clock_daily_";

export interface DailyRecord {
  dateKey: string;
  avgAbsDeltaMs: number;
  deltasMs: number[];
}

export async function getBestDeltaMs(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(BEST_DELTA_KEY);
    return raw !== null ? Number(raw) : null;
  } catch {
    return null;
  }
}

export async function saveBestDeltaIfBetter(
  absDeltaMs: number,
): Promise<number> {
  try {
    const current = await getBestDeltaMs();
    if (current === null || absDeltaMs < current) {
      await AsyncStorage.setItem(
        BEST_DELTA_KEY,
        String(Math.round(absDeltaMs)),
      );
      return Math.round(absDeltaMs);
    }
    return current;
  } catch {
    return Math.round(absDeltaMs);
  }
}

export async function getDailyRecord(
  dateKey: string,
): Promise<DailyRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(`${DAILY_RESULT_PREFIX}${dateKey}`);
    return raw ? (JSON.parse(raw) as DailyRecord) : null;
  } catch {
    return null;
  }
}

export async function saveDailyRecord(record: DailyRecord): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${DAILY_RESULT_PREFIX}${record.dateKey}`,
      JSON.stringify(record),
    );
  } catch {
    // Fail silently if storage is unavailable
  }
}
