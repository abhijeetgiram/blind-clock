import React, { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import {
  AccuracyGrade,
  evaluateRound,
  formatDelta,
  formatSeconds,
  generateRandomTargetMs,
  nowMs,
  RoundResult,
} from "../engine/clockEngine";
import { getDailyTargetsMs, getTodayDateKey } from "../engine/dailySeed";
import {
  DailyRecord,
  getBestDeltaMs,
  getDailyRecord,
  saveBestDeltaIfBetter,
  saveDailyRecord,
} from "../storage/statsStorage";

type GameMode = "QUICK" | "DAILY";
type GamePhase = "IDLE" | "RUNNING" | "RESULT" | "DAILY_SUMMARY";

const GRADE_COLORS: Record<AccuracyGrade, string> = {
  BULLSEYE: "#22C55E", // Green
  SHARP: "#38BDF8", // Sky blue
  CLOSE: "#F59E0B", // Amber
  OFF: "#EF4444", // Red
};

function triggerHaptic(type: "start" | "stop" | "bullseye") {
  if (Platform.OS === "web") return;
  if (type === "start") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } else if (type === "stop") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  } else {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
  }
}

export default function GameScreen() {
  const [mode, setMode] = useState<GameMode>("QUICK");
  const [phase, setPhase] = useState<GamePhase>("IDLE");

  // Target & timing state
  const [targetMs, setTargetMs] = useState<number>(() =>
    generateRandomTargetMs(),
  );
  const [displayElapsedMs, setDisplayElapsedMs] = useState<number>(0);
  const [lastResult, setLastResult] = useState<RoundResult | null>(null);

  // Persistence state
  const [bestDeltaMs, setBestDeltaMs] = useState<number | null>(null);
  const [dailyTargets] = useState<number[]>(() => getDailyTargetsMs());
  const [dailyIndex, setDailyIndex] = useState<number>(0);
  const [dailyResults, setDailyResults] = useState<RoundResult[]>([]);
  const [savedDaily, setSavedDaily] = useState<DailyRecord | null>(null);

  // High-precision timer refs
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  // Reanimated opacity for the visible-to-blind clock fade
  const timerOpacity = useSharedValue(1);

  const animatedTimerStyle = useAnimatedStyle(() => ({
    opacity: timerOpacity.value,
  }));

  // Load persisted stats on mount
  useEffect(() => {
    const todayKey = getTodayDateKey();
    getBestDeltaMs().then(setBestDeltaMs);
    getDailyRecord(todayKey).then(setSavedDaily);
  }, []);

  // Clean up animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const stopRafLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const switchMode = (nextMode: GameMode) => {
    if (phase === "RUNNING") return; // Lock mode switching mid-round
    stopRafLoop();
    cancelAnimation(timerOpacity);
    timerOpacity.value = 1;
    setMode(nextMode);
    setLastResult(null);
    setDisplayElapsedMs(0);

    if (nextMode === "QUICK") {
      setTargetMs(generateRandomTargetMs());
      setPhase("IDLE");
    } else {
      if (savedDaily) {
        setPhase("DAILY_SUMMARY");
      } else {
        setDailyIndex(0);
        setDailyResults([]);
        setTargetMs(dailyTargets[0]);
        setPhase("IDLE");
      }
    }
  };

  const startRound = () => {
    triggerHaptic("start");
    startTimeRef.current = nowMs();
    setDisplayElapsedMs(0);
    setLastResult(null);
    setPhase("RUNNING");

    // Show timer clearly for 0.6s, then fade completely to 0 by 1.0s
    cancelAnimation(timerOpacity);
    timerOpacity.value = 1;
    timerOpacity.value = withDelay(
      600,
      withTiming(0, { duration: 400, easing: Easing.out(Easing.quad) }),
    );

    // Update visible counter only during the first ~1.2s while fading out
    const tick = () => {
      const elapsed = nowMs() - startTimeRef.current;
      if (elapsed <= 1200) {
        setDisplayElapsedMs(elapsed);
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const stopRound = async () => {
    const actualMs = nowMs() - startTimeRef.current;
    stopRafLoop();
    cancelAnimation(timerOpacity);
    timerOpacity.value = 1;

    const result = evaluateRound(targetMs, actualMs);
    setDisplayElapsedMs(actualMs);
    setLastResult(result);

    if (result.grade === "BULLSEYE") {
      triggerHaptic("bullseye");
    } else {
      triggerHaptic("stop");
    }

    const updatedBest = await saveBestDeltaIfBetter(result.absDeltaMs);
    setBestDeltaMs(updatedBest);

    if (mode === "DAILY") {
      const nextResults = [...dailyResults, result];
      setDailyResults(nextResults);

      if (nextResults.length === dailyTargets.length) {
        const avgAbsDeltaMs =
          nextResults.reduce((sum, r) => sum + r.absDeltaMs, 0) /
          nextResults.length;
        const record: DailyRecord = {
          dateKey: getTodayDateKey(),
          avgAbsDeltaMs: Math.round(avgAbsDeltaMs),
          deltasMs: nextResults.map((r) => Math.round(r.deltaMs)),
        };
        await saveDailyRecord(record);
        setSavedDaily(record);
      }
    }

    setPhase("RESULT");
  };

  const handleNext = () => {
    setLastResult(null);
    setDisplayElapsedMs(0);

    if (mode === "QUICK") {
      setTargetMs(generateRandomTargetMs());
      setPhase("IDLE");
      return;
    }

    // Daily mode progression
    const nextIdx = dailyIndex + 1;
    if (nextIdx < dailyTargets.length) {
      setDailyIndex(nextIdx);
      setTargetMs(dailyTargets[nextIdx]);
      setPhase("IDLE");
    } else {
      setPhase("DAILY_SUMMARY");
    }
  };

  const handleMainPress = () => {
    if (phase === "IDLE") {
      startRound();
    } else if (phase === "RUNNING") {
      stopRound();
    } else if (phase === "RESULT") {
      handleNext();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar: Mode Switcher + Best Score */}
      <View style={styles.header}>
        <View style={styles.modeSwitch}>
          <Pressable
            onPress={() => switchMode("QUICK")}
            style={[styles.modeBtn, mode === "QUICK" && styles.modeBtnActive]}
          >
            <Text
              style={[
                styles.modeBtnText,
                mode === "QUICK" && styles.modeBtnTextActive,
              ]}
            >
              Quick Play
            </Text>
          </Pressable>
          <Pressable
            onPress={() => switchMode("DAILY")}
            style={[styles.modeBtn, mode === "DAILY" && styles.modeBtnActive]}
          >
            <Text
              style={[
                styles.modeBtnText,
                mode === "DAILY" && styles.modeBtnTextActive,
              ]}
            >
              Daily 5
            </Text>
          </Pressable>
        </View>

        <Text style={styles.bestText}>
          {bestDeltaMs !== null
            ? `Best ±${(bestDeltaMs / 1000).toFixed(2)}s`
            : "Best —"}
        </Text>
      </View>

      {/* Main Interactive Arena */}
      {phase === "DAILY_SUMMARY" && savedDaily ? (
        <View style={styles.summaryContainer}>
          <Text style={styles.subtitle}>DAILY CHALLENGE COMPLETE</Text>
          <Text style={styles.summaryScore}>
            ±{(savedDaily.avgAbsDeltaMs / 1000).toFixed(2)}s
          </Text>
          <Text style={styles.summaryLabel}>
            Average Error ({savedDaily.dateKey})
          </Text>

          <View style={styles.breakdownList}>
            {savedDaily.deltasMs.map((delta, idx) => (
              <View key={idx} style={styles.breakdownRow}>
                <Text style={styles.breakdownRound}>
                  Round {idx + 1} ({formatSeconds(dailyTargets[idx])})
                </Text>
                <Text style={styles.breakdownDelta}>{formatDelta(delta)}</Text>
              </View>
            ))}
          </View>

          <Pressable
            style={styles.secondaryBtn}
            onPress={() => switchMode("QUICK")}
          >
            <Text style={styles.secondaryBtnText}>Play Quick Mode</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable style={styles.arena} onPress={handleMainPress}>
          {/* Round Indicator for Daily Mode */}
          {mode === "DAILY" && (
            <Text style={styles.roundBadge}>
              ROUND {dailyIndex + 1} OF {dailyTargets.length}
            </Text>
          )}

          {/* Target Display */}
          <Text style={styles.label}>TARGET</Text>
          <Text style={styles.targetText}>{formatSeconds(targetMs)}</Text>

          {/* Center Clock / Result Readout */}
          <View style={styles.centerBox}>
            {phase === "IDLE" && (
              <Text style={styles.promptText}>Tap anywhere to start</Text>
            )}

            {phase === "RUNNING" && (
              <Animated.View style={[styles.runningBox, animatedTimerStyle]}>
                <Text style={styles.liveClock}>
                  {formatSeconds(displayElapsedMs)}
                </Text>
              </Animated.View>
            )}

            {phase === "RESULT" && lastResult && (
              <View style={styles.resultBox}>
                <Text
                  style={[
                    styles.gradeText,
                    { color: GRADE_COLORS[lastResult.grade] },
                  ]}
                >
                  {lastResult.grade}
                </Text>
                <Text style={styles.actualClock}>
                  {formatSeconds(lastResult.actualMs)}
                </Text>
                <Text style={styles.deltaText}>
                  {formatDelta(lastResult.deltaMs)}{" "}
                  {lastResult.deltaMs < 0 ? "(early)" : "(late)"}
                </Text>
              </View>
            )}
          </View>

          {/* Bottom Hint */}
          <Text style={styles.footerHint}>
            {phase === "IDLE" &&
              "Clock fades out after 1.00s. Trust your internal rhythm."}
            {phase === "RUNNING" && "Tap anywhere when you hit the target"}
            {phase === "RESULT" &&
              (mode === "DAILY" && dailyIndex === dailyTargets.length - 1
                ? "Tap anywhere to view Daily Summary"
                : "Tap anywhere for next target")}
          </Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090B",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: "#18181B",
    borderRadius: 10,
    padding: 3,
  },
  modeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  modeBtnActive: {
    backgroundColor: "#27272A",
  },
  modeBtnText: {
    color: "#71717A",
    fontSize: 13,
    fontWeight: "600",
  },
  modeBtnTextActive: {
    color: "#FAFAFA",
  },
  bestText: {
    color: "#A1A1AA",
    fontSize: 13,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  arena: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  roundBadge: {
    color: "#38BDF8",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  label: {
    color: "#71717A",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 8,
  },
  targetText: {
    color: "#FAFAFA",
    fontSize: 64,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  centerBox: {
    height: 180,
    justifyContent: "center",
    alignItems: "center",
  },
  promptText: {
    color: "#A1A1AA",
    fontSize: 18,
    fontWeight: "500",
  },
  runningBox: {
    alignItems: "center",
  },
  liveClock: {
    color: "#E4E4E7",
    fontSize: 48,
    fontWeight: "300",
    fontVariant: ["tabular-nums"],
  },
  resultBox: {
    alignItems: "center",
  },
  gradeText: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 8,
  },
  actualClock: {
    color: "#FAFAFA",
    fontSize: 46,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  deltaText: {
    color: "#A1A1AA",
    fontSize: 16,
    fontWeight: "500",
    marginTop: 6,
    fontVariant: ["tabular-nums"],
  },
  footerHint: {
    color: "#52525B",
    fontSize: 13,
    textAlign: "center",
  },
  summaryContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  subtitle: {
    color: "#38BDF8",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.8,
  },
  summaryScore: {
    color: "#FAFAFA",
    fontSize: 56,
    fontWeight: "800",
    marginTop: 12,
    fontVariant: ["tabular-nums"],
  },
  summaryLabel: {
    color: "#71717A",
    fontSize: 14,
    marginTop: 4,
    marginBottom: 32,
  },
  breakdownList: {
    width: "100%",
    backgroundColor: "#18181B",
    borderRadius: 14,
    padding: 16,
    gap: 12,
    marginBottom: 32,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  breakdownRound: {
    color: "#A1A1AA",
    fontSize: 14,
  },
  breakdownDelta: {
    color: "#FAFAFA",
    fontSize: 14,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  secondaryBtn: {
    backgroundColor: "#FAFAFA",
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
  },
  secondaryBtnText: {
    color: "#09090B",
    fontSize: 15,
    fontWeight: "700",
  },
});
