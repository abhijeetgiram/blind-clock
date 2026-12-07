# Changelog

All notable changes to **Blind Clock** are documented in this file.

## [1.0.0] - 2026-12-07 (`versionCode: 1`)
### Added
- **Quick Play mode:** Random `3.00s`–`9.00s` targets with jitter-free `performance.now()` timing and accuracy grading (`BULLSEYE`, `SHARP`, `CLOSE`, `OFF`).
- **Daily 5 Challenge:** Deterministic date-seeded 5-round daily sequence using a Mulberry32 PRNG.
- **Polish & Persistence:** Smooth `1.00s` clock fade-out via `react-native-reanimated`, haptic feedback via `expo-haptics`, and offline personal-best storage via `AsyncStorage`.
- **Play Store Pipeline:** Configured EAS Build (`.aab`), Play App Signing, custom dark-mode app icon, and native splash screen.