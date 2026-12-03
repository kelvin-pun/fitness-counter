/**
 * ============================================================================
 * FITNESS COUNTER & ENDURANCE TIMER
 * Supports:
 * 1. Independent Work (30s–60s) & Rest (0s–60s) Intervals with Customizable
 *    Loops (1-5, Continuous) and Rounds per Loop (1-8), Default: 2 × 5
 * 2. 1-Minute Rest Break between Loops
 * 3. Long Section Countdown (1 to 15 min, 8-min default)
 * 4. Persistent User-Saved Presets (6+ entries via localStorage)
 * 5. High-Output Synthesizer Beeps & Fanfare (MAX / HIGH / MED)
 * ============================================================================
 */

/**
 * ============================================================================
 * 1. HIGH-OUTPUT WEB AUDIO API SYNTHESIZER
 * ============================================================================
 */
class BeepAudioEngine {
  constructor() {
    this.ctx = null;
    this.compressor = null;
    this.masterGain = null;

    this.gainModes = [
      { label: 'MAX', value: 1.35 },
      { label: 'HIGH', value: 0.90 },
      { label: 'MED', value: 0.50 }
    ];
    this.gainIndex = 0;
  }

  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.gainModes[this.gainIndex].value, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setGainIndex(idx) {
    const clamped = Math.max(0, Math.min(this.gainModes.length - 1, parseInt(idx, 10) || 0));
    this.gainIndex = clamped;
    const mode = this.gainModes[this.gainIndex];
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(mode.value, this.ctx.currentTime);
    }
    return mode.label;
  }

  cycleGainMode() {
    return this.setGainIndex((this.gainIndex + 1) % this.gainModes.length);
  }

  playHarmonicTone(freq, startTime, duration, primaryType = 'square', subType = 'sawtooth') {
    if (!this.ctx) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();

    osc1.type = primaryType;
    osc1.frequency.setValueAtTime(freq, startTime);

    osc2.type = subType;
    osc2.frequency.setValueAtTime(freq * 1.5, startTime);

    noteGain.gain.setValueAtTime(0.001, startTime);
    noteGain.gain.exponentialRampToValueAtTime(0.95, startTime + 0.008);
    noteGain.gain.setValueAtTime(0.95, startTime + duration - 0.025);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(noteGain);
    osc2.connect(noteGain);
    noteGain.connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.01);
    osc2.stop(startTime + duration + 0.01);
  }

  playCountdownPip() {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playHarmonicTone(1244.5, now, 0.13, 'square', 'triangle');
    if (navigator.vibrate) navigator.vibrate(45);
  }

  playStartBeep() {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playHarmonicTone(1046.5, now, 0.13, 'square', 'sawtooth');
    this.playHarmonicTone(1046.5, now + 0.16, 0.13, 'square', 'sawtooth');
    this.playHarmonicTone(1567.98, now + 0.32, 0.32, 'square', 'sawtooth');
    if (navigator.vibrate) navigator.vibrate([120, 50, 200]);
  }

  playTransitionBeep() {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playHarmonicTone(1174.66, now, 0.16, 'square', 'sawtooth');
    this.playHarmonicTone(783.99, now + 0.20, 0.30, 'square', 'sawtooth');
    if (navigator.vibrate) navigator.vibrate([90, 50, 140]);
  }

  playRestBeep() {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playHarmonicTone(880.0, now, 0.18, 'triangle', 'sine');
    this.playHarmonicTone(659.25, now + 0.20, 0.25, 'triangle', 'sine');
    this.playHarmonicTone(523.25, now + 0.42, 0.40, 'triangle', 'sine');
    if (navigator.vibrate) navigator.vibrate([150, 60, 250]);
  }

  playFinishBeep() {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playHarmonicTone(523.25, now, 0.15, 'square', 'sawtooth');
    this.playHarmonicTone(659.25, now + 0.16, 0.15, 'square', 'sawtooth');
    this.playHarmonicTone(783.99, now + 0.32, 0.15, 'square', 'sawtooth');
    this.playHarmonicTone(1046.50, now + 0.48, 0.45, 'square', 'sawtooth');
    if (navigator.vibrate) navigator.vibrate([200, 80, 400]);
  }
}

const beepEngine = new BeepAudioEngine();

/**
 * ============================================================================
 * 2. SCREEN WAKE LOCK
 * ============================================================================
 */
let wakeLockSentinel = null;
const wakeLockIndicator = document.getElementById('wakeLockIndicator');

async function requestWakeLock() {
  if ('wakeLock' in navigator) {
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockIndicator.style.background = '#10b981';
    } catch (err) {
      // Fallback
    }
  }
}

function releaseWakeLock() {
  if (wakeLockSentinel) {
    wakeLockSentinel.release().then(() => {
      wakeLockSentinel = null;
      wakeLockIndicator.style.background = 'var(--text-muted)';
    }).catch(() => {});
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && timerState.isRunning) {
    requestWakeLock();
  }
});

/**
 * ============================================================================
 * 3. CONSTANTS, STORAGE KEYS & TIMER STATE
 * ============================================================================
 */
const WORK_MIN_SECONDS = 30;
const WORK_MAX_SECONDS = 60;
const REST_MIN_SECONDS = 0;
const REST_MAX_SECONDS = 60;
const LONG_MIN_MINUTES = 1;
const LONG_MAX_MINUTES = 15;
const PREP_DURATION_SECONDS = 3;
const RING_CIRCUMFERENCE = 2 * Math.PI * 98;
const BREAK_BETWEEN_LOOPS_SECONDS = 60; // 1 minute break between loops

const PRESETS_STORAGE_KEY = 'fitness_counter_presets_v1';
const LAST_STATE_STORAGE_KEY = 'fitness_counter_last_state_v1';
const MAX_PRESETS = 12;

