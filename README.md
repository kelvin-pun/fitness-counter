# Fitness Interval & Endurance Counter

A mobile-first HTML5 fitness interval timer and endurance countdown built for Android Chrome and iOS Safari (with offline PWA support).

## Features

### 1. Independent Work & Rest Intervals with Customizable Loops & Rounds
- **Work Section (`30s` – `60s`):** Independently adjust work time from 30 seconds to 1 minute via slider or `+/-5s` steppers.
- **Rest Section (`0s` – `60s`):** Independently adjust rest time from 0 seconds (back-to-back rounds) to 1 minute via slider or `+/-5s` steppers.
- **Loop Selector (`1`–`5`, or Continuous `∞`):** Choose how many loops to execute.
- **Rounds Selector (`1`–`8`):** Choose how many rounds per loop.
- **Default:** **`2 Loops × 5 Rounds`** (`45s` work / `15s` rest) with a 1-minute rest break between loops.

### 2. Persistent Saved Presets (6 Default Slots, Up to 12 Saved)
- **One-Tap Recall:** Preloaded with 6 starter presets and supports saving up to **12 custom presets** (both `Rounds & Sets` and `Long Section` workouts).
- **Retained Across Revisits:** All saved presets and your last active timer settings are automatically stored in `localStorage` and restored when you revisit the page or reopen the iPhone Home Screen app.
- **Edit & Overwrite:** Tap **`+ Save`** to save your current configuration with a custom name, or tap **`Edit`** to overwrite (`↻`) or delete (`✕`) existing presets without accidental taps during workouts.

### 3. Long Section Countdown (`1` to `15` Minutes, `8m` Default)
- **Customizable Duration:** Quick adjustment via slider, `+/-1m` steppers, or chips (`15m`, `10m`, `8m`, `5m`, `3m`, `1m`).
- **Clean Synthesizer Audio:**
  - 3-second amber "GET READY" initial countdown.
  - 3-2-1 countdown warning pips before switches and section completion.
  - Dual-oscillator harmonic start, transition, rest, and victory beeps. No voice speech.

### 4. High-Output Synthesizer & Offline PWA
- Web Audio API synth with dynamic range compressor maximizer (`MAX`, `HIGH`, `MED`) designed to cut through gym noise.
- Screen Wake Lock API keeps your smartphone screen awake during workouts.
- Service Worker (`sw.js`) caches all app assets for 100% offline iPhone Home Screen usage.
