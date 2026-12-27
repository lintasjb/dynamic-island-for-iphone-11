/**
 * Dual-Mode Web Audio Engine for Dynamic Island iPhone 11 Music PWA
 * - Mode A: Built-in procedural Lo-Fi / Synthwave / Chill tracks (100% offline, instant audio + real FFT)
 * - Mode B: Local MP3 / M4A / WAV user uploads via HTMLAudioElement routed into Web Audio AnalyserNode
 */
(function () {
  'use strict';

  const BUILTIN_TRACKS = [
    {
      id: 'synth-1',
      mode: 'synth',
      title: 'Midnight Neon Drive',
      artist: 'Dynamic Synth • Lo-Fi',
      emoji: '🌃',
      accent: '#a855f7',
      accent2: '#38bdf8',
      duration: 132,
      bpm: 92,
      chords: [
        [220.0, 261.63, 329.63, 392.0],   // Am7
        [174.61, 220.0, 261.63, 329.63],  // Fmaj7
        [130.81, 196.0, 246.94, 329.63],  // Cmaj7
        [196.0, 246.94, 293.66, 392.0]    // G6
      ],
      lead: [523.25, 659.25, 587.33, 523.25, 440.0, 523.25, 493.88, 392.0]
    },
    {
      id: 'synth-2',
      mode: 'synth',
      title: 'Purple Sunset Chill',
      artist: 'iPhone 11 Vibes • Ambient',
      emoji: '🌆',
      accent: '#ec4899',
      accent2: '#f97316',
      duration: 148,
      bpm: 84,
      chords: [
        [196.0, 246.94, 293.66, 369.99],  // Gmaj7
        [164.81, 196.0, 246.94, 293.66],  // Em7
        [130.81, 164.81, 196.0, 246.94],  // Cmaj7
        [146.83, 220.0, 261.63, 329.63]   // D9
      ],
      lead: [587.33, 659.25, 739.99, 587.33, 493.88, 587.33, 523.25, 440.0]
    },
    {
      id: 'synth-3',
      mode: 'synth',
      title: 'Cyber Pulse 108',
      artist: 'Retrowave • Bassline',
      emoji: '⚡',
      accent: '#06b6d4',
      accent2: '#6366f1',
      duration: 124,
      bpm: 108,
      chords: [
        [146.83, 174.61, 220.0, 261.63],  // Dm7
        [116.54, 174.61, 220.0, 293.66],  // Bbmaj7
        [130.81, 196.0, 261.63, 329.63],  // C
        [110.0, 164.81, 220.0, 261.63]    // Am
      ],
      lead: [587.33, 523.25, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0]
    },
    {
      id: 'synth-4',
      mode: 'synth',
      title: 'Rainy Coffee Shop',
      artist: 'Acoustic Rhodes • Study',
      emoji: '☕',
      accent: '#10b981',
      accent2: '#facc15',
      duration: 160,
      bpm: 78,
      chords: [
        [174.61, 220.0, 261.63, 329.63],  // Fmaj7
        [164.81, 196.0, 246.94, 293.66],  // Em7
        [146.83, 174.61, 220.0, 261.63],  // Dm7
        [130.81, 196.0, 246.94, 329.63]   // Cmaj7
      ],
      lead: [440.0, 523.25, 493.88, 392.0, 349.23, 440.0, 392.0, 329.63]
    }
  ];

  class DynamicAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.analyser = null;
      this.audioEl = null;
      this.mediaSource = null;

      this.volume = 0.75;
      this.currentTrack = BUILTIN_TRACKS[0];
      this.isPlaying = false;
      this.onEnded = null;

      // Synth sequencer state
      this.synthElapsed = 0;
      this.synthStep = 0;
      this.synthTimer = null;
      this.synthLastTick = 0;
      this.freqBuffer = new Uint8Array(64);
    }

    _ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.smoothingTimeConstant = 0.78;

        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _ensureAudioElement() {
      if (!this.audioEl) {
        this.audioEl = new Audio();
        this.audioEl.crossOrigin = 'anonymous';
        this.audioEl.playsInline = true;
        this.audioEl.addEventListener('ended', () => {
          this.isPlaying = false;
          if (typeof this.onEnded === 'function') this.onEnded();
        });
      }
      this._ensureContext();
      if (!this.mediaSource) {
        this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
        this.mediaSource.connect(this.masterGain);
      }
    }

    loadTrack(track, autoPlay = false) {
      this._stopSynthLoop();
      if (this.audioEl) {
        this.audioEl.pause();
      }

      this.currentTrack = track;
      this.synthElapsed = 0;
      this.synthStep = 0;
      this.isPlaying = false;

      if (track.mode === 'file') {
        this._ensureAudioElement();
        this.audioEl.src = track.url;
        this.audioEl.currentTime = 0;
      }

      if (autoPlay) {
        this.play();
      }
    }

    play() {
      this._ensureContext();
      if (this.currentTrack.mode === 'file') {
        this._ensureAudioElement();
        this.audioEl.play().catch(() => {});
        this.isPlaying = true;
      } else {
        this.isPlaying = true;
        this._startSynthLoop();
      }
    }

    pause() {
      this.isPlaying = false;
      this._stopSynthLoop();
      if (this.audioEl) {
        this.audioEl.pause();
      }
    }

    toggle() {
      if (this.isPlaying) this.pause();
      else this.play();
      return this.isPlaying;
    }

    seek(pct) {
      const clamped = Math.max(0, Math.min(1, pct));
      if (this.currentTrack.mode === 'file' && this.audioEl && Number.isFinite(this.audioEl.duration)) {
        this.audioEl.currentTime = clamped * this.audioEl.duration;
      } else {
        this.synthElapsed = clamped * this.currentTrack.duration;
        this.synthStep = Math.floor(this.synthElapsed * (this.currentTrack.bpm / 60) * 2);
      }
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, val));
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
      }
    }

    getTimeInfo() {
      if (this.currentTrack.mode === 'file' && this.audioEl) {
        const dur = Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : (this.currentTrack.duration || 0);
        const cur = this.audioEl.currentTime || 0;
        return { current: cur, duration: dur };
      }
      return {
        current: Math.min(this.synthElapsed, this.currentTrack.duration),
        duration: this.currentTrack.duration
      };
    }

    getFrequencyBins(count) {
      const out = new Array(count).fill(0);
      if (!this.isPlaying || !this.analyser) return out;

      this.analyser.getByteFrequencyData(this.freqBuffer);
      // Use lower/mid musical bins (0..36) where most energy lives
      const usable = Math.min(36, this.freqBuffer.length);
      for (let i = 0; i < count; i++) {
        const idx = Math.floor((i / count) * usable);
        const raw = this.freqBuffer[idx] / 255;
        // Slight boost for visually responsive bars
        out[i] = Math.min(1, raw * 1.25);
      }
      return out;
    }

    // ==================== BUILT-IN SYNTH SEQUENCER ====================
    _startSynthLoop() {
      this._stopSynthLoop();
      const stepMs = (60 / this.currentTrack.bpm) * 500; // 8th-note steps
      this.synthLastTick = performance.now();
      this._triggerSynthStep();

      this.synthTimer = setInterval(() => {
        if (!this.isPlaying) return;
        const now = performance.now();
        this.synthElapsed += (now - this.synthLastTick) / 1000;
        this.synthLastTick = now;

        if (this.synthElapsed >= this.currentTrack.duration) {
          this.synthElapsed = 0;
          this.isPlaying = false;
          this._stopSynthLoop();
          if (typeof this.onEnded === 'function') this.onEnded();
          return;
        }
        this._triggerSynthStep();
      }, stepMs);
    }

    _stopSynthLoop() {
      if (this.synthTimer) {
        clearInterval(this.synthTimer);
        this.synthTimer = null;
      }
    }

    _triggerSynthStep() {
      if (!this.ctx || !this.masterGain) return;
      const t = this.currentTrack;
      const now = this.ctx.currentTime;
      const step = this.synthStep;
      const chordIdx = Math.floor(step / 8) % t.chords.length;
      const chord = t.chords[chordIdx];

      // 1. Warm Chord Pad on beat 1 of each bar
      if (step % 8 === 0) {
        chord.forEach((freq) => {
          this._playOsc(freq, 'triangle', 1.85, 0.055, now, 1100);
        });
      }

      // 2. Soft Sub Bass on beats 1 & 5
      if (step % 4 === 0) {
        this._playOsc(chord[0] * 0.5, 'sine', 0.52, 0.16, now, 420);
      }

      // 3. Soft Kick drum on 0, 4, 6
      if (step % 8 === 0 || step % 8 === 4 || step % 8 === 6) {
        this._playKick(now);
      }

      // 4. Crisp Hi-Hat on off-beats
      if (step % 2 === 1) {
        this._playHat(now);
      }

      // 5. Gentle Melodic Arpeggio Pluck
      if (step % 2 === 0 || step % 8 === 5) {
        const note = t.lead[step % t.lead.length];
        this._playOsc(note, 'sine', 0.34, 0.065, now, 2200);
      }

      this.synthStep += 1;
    }

    _playOsc(freq, type, dur, vol, startTime, filterFreq) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + dur + 0.03);
    }

    _playKick(startTime) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, startTime);
      osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.13);

      gain.gain.setValueAtTime(0.24, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(startTime);
      osc.stop(startTime + 0.2);
    }

    _playHat(startTime) {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7000, startTime);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.04, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.035);

      noise.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);
      noise.start(startTime);
    }

    // ==================== TWEAK CENTER UI SFX ====================
    playBootChime() {
      this._ensureContext();
      const now = this.ctx.currentTime;
      // Classic rich F-sharp major harmonic startup chime
      [185.0, 277.18, 369.99, 466.16, 554.37, 739.99].forEach((freq, idx) => {
        this._playOsc(freq, 'sine', 2.2, idx < 2 ? 0.08 : 0.055, now, 3200);
      });
    }

    playChargePing() {
      this._ensureContext();
      const now = this.ctx.currentTime;
      this._playOsc(659.25, 'sine', 0.22, 0.12, now, 2800);
      this._playOsc(987.77, 'sine', 0.45, 0.14, now + 0.1, 3200);
    }

    playTweakTick() {
      this._ensureContext();
      const now = this.ctx.currentTime;
      this._playOsc(880, 'triangle', 0.06, 0.06, now, 2600);
    }

    playTimerDone() {
      this._ensureContext();
      const now = this.ctx.currentTime;
      [783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
        this._playOsc(f, 'triangle', 0.28, 0.11, now + i * 0.11, 3400);
      });
    }
  }

  window.BUILTIN_TRACKS = BUILTIN_TRACKS;
  window.audioEngine = new DynamicAudioEngine();
})();