const DEFAULT_PRESETS = [
  { id: 'def-1', name: 'HIIT 45/15', mode: 'intervals', work: 45, rest: 15, loops: 2, rounds: 5 },
  { id: 'def-2', name: 'Classic 40/20', mode: 'intervals', work: 40, rest: 20, loops: 2, rounds: 5 },
  { id: 'def-3', name: 'Equal 30/30', mode: 'intervals', work: 30, rest: 30, loops: 3, rounds: 4 },
  { id: 'def-4', name: 'Sprint 50/10', mode: 'intervals', work: 50, rest: 10, loops: 2, rounds: 6 },
  { id: 'def-5', name: '1m Continuous', mode: 'intervals', work: 60, rest: 0, loops: 2, rounds: 5 },
  { id: 'def-6', name: 'Long 8 min', mode: 'longSection', longMinutes: 8 }
];

const timerState = {
  mode: 'intervals', // 'intervals' | 'longSection'
  isRunning: false,

  // Intervals settings (Work: 30-60s, Rest: 0-60s, Default: 2 Loops x 5 Rounds)
  sectionASeconds: 45,
  sectionBSeconds: 15,
  targetLoops: 2,           // 1..5, or 0 = continuous
  roundsPerLoop: 5,         // 1..8
  currentLoop: 1,           // 1..targetLoops
  currentRoundInLoop: 1,    // 1..roundsPerLoop
  currentPhase: 'A',        // 'A' | 'B' | 'REST'
  isPrepPhase: false,
  prepElapsedMs: 0,
  elapsedInPhaseMs: 0,

  // Long section settings
  longMinutes: 8,
  longElapsedMs: 0,

  // RAF engine
  lastFrameTime: 0,
  rafId: null,
  lastWarnSecondFired: null
};

let savedPresets = [];
let isEditingPresets = false;
let feedbackTimeoutId = null;

// Mode switch tabs
const tabIntervals = document.getElementById('tabIntervals');
const tabLongSection = document.getElementById('tabLongSection');
const intervalsPanel = document.getElementById('intervalsPanel');
const longSectionPanel = document.getElementById('longSectionPanel');

// Ring & readout
const ringContainer = document.getElementById('ringContainer');
const ringProgress = document.getElementById('ringProgress');
const phaseBadge = document.getElementById('phaseBadge');
const timeDisplay = document.getElementById('timeDisplay');
const cycleSubDisplay = document.getElementById('cycleSubDisplay');
const cycleSubLeft = document.getElementById('cycleSubLeft');
const cycleSubRight = document.getElementById('cycleSubRight');

// Independent Work & Rest controls
const workSlider = document.getElementById('workSlider');
const restSlider = document.getElementById('restSlider');
const secALabel = document.getElementById('secALabel');
const secBLabel = document.getElementById('secBLabel');
const workMinusBtn = document.getElementById('workMinusBtn');
const workPlusBtn = document.getElementById('workPlusBtn');
const restMinusBtn = document.getElementById('restMinusBtn');
const restPlusBtn = document.getElementById('restPlusBtn');

// Loops and Rounds selectors
const loopsValueDisplay = document.getElementById('loopsValueDisplay');
const roundsValueDisplay = document.getElementById('roundsValueDisplay');
const loopChips = document.querySelectorAll('[data-loop]');
const roundChips = document.querySelectorAll('[data-round]');
const loopSummaryText = document.getElementById('loopSummaryText');

// Long Section controls
const longSlider = document.getElementById('longSlider');
const longDurationLabel = document.getElementById('longDurationLabel');
const longMinusBtn = document.getElementById('longMinusBtn');
const longPlusBtn = document.getElementById('longPlusBtn');
const longChips = document.querySelectorAll('.long-chip');

// Saved Presets controls
const savedPresetsPanel = document.getElementById('savedPresetsPanel');
const presetCountBadge = document.getElementById('presetCountBadge');
const editPresetsBtn = document.getElementById('editPresetsBtn');
const openSavePresetBtn = document.getElementById('openSavePresetBtn');
const savePresetForm = document.getElementById('savePresetForm');
const presetNameInput = document.getElementById('presetNameInput');
const confirmSavePresetBtn = document.getElementById('confirmSavePresetBtn');
const cancelSavePresetBtn = document.getElementById('cancelSavePresetBtn');
const presetFeedback = document.getElementById('presetFeedback');
const savedPresetsGrid = document.getElementById('savedPresetsGrid');
const editPresetsFooter = document.getElementById('editPresetsFooter');
const resetDefaultPresetsBtn = document.getElementById('resetDefaultPresetsBtn');

// Main buttons
const startStopBtn = document.getElementById('startStopBtn');
const startStopIcon = document.getElementById('startStopIcon');
const startStopText = document.getElementById('startStopText');
const resetBtn = document.getElementById('resetBtn');

// Top audio buttons
const testBeepBtn = document.getElementById('testBeepBtn');
const beepGainBtn = document.getElementById('beepGainBtn');
const beepGainLabel = document.getElementById('beepGainLabel');

/**
 * ============================================================================
 * 4. PERSISTENCE HELPERS (localStorage)
 * ============================================================================
 */
function clampInt(val, min, max, fallback) {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizePreset(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const mode = raw.mode === 'longSection' ? 'longSection' : 'intervals';
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `preset-${Date.now()}-${index}`;

  if (mode === 'longSection') {
    const longMinutes = clampInt(raw.longMinutes, LONG_MIN_MINUTES, LONG_MAX_MINUTES, 8);
    const name = typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 24)
      : `Long ${longMinutes}m`;
    return { id, name, mode: 'longSection', longMinutes };
  }

  const work = clampInt(raw.work, WORK_MIN_SECONDS, WORK_MAX_SECONDS, 45);
  const rest = clampInt(raw.rest, REST_MIN_SECONDS, REST_MAX_SECONDS, 15);
  const loops = clampInt(raw.loops, 0, 5, 2);
  const rounds = clampInt(raw.rounds, 1, 8, 5);
  const loopTag = loops === 0 ? '∞' : String(loops);
  const name = typeof raw.name === 'string' && raw.name.trim()
    ? raw.name.trim().slice(0, 24)
    : `${work}/${rest} • ${loopTag}×${rounds}`;

  return { id, name, mode: 'intervals', work, rest, loops, rounds };
}

function loadSavedPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .map((item, idx) => sanitizePreset(item, idx))
          .filter(Boolean)
          .slice(0, MAX_PRESETS);
        return cleaned;
      }
    }
  } catch (err) {
    // Fallback to defaults if storage unavailable or corrupt
  }
  return DEFAULT_PRESETS.map((p) => ({ ...p }));
}

function persistSavedPresets() {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(savedPresets));
  } catch (err) {
    // Ignore quota/private mode errors gracefully
  }
}

function saveLastState() {
  try {
    const payload = {
      mode: timerState.mode,
      sectionASeconds: timerState.sectionASeconds,
      sectionBSeconds: timerState.sectionBSeconds,
      targetLoops: timerState.targetLoops,
      roundsPerLoop: timerState.roundsPerLoop,
      longMinutes: timerState.longMinutes,
      gainIndex: beepEngine.gainIndex
    };
    localStorage.setItem(LAST_STATE_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    // Ignore storage errors
  }
}

function loadLastState() {
  try {
    const raw = localStorage.getItem(LAST_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      mode: parsed.mode === 'longSection' ? 'longSection' : 'intervals',
      sectionASeconds: clampInt(parsed.sectionASeconds, WORK_MIN_SECONDS, WORK_MAX_SECONDS, 45),
      sectionBSeconds: clampInt(parsed.sectionBSeconds, REST_MIN_SECONDS, REST_MAX_SECONDS, 15),
      targetLoops: clampInt(parsed.targetLoops, 0, 5, 2),
      roundsPerLoop: clampInt(parsed.roundsPerLoop, 1, 8, 5),
      longMinutes: clampInt(parsed.longMinutes, LONG_MIN_MINUTES, LONG_MAX_MINUTES, 8),
      gainIndex: clampInt(parsed.gainIndex, 0, 2, 0)
    };
  } catch (err) {
    return null;
  }
}

/**
 * ============================================================================
 * 5. UI VISUAL & CONFIG HELPERS
 * ============================================================================
 */
function triggerVisualFlash() {
  ringContainer.classList.remove('flash-transition');
  void ringContainer.offsetWidth;
  ringContainer.classList.add('flash-transition');
}

function triggerCountdownDigitsPulse() {
  timeDisplay.classList.remove('countdown-warn');
  void timeDisplay.offsetWidth;
  timeDisplay.classList.add('countdown-warn');
}

function formatSecShort(sec) {
  return sec === 60 ? '1m' : `${sec}s`;
}

function formatTotalTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function updateLoopChipsUI() {
  loopChips.forEach((chip) => {
    chip.classList.toggle('active', parseInt(chip.dataset.loop, 10) === timerState.targetLoops);
  });
}

function updateRoundChipsUI() {
  roundChips.forEach((chip) => {
    chip.classList.toggle('active', parseInt(chip.dataset.round, 10) === timerState.roundsPerLoop);
  });
}

function updateLoopSummaryText() {
  const loops = timerState.targetLoops;
  const rnds = timerState.roundsPerLoop;
  const work = timerState.sectionASeconds;
  const rest = timerState.sectionBSeconds;

  loopsValueDisplay.textContent = loops === 0 ? '∞' : String(loops);
  roundsValueDisplay.textContent = String(rnds);

  const restLabel = rest === 0 ? 'no rest' : `${formatSecShort(rest)} rest`;
  const loopDuration = (rnds * work) + (Math.max(0, rnds - 1) * rest);

  if (loops === 0) {
    loopSummaryText.textContent = `Continuous: ${rnds} rounds (${formatSecShort(work)} work / ${restLabel}) + 1m break between loops`;
  } else if (loops === 1) {
    const totalSec = loopDuration;
    loopSummaryText.textContent = `1 loop × ${rnds} rounds (${formatSecShort(work)}/${formatSecShort(rest)}) • Total ${formatTotalTime(totalSec)}`;
  } else {
    const totalWorkoutRnds = loops * rnds;
    const totalBreaks = loops - 1;
    const totalSec = (loops * loopDuration) + (totalBreaks * BREAK_BETWEEN_LOOPS_SECONDS);
    loopSummaryText.textContent = `${loops} loops × ${rnds} rounds (${totalWorkoutRnds} total) + ${totalBreaks}×1m break • Total ${formatTotalTime(totalSec)}`;
  }
}

function updateWorkConfiguration(newWorkSec, { persist = true } = {}) {
  const clampedWork = clampInt(newWorkSec, WORK_MIN_SECONDS, WORK_MAX_SECONDS, 45);
  timerState.sectionASeconds = clampedWork;

  workSlider.value = clampedWork;
  const pct = ((clampedWork - WORK_MIN_SECONDS) / (WORK_MAX_SECONDS - WORK_MIN_SECONDS)) * 100;
  workSlider.style.setProperty('--work-pct', `${pct}%`);

  secALabel.textContent = clampedWork === 60 ? '60s (1m)' : `${clampedWork}s`;

  updateLoopSummaryText();
  renderSavedPresets();

  if (!timerState.isRunning && timerState.mode === 'intervals') {
    timeDisplay.textContent = String(clampedWork).padStart(2, '0');
    ringProgress.style.strokeDashoffset = '0';
  }

  if (persist) saveLastState();
}

function updateRestConfiguration(newRestSec, { persist = true } = {}) {
  const clampedRest = clampInt(newRestSec, REST_MIN_SECONDS, REST_MAX_SECONDS, 15);
  timerState.sectionBSeconds = clampedRest;

  restSlider.value = clampedRest;
  const pct = ((clampedRest - REST_MIN_SECONDS) / (REST_MAX_SECONDS - REST_MIN_SECONDS)) * 100;
  restSlider.style.setProperty('--rest-pct', `${pct}%`);

  secBLabel.textContent = clampedRest === 60 ? '60s (1m)' : `${clampedRest}s`;

  updateLoopSummaryText();
  renderSavedPresets();

  if (persist) saveLastState();
}

function updateLongConfiguration(newMins, { persist = true } = {}) {
  const clampedMins = clampInt(newMins, LONG_MIN_MINUTES, LONG_MAX_MINUTES, 8);
  timerState.longMinutes = clampedMins;

  longSlider.value = clampedMins;
  const pct = ((clampedMins - LONG_MIN_MINUTES) / (LONG_MAX_MINUTES - LONG_MIN_MINUTES)) * 100;
  longSlider.style.setProperty('--long-pct', `${pct}%`);

  longDurationLabel.textContent = `${clampedMins}m 00s`;

  longChips.forEach((chip) => {
    chip.classList.toggle('active', parseInt(chip.dataset.mins, 10) === clampedMins);
  });

  renderSavedPresets();

  if (!timerState.isRunning && timerState.mode === 'longSection') {
    const minsStr = String(clampedMins).padStart(2, '0');
    timeDisplay.textContent = `${minsStr}:00`;
    timeDisplay.classList.add('long-format');
    ringProgress.style.strokeDashoffset = '0';
  }

  if (persist) saveLastState();
}

function setMode(mode, { persist = true } = {}) {
  if (timerState.isRunning) return;

  timerState.mode = mode === 'longSection' ? 'longSection' : 'intervals';
  tabIntervals.classList.toggle('active', timerState.mode === 'intervals');
  tabLongSection.classList.toggle('active', timerState.mode === 'longSection');

  intervalsPanel.classList.toggle('hidden', timerState.mode !== 'intervals');
  longSectionPanel.classList.toggle('hidden', timerState.mode !== 'longSection');

  startStopBtn.classList.toggle('mode-long', timerState.mode === 'longSection');

  resetTimer({ persist });
}

/**
 * ============================================================================
 * 6. SAVED PRESETS UI & ACTIONS
 * ============================================================================
 */
function buildSuggestedPresetName() {
  if (timerState.mode === 'longSection') {
    return `Long ${timerState.longMinutes}m`;
  }
  const loopTag = timerState.targetLoops === 0 ? '∞' : String(timerState.targetLoops);
  return `${timerState.sectionASeconds}/${timerState.sectionBSeconds} • ${loopTag}×${timerState.roundsPerLoop}`;
}

function formatPresetMeta(preset) {
  if (preset.mode === 'longSection') {
    return `Long • ${preset.longMinutes}m`;
  }
  const loopTag = preset.loops === 0 ? '∞' : String(preset.loops);
  return `${preset.work}s/${preset.rest}s • ${loopTag}×${preset.rounds}`;
}

function isPresetMatchingCurrent(preset) {
  if (preset.mode !== timerState.mode) return false;
  if (preset.mode === 'longSection') {
    return preset.longMinutes === timerState.longMinutes;
  }
  return (
    preset.work === timerState.sectionASeconds &&
    preset.rest === timerState.sectionBSeconds &&
    preset.loops === timerState.targetLoops &&
    preset.rounds === timerState.roundsPerLoop
  );
}

function showPresetFeedback(message) {
  if (feedbackTimeoutId) clearTimeout(feedbackTimeoutId);
  presetFeedback.textContent = message;
  presetFeedback.classList.remove('hidden');
  feedbackTimeoutId = setTimeout(() => {
    presetFeedback.classList.add('hidden');
  }, 2400);
}

function closeSavePresetForm() {
  savePresetForm.classList.add('hidden');
  presetNameInput.value = '';
}

function openSavePresetForm() {
  if (timerState.isRunning) return;
  if (savedPresets.length >= MAX_PRESETS) {
    showPresetFeedback(`Max ${MAX_PRESETS} presets reached — tap Edit to overwrite or delete.`);
    return;
  }
  presetNameInput.value = buildSuggestedPresetName();
  savePresetForm.classList.remove('hidden');
  presetNameInput.focus();
  presetNameInput.select();
}

function setEditPresetsMode(enabled) {
  isEditingPresets = Boolean(enabled);
  savedPresetsPanel.classList.toggle('editing', isEditingPresets);
  editPresetsBtn.classList.toggle('active', isEditingPresets);
  editPresetsBtn.textContent = isEditingPresets ? 'Done' : 'Edit';
  editPresetsFooter.classList.toggle('hidden', !isEditingPresets);
}

function createCurrentConfigFields() {
  if (timerState.mode === 'longSection') {
    return {
      mode: 'longSection',
      longMinutes: timerState.longMinutes
    };
  }
  return {
    mode: 'intervals',
    work: timerState.sectionASeconds,
    rest: timerState.sectionBSeconds,
    loops: timerState.targetLoops,
    rounds: timerState.roundsPerLoop
  };
}

function saveCurrentAsNewPreset() {
  if (timerState.isRunning) return;
  if (savedPresets.length >= MAX_PRESETS) {
    showPresetFeedback(`Max ${MAX_PRESETS} presets reached — delete or overwrite one first.`);
    return;
  }

  const rawName = presetNameInput.value.trim();
  const finalName = (rawName || buildSuggestedPresetName()).slice(0, 24);
  const newPreset = {
    id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: finalName,
    ...createCurrentConfigFields()
  };

  savedPresets.push(newPreset);
  persistSavedPresets();
  closeSavePresetForm();
  renderSavedPresets();
  showPresetFeedback(`Saved "${finalName}"`);
}

function overwritePreset(presetId) {
  if (timerState.isRunning) return;
  const idx = savedPresets.findIndex((p) => p.id === presetId);
  if (idx === -1) return;

  const existing = savedPresets[idx];
  savedPresets[idx] = {
    id: existing.id,
    name: existing.name,
    ...createCurrentConfigFields()
  };
  persistSavedPresets();
  renderSavedPresets();
  showPresetFeedback(`Updated "${existing.name}"`);
}

function deletePreset(presetId) {
  if (timerState.isRunning) return;
  const target = savedPresets.find((p) => p.id === presetId);
  savedPresets = savedPresets.filter((p) => p.id !== presetId);
  persistSavedPresets();
  renderSavedPresets();
  if (target) {
    showPresetFeedback(`Deleted "${target.name}"`);
  }
}

function movePreset(index, direction) {
  if (timerState.isRunning) return;
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= savedPresets.length) return;

  const moved = savedPresets[index];
  savedPresets[index] = savedPresets[targetIndex];
  savedPresets[targetIndex] = moved;
  persistSavedPresets();
  renderSavedPresets();
}

