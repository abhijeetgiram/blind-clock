/**
 * Returns today's local date key in YYYY-MM-DD format.
 */
export function getTodayDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Simple deterministic PRNG (Mulberry32) seeded by an integer.
 */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Converts a YYYY-MM-DD string into a numeric seed.
 */
function hashDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Generates 5 deterministic target times (between 3.0s and 9.0s) for a given date.
 */
export function getDailyTargetsMs(
  dateKey: string = getTodayDateKey(),
): number[] {
  const rand = mulberry32(hashDateKey(dateKey));
  const targets: number[] = [];

  for (let i = 0; i < 5; i++) {
    const tenths = Math.floor(rand() * 61) + 30; // 30 to 90 -> 3.0s to 9.0s
    targets.push(tenths * 100);
  }

  return targets;
}
