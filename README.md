# Blind Clock

A minimalist internal time-sense game built with **React Native, Expo, and TypeScript**. Tap to start, watch the timer fade away after `1.00s`, and stop the clock purely by feel as close to the target millisecond as possible.

<p align="center">
  <img src="./docs/screenshot.jpg" alt="Blind Clock Gameplay Screenshot" width="280" />
</p>

## Features

- **Quick Play:** Random targets between `3.00s` and `9.00s` with instant delta feedback (`early` / `late`) and accuracy grading (`BULLSEYE`, `SHARP`, `CLOSE`, `OFF`).
- **Daily 5 Challenge:** A deterministic, date-seeded 5-round daily sequence (using a Mulberry32 PRNG) so every player gets the exact same targets each day—zero backend required.
- **Tactile & Local-First:** Subtle haptic feedback via `expo-haptics`, smooth `1.00s` fade-out animations with `react-native-reanimated`, and offline personal-best / daily record persistence via `AsyncStorage`.

## Engineering Highlights

- **Jitter-Free Monotonic Timing:** Uses `performance.now()` timestamp deltas rather than `setInterval` counters so JS thread frame drops never skew millisecond accuracy.
- **React Native New Architecture & Hermes:** Built on Expo's modern runtime with JSI, Fabric, TurboModules, Codegen, and Hermes enabled out of the box.
- **Decoupled Architecture:** Pure TypeScript game logic (`src/engine/`) and storage wrappers (`src/storage/`) are separated from the React Native UI state machine (`IDLE → RUNNING → RESULT`).
- **Play Store Release Pipeline:** Configured for EAS Build (`.apk` preview builds and signed `.aab` production bundles), Google Play App Signing, and structured `version` / `versionCode` releases.

## Project Structure

```text
blind-clock/
├── App.tsx                  # SafeAreaProvider + StatusBar entry
├── app.json                 # Expo config, Android package ID & versionCode
├── eas.json                 # EAS Build profiles (preview APK & production AAB)
├── docs/
│   └── screenshot.jpg       # App preview
└── src/
    ├── engine/
    │   ├── clockEngine.ts   # Monotonic timing math, delta scoring & grading
    │   └── dailySeed.ts     # Deterministic date-based target generator
    ├── storage/
    │   └── statsStorage.ts  # AsyncStorage wrapper for best delta & daily records
    └── screens/
        └── GameScreen.tsx   # Game state machine, Reanimated fade & haptics