function applyPreset(preset) {
  if (timerState.isRunning) return;

  if (preset.mode === 'longSection') {
    timerState.longMinutes = clampInt(preset.longMinutes, LONG_MIN_MINUTES, LONG_MAX_MINUTES, 8);
    setMode('longSection', { persist: false });
    updateLongConfiguration(timerState.longMinutes, { persist: true });
  } else {
    timerState.sectionASeconds = clampInt(preset.work, WORK_MIN_SECONDS, WORK_MAX_SECONDS, 45);
    timerState.sectionBSeconds = clampInt(preset.rest, REST_MIN_SECONDS, REST_MAX_SECONDS, 15);
    timerState.targetLoops = clampInt(preset.loops, 0, 5, 2);
    timerState.roundsPerLoop = clampInt(preset.rounds, 1, 8, 5);
    updateLoopChipsUI();
    updateRoundChipsUI();
    setMode('intervals', { persist: false });
    updateWorkConfiguration(timerState.sectionASeconds, { persist: false });
    updateRestConfiguration(timerState.sectionBSeconds, { persist: true });
  }

  renderTimerUI();
  renderSavedPresets();
  showPresetFeedback(`Loaded "${preset.name}"`);
}

function renderSavedPresets() {
  presetCountBadge.textContent = `${savedPresets.length}/${MAX_PRESETS}`;
  savedPresetsGrid.innerHTML = '';

  if (savedPresets.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'saved-presets-empty';
    empty.textContent = 'No saved presets yet. Tap "+ Save" to store your current workout.';
    savedPresetsGrid.appendChild(empty);
    return;
  }

  savedPresets.forEach((preset, index) => {
    const card = document.createElement('div');
    card.className = 'saved-preset-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    if (preset.mode === 'longSection') card.classList.add('mode-long');
    if (isPresetMatchingCurrent(preset)) card.classList.add('active');

    const info = document.createElement('div');
    info.className = 'preset-card-info';

    const nameEl = document.createElement('span');
    nameEl.className = 'preset-card-name';
    nameEl.textContent = preset.name;

    const metaEl = document.createElement('span');
    metaEl.className = 'preset-card-meta';
    metaEl.textContent = formatPresetMeta(preset);

    info.appendChild(nameEl);
    info.appendChild(metaEl);

    const actions = document.createElement('div');
    actions.className = 'preset-card-actions';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'preset-mini-btn move';
    upBtn.title = `Move "${preset.name}" up`;
    upBtn.setAttribute('aria-label', `Move ${preset.name} up`);
    upBtn.textContent = '↑';
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      movePreset(index, -1);
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'preset-mini-btn move';
    downBtn.title = `Move "${preset.name}" down`;
    downBtn.setAttribute('aria-label', `Move ${preset.name} down`);
    downBtn.textContent = '↓';
    downBtn.disabled = index === savedPresets.length - 1;
    downBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      movePreset(index, 1);
    });

    const overwriteBtn = document.createElement('button');
    overwriteBtn.type = 'button';
    overwriteBtn.className = 'preset-mini-btn overwrite';
    overwriteBtn.title = `Overwrite "${preset.name}" with current settings`;
    overwriteBtn.setAttribute('aria-label', `Overwrite ${preset.name}`);
    overwriteBtn.textContent = '↻';
    overwriteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      overwritePreset(preset.id);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'preset-mini-btn delete';
    delBtn.title = `Delete "${preset.name}"`;
    delBtn.setAttribute('aria-label', `Delete ${preset.name}`);
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deletePreset(preset.id);
    });

    actions.appendChild(upBtn);
    actions.appendChild(downBtn);
    actions.appendChild(overwriteBtn);
    actions.appendChild(delBtn);

    card.appendChild(info);
    card.appendChild(actions);

    card.addEventListener('click', () => {
      if (isEditingPresets) return;
      applyPreset(preset);
    });
    card.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !isEditingPresets) {
        e.preventDefault();
        applyPreset(preset);
      }
    });

    savedPresetsGrid.appendChild(card);
  });
}

