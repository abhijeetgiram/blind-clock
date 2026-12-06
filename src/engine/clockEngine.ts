export type AccuracyGrade = "BULLSEYE" | "SHARP" | "CLOSE" | "OFF";

export interface RoundResult {
  targetMs: number;
  actualMs: number;
  /** Positive = stopped late (slow), Negative = stopped early (fast) */
  deltaMs: number;
  absDeltaMs: number;
  grade: AccuracyGrade;
}

/**
 * Generates a random target time between 3.00s and 9.00s (in 100ms increments
 * so the target looks clean, e.g., 5.40s instead of 5.437s).
 */
export function generateRandomTargetMs(): number {
  const minTenths = 30; // 3.0s
  const maxTenths = 90; // 9.0s
  const tenths =
    Math.floor(Math.random() * (maxTenths - minTenths + 1)) + minTenths;
  return tenths * 100;
}

/**
 * Evaluates how close the player's stop time was to the target.
 */
export function evaluateRound(targetMs: number, actualMs: number): RoundResult {
  const deltaMs = actualMs - targetMs;
  const absDeltaMs = Math.abs(deltaMs);

  let grade: AccuracyGrade = "OFF";
  if (absDeltaMs <= 50) {
    grade = "BULLSEYE"; // Within ±0.05s
  } else if (absDeltaMs <= 150) {
    grade = "SHARP"; // Within ±0.15s
  } else if (absDeltaMs <= 350) {
    grade = "CLOSE"; // Within ±0.35s
  }

  return {
    targetMs,
    actualMs,
    deltaMs,
    absDeltaMs,
    grade,
  };
}

/**
 * Formats milliseconds into seconds with 2 decimal places (e.g., 5420 -> "5.42s").
 */
export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * Formats signed delta (e.g., -40 -> "-0.04s", 120 -> "+0.12s").
 */
export function formatDelta(deltaMs: number): string {
  const sign = deltaMs >= 0 ? "+" : "-";
  return `${sign}${(Math.abs(deltaMs) / 1000).toFixed(2)}s`;
}

/**
 * Monotonic high-resolution timestamp in milliseconds.
 * Falls back to Date.now() if performance.now() is unavailable.
 */
export function nowMs(): number {
  if (
    typeof globalThis.performance !== "undefined" &&
    typeof globalThis.performance.now === "function"
  ) {
    return globalThis.performance.now();
  }
  return Date.now();
}