/**
 * ============================================================================
 * 7. RENDER LOGIC
 * ============================================================================
 */
function renderTimerUI() {
  if (timerState.mode === 'intervals') {
    renderIntervalsUI();
  } else {
    renderLongSectionUI();
  }
}

function renderIntervalsUI() {
  timeDisplay.classList.remove('long-format');
  cycleSubDisplay.style.display = 'flex';

  const loopLabel = timerState.targetLoops > 0
    ? `Loop ${timerState.currentLoop}/${timerState.targetLoops}`
    : `Loop ${timerState.currentLoop}`;

  // 1. PREP PHASE
  if (timerState.isPrepPhase) {
    const prepDurationMs = PREP_DURATION_SECONDS * 1000;
    const prepRemainingMs = Math.max(0, prepDurationMs - timerState.prepElapsedMs);
    const prepSecondsLeft = Math.ceil(prepRemainingMs / 1000);
    const prepProgressFraction = prepRemainingMs / prepDurationMs;

    document.body.setAttribute('data-phase', 'prep');
    phaseBadge.textContent = 'GET READY • 3-2-1';
    timeDisplay.textContent = String(prepSecondsLeft).padStart(2, '0');
    cycleSubLeft.innerHTML = `<strong>${loopLabel}</strong>`;
    cycleSubRight.innerHTML = `Round <strong>${timerState.currentRoundInLoop}/${timerState.roundsPerLoop}</strong>`;

    const dashOffset = RING_CIRCUMFERENCE * (1 - prepProgressFraction);
    ringProgress.style.strokeDashoffset = dashOffset.toFixed(2);
    return;
  }

  // 2. REST / 1-MINUTE BREAK BETWEEN LOOPS
  if (timerState.currentPhase === 'REST') {
    const restTotalMs = BREAK_BETWEEN_LOOPS_SECONDS * 1000;
    const restRemainingMs = Math.max(0, restTotalMs - timerState.elapsedInPhaseMs);
    const restSecondsLeft = Math.ceil(restRemainingMs / 1000);
    const restFraction = restRemainingMs / restTotalMs;

    document.body.setAttribute('data-phase', 'restPeriod');
    phaseBadge.textContent = '1M BREAK • RECOVER';

    if (restSecondsLeft >= 60) {
      const m = Math.floor(restSecondsLeft / 60);
      const s = restSecondsLeft % 60;
      timeDisplay.textContent = `${m}:${String(s).padStart(2, '0')}`;
      timeDisplay.classList.add('long-format');
    } else {
      timeDisplay.textContent = String(restSecondsLeft).padStart(2, '0');
      timeDisplay.classList.remove('long-format');
    }

    cycleSubLeft.innerHTML = `Break: <strong>1m</strong>`;
    const nextLoopNum = timerState.currentLoop + 1;
    const nextLoopStr = timerState.targetLoops > 0 ? `Loop ${nextLoopNum}/${timerState.targetLoops}` : `Loop ${nextLoopNum}`;
    cycleSubRight.innerHTML = `Next: <strong>${nextLoopStr}</strong>`;

    // 3-2-1 pips before break finishes
    if (timerState.isRunning && restSecondsLeft <= 3 && restSecondsLeft >= 1) {
      const warnKey = `BREAK-${restSecondsLeft}`;
      if (timerState.lastWarnSecondFired !== warnKey) {
        timerState.lastWarnSecondFired = warnKey;
        beepEngine.playCountdownPip();
        triggerCountdownDigitsPulse();
      }
    }

    const dashOffset = RING_CIRCUMFERENCE * (1 - restFraction);
    ringProgress.style.strokeDashoffset = dashOffset.toFixed(2);
    return;
  }

  // 3. WORK SECTION (A) OR REST SECTION (B)
  const secAMs = timerState.sectionASeconds * 1000;
  const secBMs = timerState.sectionBSeconds * 1000;
  const inSectionA = timerState.currentPhase === 'A';

  const sectionDurationMs = Math.max(1000, inSectionA ? secAMs : secBMs);
  const sectionRemainingMs = Math.max(0, sectionDurationMs - timerState.elapsedInPhaseMs);
  const secRemainingCeil = Math.max(1, Math.ceil(sectionRemainingMs / 1000));

  if (inSectionA) {
    document.body.setAttribute('data-phase', 'sectionA');
    phaseBadge.textContent = timerState.isRunning || timerState.elapsedInPhaseMs > 0 ? 'WORK' : 'READY • WORK';
  } else {
    document.body.setAttribute('data-phase', 'sectionB');
    phaseBadge.textContent = 'REST • RECOVER';
  }

  timeDisplay.textContent = String(secRemainingCeil).padStart(2, '0');
  cycleSubLeft.innerHTML = `<strong>${loopLabel}</strong>`;
  cycleSubRight.innerHTML = `Round <strong>${timerState.currentRoundInLoop}/${timerState.roundsPerLoop}</strong>`;

  // 3-2-1 countdown pip warnings
  if (timerState.isRunning && secRemainingCeil <= 3 && secRemainingCeil >= 1) {
    const warnKey = `L${timerState.currentLoop}-R${timerState.currentRoundInLoop}-${timerState.currentPhase}-${secRemainingCeil}`;
    if (timerState.lastWarnSecondFired !== warnKey) {
      timerState.lastWarnSecondFired = warnKey;
      beepEngine.playCountdownPip();
      triggerCountdownDigitsPulse();
    }
  }

  const progressFraction = Math.max(0, Math.min(1, sectionRemainingMs / sectionDurationMs));
  const dashOffset = RING_CIRCUMFERENCE * (1 - progressFraction);
  ringProgress.style.strokeDashoffset = dashOffset.toFixed(2);
}

function renderLongSectionUI() {
  timeDisplay.classList.add('long-format');
  document.body.setAttribute('data-phase', 'longSection');
  cycleSubDisplay.style.display = 'none';

  const totalLongMs = timerState.longMinutes * 60 * 1000;
  const remainingMs = Math.max(0, totalLongMs - timerState.longElapsedMs);
  const totalSecondsLeft = Math.ceil(remainingMs / 1000);

  const minsLeft = Math.floor(totalSecondsLeft / 60);
  const secsLeft = totalSecondsLeft % 60;

  phaseBadge.textContent = timerState.isRunning || timerState.longElapsedMs > 0
    ? 'LONG SECTION • ENDURANCE'
    : 'READY • ENDURANCE';
  timeDisplay.textContent = `${String(minsLeft).padStart(2, '0')}:${String(secsLeft).padStart(2, '0')}`;

  // Final 3-2-1 pips before long section ends
  if (timerState.isRunning && totalSecondsLeft <= 3 && totalSecondsLeft >= 1) {
    const warnKey = `LONG-END-${totalSecondsLeft}`;
    if (timerState.lastWarnSecondFired !== warnKey) {
      timerState.lastWarnSecondFired = warnKey;
      beepEngine.playCountdownPip();
      triggerCountdownDigitsPulse();
    }
  }

  const progressFraction = Math.max(0, Math.min(1, remainingMs / totalLongMs));
  const dashOffset = RING_CIRCUMFERENCE * (1 - progressFraction);
  ringProgress.style.strokeDashoffset = dashOffset.toFixed(2);
}

/**
 * ============================================================================
 * 8. TIMER ENGINE LOOP
 * ============================================================================
 */
function timerLoop(now) {
  if (!timerState.isRunning) return;

  const deltaMs = now - timerState.lastFrameTime;
  timerState.lastFrameTime = now;

  if (timerState.mode === 'intervals') {
    handleIntervalsTick(deltaMs);
  } else {
    handleLongSectionTick(deltaMs);
  }

  renderTimerUI();
  if (timerState.isRunning) {
    timerState.rafId = requestAnimationFrame(timerLoop);
  }
}

function completeCurrentRound(overflowMs) {
  timerState.lastWarnSecondFired = null;

  if (timerState.currentRoundInLoop < timerState.roundsPerLoop) {
    // Next round within the same loop
    timerState.currentRoundInLoop += 1;
    timerState.currentPhase = 'A';
    timerState.elapsedInPhaseMs = overflowMs;

    beepEngine.playStartBeep();
    triggerVisualFlash();
  } else {
    // Finished all rounds of this loop
    if (timerState.targetLoops > 0 && timerState.currentLoop >= timerState.targetLoops) {
      pauseTimer();
      beepEngine.playFinishBeep();
      triggerVisualFlash();
      return;
    }

    // Enter 1-minute break between loops
    timerState.currentPhase = 'REST';
    timerState.elapsedInPhaseMs = overflowMs;

    beepEngine.playRestBeep();
    triggerVisualFlash();
  }
}

function handleIntervalsTick(deltaMs) {
  // 1. PREP TICK
  if (timerState.isPrepPhase) {
    timerState.prepElapsedMs += deltaMs;
    const prepTotalMs = PREP_DURATION_SECONDS * 1000;

    if (timerState.prepElapsedMs < prepTotalMs) {
      const prepSecLeft = Math.ceil((prepTotalMs - timerState.prepElapsedMs) / 1000);
      const prepWarnKey = `PREP-${prepSecLeft}`;
      if (prepSecLeft <= 3 && prepSecLeft >= 1 && timerState.lastWarnSecondFired !== prepWarnKey) {
        timerState.lastWarnSecondFired = prepWarnKey;
        beepEngine.playCountdownPip();
        triggerCountdownDigitsPulse();
      }
      return;
    } else {
      // Transition from PREP to LOOP 1 ROUND 1 WORK
      const overflowMs = timerState.prepElapsedMs - prepTotalMs;
      timerState.isPrepPhase = false;
      timerState.prepElapsedMs = 0;
      timerState.currentPhase = 'A';
      timerState.elapsedInPhaseMs = overflowMs;
      timerState.lastWarnSecondFired = null;

      beepEngine.playStartBeep();
      triggerVisualFlash();
      return;
    }
  }

  // 2. 1-MINUTE BREAK BETWEEN LOOPS
  if (timerState.currentPhase === 'REST') {
    timerState.elapsedInPhaseMs += deltaMs;
    const restTotalMs = BREAK_BETWEEN_LOOPS_SECONDS * 1000;

    if (timerState.elapsedInPhaseMs >= restTotalMs) {
      const overflowMs = timerState.elapsedInPhaseMs - restTotalMs;
      timerState.currentLoop += 1;
      timerState.currentRoundInLoop = 1;
      timerState.currentPhase = 'A';
      timerState.elapsedInPhaseMs = overflowMs;
      timerState.lastWarnSecondFired = null;

      beepEngine.playStartBeep();
      triggerVisualFlash();
    }
    return;
  }

  // 3. WORK SECTION (A) TICK
  if (timerState.currentPhase === 'A') {
    timerState.elapsedInPhaseMs += deltaMs;
    const secAMs = timerState.sectionASeconds * 1000;

    if (timerState.elapsedInPhaseMs >= secAMs) {
      const overflowMs = timerState.elapsedInPhaseMs - secAMs;
      const hasMoreRoundsInLoop = timerState.currentRoundInLoop < timerState.roundsPerLoop;
      if (hasMoreRoundsInLoop && timerState.sectionBSeconds > 0) {
        timerState.currentPhase = 'B';
        timerState.elapsedInPhaseMs = overflowMs;
        timerState.lastWarnSecondFired = null;

        beepEngine.playTransitionBeep();
        triggerVisualFlash();
      } else {
        // Skip Section B when Rest is 0s or after the final round of a loop
        // (avoids duplicating the 1m break between loops or trailing rest at finish)
        completeCurrentRound(overflowMs);
      }
    }
    return;
  }

  // 4. REST SECTION (B) TICK
  if (timerState.currentPhase === 'B') {
    timerState.elapsedInPhaseMs += deltaMs;
    const secBMs = timerState.sectionBSeconds * 1000;

    if (timerState.elapsedInPhaseMs >= secBMs) {
      const overflowMs = timerState.elapsedInPhaseMs - secBMs;
      completeCurrentRound(overflowMs);
    }
  }
}

function handleLongSectionTick(deltaMs) {
  timerState.longElapsedMs += deltaMs;
  const totalLongMs = timerState.longMinutes * 60 * 1000;

  if (timerState.longElapsedMs >= totalLongMs) {
    timerState.longElapsedMs = totalLongMs;
    pauseTimer();
    beepEngine.playFinishBeep();
    triggerVisualFlash();
  }
}

/**
 * ============================================================================
 * 9. START / PAUSE / RESET ACTIONS
 * ============================================================================
 */
function startTimer() {
  beepEngine.unlock();
  requestWakeLock();
  closeSavePresetForm();
  setEditPresetsMode(false);

  if (timerState.mode === 'intervals') {
    const isFreshStart =
      timerState.elapsedInPhaseMs === 0 &&
      timerState.currentLoop === 1 &&
      timerState.currentRoundInLoop === 1 &&
      !timerState.isPrepPhase &&
      timerState.prepElapsedMs === 0 &&
      timerState.currentPhase === 'A';

    if (isFreshStart) {
      timerState.isPrepPhase = true;
      timerState.prepElapsedMs = 0;
      timerState.lastWarnSecondFired = 'PREP-3';
      beepEngine.playCountdownPip();
      triggerCountdownDigitsPulse();
      renderTimerUI();
    }
  } else {
    if (timerState.longElapsedMs === 0) {
      beepEngine.playStartBeep();
      triggerVisualFlash();
    }
  }

  timerState.isRunning = true;
  timerState.lastFrameTime = performance.now();

  startStopBtn.classList.add('running');
  startStopIcon.textContent = '⏸';
  startStopText.textContent = 'Pause Timer';

  intervalsPanel.classList.add('locked');
  longSectionPanel.classList.add('locked');
  savedPresetsPanel.classList.add('locked');

  timerState.rafId = requestAnimationFrame(timerLoop);
}

function pauseTimer() {
  timerState.isRunning = false;
  if (timerState.rafId) cancelAnimationFrame(timerState.rafId);
  releaseWakeLock();

  startStopBtn.classList.remove('running');
  startStopIcon.textContent = '▶';
  startStopText.textContent = 'Resume Timer';
}

function resetTimer({ persist = true } = {}) {
  pauseTimer();

  // Reset Intervals
  timerState.isPrepPhase = false;
  timerState.prepElapsedMs = 0;
  timerState.elapsedInPhaseMs = 0;
  timerState.currentPhase = 'A';
  timerState.currentLoop = 1;
  timerState.currentRoundInLoop = 1;

  // Reset Long Section
  timerState.longElapsedMs = 0;
  timerState.lastWarnSecondFired = null;

  startStopIcon.textContent = '▶';
  startStopText.textContent = 'Start Timer';

  intervalsPanel.classList.remove('locked');
  longSectionPanel.classList.remove('locked');
  savedPresetsPanel.classList.remove('locked');

  timeDisplay.classList.remove('countdown-warn');

  if (timerState.mode === 'intervals') {
    document.body.setAttribute('data-phase', 'sectionA');
    phaseBadge.textContent = 'READY • WORK';
    updateWorkConfiguration(timerState.sectionASeconds, { persist: false });
    updateRestConfiguration(timerState.sectionBSeconds, { persist: false });
    renderIntervalsUI();
  } else {
    document.body.setAttribute('data-phase', 'longSection');
    phaseBadge.textContent = 'READY • ENDURANCE';
    updateLongConfiguration(timerState.longMinutes, { persist: false });
    renderLongSectionUI();
  }

  if (persist) saveLastState();
}

/**
 * ============================================================================
 * 10. EVENT LISTENERS
 * ============================================================================
 */
// Tabs
tabIntervals.addEventListener('click', () => setMode('intervals'));
tabLongSection.addEventListener('click', () => setMode('longSection'));

// Work Slider & Steppers (30s to 60s)
workSlider.addEventListener('input', (e) => updateWorkConfiguration(e.target.value));
workMinusBtn.addEventListener('click', () => updateWorkConfiguration(timerState.sectionASeconds - 5));
workPlusBtn.addEventListener('click', () => updateWorkConfiguration(timerState.sectionASeconds + 5));

// Rest Slider & Steppers (0s to 60s)
restSlider.addEventListener('input', (e) => updateRestConfiguration(e.target.value));
restMinusBtn.addEventListener('click', () => updateRestConfiguration(timerState.sectionBSeconds - 5));
restPlusBtn.addEventListener('click', () => updateRestConfiguration(timerState.sectionBSeconds + 5));

// Loops Selector: 1, 2, 3, 4, 5, or Continuous (0)
loopChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    if (timerState.isRunning) return;
    timerState.targetLoops = parseInt(chip.dataset.loop, 10);
    updateLoopChipsUI();
    updateLoopSummaryText();
    renderTimerUI();
    renderSavedPresets();
    saveLastState();
  });
});

// Rounds Selector: 1..8
roundChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    if (timerState.isRunning) return;
    timerState.roundsPerLoop = parseInt(chip.dataset.round, 10);
    updateRoundChipsUI();
    updateLoopSummaryText();
    renderTimerUI();
    renderSavedPresets();
    saveLastState();
  });
});

// Long Section Slider & Steppers
longSlider.addEventListener('input', (e) => updateLongConfiguration(e.target.value));
longMinusBtn.addEventListener('click', () => updateLongConfiguration(timerState.longMinutes - 1));
longPlusBtn.addEventListener('click', () => updateLongConfiguration(timerState.longMinutes + 1));

longChips.forEach((chip) => {
  chip.addEventListener('click', () => updateLongConfiguration(chip.dataset.mins));
});

// Saved Presets Controls
openSavePresetBtn.addEventListener('click', openSavePresetForm);
cancelSavePresetBtn.addEventListener('click', closeSavePresetForm);
confirmSavePresetBtn.addEventListener('click', saveCurrentAsNewPreset);

presetNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    saveCurrentAsNewPreset();
  } else if (e.key === 'Escape') {
    closeSavePresetForm();
  }
});

editPresetsBtn.addEventListener('click', () => {
  if (timerState.isRunning) return;
  closeSavePresetForm();
  setEditPresetsMode(!isEditingPresets);
});

resetDefaultPresetsBtn.addEventListener('click', () => {
  if (timerState.isRunning) return;
  savedPresets = DEFAULT_PRESETS.map((p) => ({ ...p }));
  persistSavedPresets();
  renderSavedPresets();
  showPresetFeedback('Restored 6 default presets');
});

// Action Buttons
startStopBtn.addEventListener('click', () => {
  if (timerState.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

resetBtn.addEventListener('click', () => resetTimer());

// Beep Loudness
beepGainBtn.addEventListener('click', () => {
  const newLabel = beepEngine.cycleGainMode();
  beepGainLabel.textContent = newLabel;
  beepEngine.playCountdownPip();
  saveLastState();
});

// Test Button
testBeepBtn.addEventListener('click', () => {
  beepEngine.playStartBeep();
  triggerVisualFlash();
});

/**
 * ============================================================================
 * 11. INITIALIZATION & SERVICE WORKER
 * ============================================================================
 */
savedPresets = loadSavedPresets();
const restored = loadLastState();
if (restored) {
  timerState.sectionASeconds = restored.sectionASeconds;
  timerState.sectionBSeconds = restored.sectionBSeconds;
  timerState.targetLoops = restored.targetLoops;
  timerState.roundsPerLoop = restored.roundsPerLoop;
  timerState.longMinutes = restored.longMinutes;
  beepGainLabel.textContent = beepEngine.setGainIndex(restored.gainIndex);
  updateLoopChipsUI();
  updateRoundChipsUI();
  updateWorkConfiguration(timerState.sectionASeconds, { persist: false });
  updateRestConfiguration(timerState.sectionBSeconds, { persist: false });
  updateLongConfiguration(timerState.longMinutes, { persist: false });
  setMode(restored.mode, { persist: false });
} else {
  timerState.targetLoops = 2;
  timerState.roundsPerLoop = 5;
  updateLoopChipsUI();
  updateRoundChipsUI();
  updateWorkConfiguration(45, { persist: false });
  updateRestConfiguration(15, { persist: false });
  updateLongConfiguration(8, { persist: false });
  setMode('intervals', { persist: false });
}
renderSavedPresets();

// Register Service Worker for Offline iPhone & Home Screen Support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
