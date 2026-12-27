/**
 * Dynamic Island for iPhone 11 — Music Player, Live Waveform & Safe Tweak Center Controller
 */
(function () {
  'use strict';

  const engine = window.audioEngine;
  const tracks = [...window.BUILTIN_TRACKS];
  const likedTracks = new Set();

  let currentIndex = 0;
  let islandState = 'compact'; // 'compact' | 'expanded' | 'toast'
  let expandedTab = 'music';   // 'music' | 'timer'
  let prevStateBeforeToast = 'compact';
  let toastTimeout = null;
  let isScrubbing = false;
  let audioOutputMode = 'AirPods Pro';
  let currentBatPct = 82;

  // Focus Timer state
  const timerState = {
    presetSec: 1500,
    remainingSec: 1500,
    running: false,
    intervalId: null
  };

  const DEVICE_PRESETS = {
    ip11:  { label: 'iPhone 11', top: 11, width: 196, scale: 100, aiGlow: false },
    ip14p: { label: 'iPhone 14 Pro', top: 12, width: 176, scale: 98, aiGlow: false },
    ip15p: { label: 'iPhone 15 Pro', top: 11, width: 170, scale: 97, aiGlow: false },
    ip16p: { label: 'iPhone 16 Pro', top: 10, width: 164, scale: 96, aiGlow: true }
  };

  // ==================== DOM REFERENCES ====================
  const els = {
    statusClock: document.getElementById('status-clock'),
    statusBatPct: document.getElementById('status-bat-pct'),
    batteryLevel: document.getElementById('battery-level'),
    island: document.getElementById('dynamic-island'),
    aiEdgeGlow: document.getElementById('ai-edge-glow'),

    aodOverlay: document.getElementById('aod-overlay'),
    aodDate: document.getElementById('aod-date'),
    aodClock: document.getElementById('aod-clock'),
    aodNowPlaying: document.getElementById('aod-now-playing'),

    miniCover: document.getElementById('mini-cover'),
    compactTimerPill: document.getElementById('compact-timer-pill'),
    compactWaveWrap: document.getElementById('compact-wave-wrap'),

    expCover: document.getElementById('exp-cover'),
    expTitle: document.getElementById('exp-title'),
    expArtist: document.getElementById('exp-artist'),

    tabExpMusic: document.getElementById('tab-exp-music'),
    tabExpTimer: document.getElementById('tab-exp-timer'),
    expPanelMusic: document.getElementById('exp-panel-music'),
    expPanelTimer: document.getElementById('exp-panel-timer'),
    timerExpDisplay: document.getElementById('timer-exp-display'),
    btnTimerToggle: document.getElementById('btn-timer-toggle'),
    btnTimerReset: document.getElementById('btn-timer-reset'),

    toastIcon: document.getElementById('toast-icon'),
    toastText: document.getElementById('toast-text'),
    toastBadge: document.getElementById('toast-badge'),

    timeElapsed: document.getElementById('time-elapsed'),
    timeRemaining: document.getElementById('time-remaining'),
    scrubber: document.getElementById('island-scrubber'),

    btnLike: document.getElementById('btn-like-track'),
    btnPrev: document.getElementById('btn-prev'),
    btnPlayPause: document.getElementById('btn-play-pause'),
    btnNext: document.getElementById('btn-next'),
    btnAirplay: document.getElementById('btn-airplay'),

    btnModeCompact: document.getElementById('btn-mode-compact'),
    btnModeExpanded: document.getElementById('btn-mode-expanded'),
    btnOpenTweaks: document.getElementById('btn-open-tweaks'),
    btnOpenCalibrate: document.getElementById('btn-open-calibrate'),
    btnDemoAirpods: document.getElementById('btn-demo-airpods'),
    btnOpenTimerTab: document.getElementById('btn-open-timer-tab'),

    tweakCenterCard: document.getElementById('tweak-center-card'),
    devicePresetChips: document.getElementById('device-preset-chips'),
    tweakAiGlow: document.getElementById('tweak-ai-glow'),
    btnEnterAod: document.getElementById('btn-enter-aod'),
    btnTestChime: document.getElementById('btn-test-chime'),
    tweakBootChime: document.getElementById('tweak-boot-chime'),
    tweakBatPct: document.getElementById('tweak-bat-pct'),
    tweakChargeLimit: document.getElementById('tweak-charge-limit'),
    btnSimCharge: document.getElementById('btn-sim-charge'),
    btnExportBackup: document.getElementById('btn-export-backup'),
    inputRestoreBackup: document.getElementById('input-restore-backup'),
    btnResetTweaks: document.getElementById('btn-reset-tweaks'),

    audioFileInput: document.getElementById('audio-file-input'),
    trackList: document.getElementById('track-list'),
    visualizerStatus: document.getElementById('visualizer-status'),
    volumeSlider: document.getElementById('volume-slider'),

    calibrateCard: document.getElementById('calibrate-card'),
    calTop: document.getElementById('cal-top'),
    calTopVal: document.getElementById('cal-top-val'),
    calWidth: document.getElementById('cal-width'),
    calWidthVal: document.getElementById('cal-width-val'),
    calScale: document.getElementById('cal-scale'),
    calScaleVal: document.getElementById('cal-scale-val'),
    btnResetCal: document.getElementById('btn-reset-cal'),
    wallpaperDots: document.getElementById('wallpaper-dots'),

    compactCanvas: document.getElementById('compact-wave-canvas'),
    expandedCanvas: document.getElementById('expanded-wave-canvas'),
    bigCanvas: document.getElementById('big-wave-canvas')
  };

  const compactCtx = els.compactCanvas.getContext('2d');
  const expandedCtx = els.expandedCanvas.getContext('2d');
  const bigCtx = els.bigCanvas.getContext('2d');

  // ==================== STATUS BAR CLOCK & BATTERY ====================
  function updateClock() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const timeStr = `${h}:${m}`;
    els.statusClock.textContent = timeStr;
    els.aodClock.textContent = timeStr;

    try {
      els.aodDate.textContent = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      });
    } catch (_) {}
  }
  updateClock();
  setInterval(updateClock, 10000);

  function syncBatteryUI(pct) {
    currentBatPct = pct;
    els.batteryLevel.style.width = `${Math.max(10, pct)}%`;
    els.batteryLevel.style.background = pct <= 20 ? '#ef4444' : '#4ade80';
    els.statusBatPct.textContent = `${pct}%`;
  }
  syncBatteryUI(82);

  if (navigator.getBattery) {
    navigator.getBattery().then((bat) => {
      const update = () => syncBatteryUI(Math.round(bat.level * 100));
      update();
      bat.addEventListener('levelchange', update);
    }).catch(() => {});
  }

  // ==================== ISLAND STATE MORPHING ====================
  function setIslandState(nextState) {
    clearTimeout(toastTimeout);
    islandState = nextState;
    els.island.classList.remove('state-compact', 'state-expanded', 'state-toast');
    els.island.classList.add(`state-${nextState}`);

    els.btnModeCompact.classList.toggle('active', nextState === 'compact');
    els.btnModeExpanded.classList.toggle('active', nextState === 'expanded');
  }

  function setExpandedTab(tab) {
    expandedTab = tab;
    els.tabExpMusic.classList.toggle('active', tab === 'music');
    els.tabExpTimer.classList.toggle('active', tab === 'timer');
    els.expPanelMusic.classList.toggle('hidden', tab !== 'music');
    els.expPanelTimer.classList.toggle('hidden', tab !== 'timer');
  }

  function showIslandToast(icon, text, badge = '', durationMs = 2000) {
    if (islandState !== 'toast') {
      prevStateBeforeToast = islandState;
    }
    els.toastIcon.textContent = icon;
    els.toastText.textContent = text;
    els.toastBadge.textContent = badge;

    setIslandState('toast');
    toastTimeout = setTimeout(() => {
      setIslandState(prevStateBeforeToast);
    }, durationMs);
  }

  // ==================== FOCUS TIMER MODULE ====================
  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function syncTimerUI() {
    const str = formatMMSS(timerState.remainingSec);
    els.timerExpDisplay.textContent = str;
    els.compactTimerPill.textContent = str;
    els.btnTimerToggle.textContent = timerState.running ? '⏸ Jeda Fokus' : '▶ Mulai Fokus';

    const showCompactTimer = timerState.running;
    els.compactTimerPill.classList.toggle('hidden', !showCompactTimer);
    els.compactWaveWrap.classList.toggle('hidden', showCompactTimer && !engine.isPlaying);
  }

  function stopFocusTimer() {
    timerState.running = false;
    clearInterval(timerState.intervalId);
    timerState.intervalId = null;
    syncTimerUI();
  }

  function toggleFocusTimer() {
    if (timerState.running) {
      stopFocusTimer();
      return;
    }
    if (timerState.remainingSec <= 0) {
      timerState.remainingSec = timerState.presetSec;
    }
    timerState.running = true;
    syncTimerUI();
    if (calConfig.bootChime) engine.playTweakTick();

    clearInterval(timerState.intervalId);
    timerState.intervalId = setInterval(() => {
      timerState.remainingSec -= 1;
      if (timerState.remainingSec <= 0) {
        timerState.remainingSec = 0;
        stopFocusTimer();
        engine.playTimerDone();
        showIslandToast('🎉', 'Sesi Fokus Selesai!', 'DONE', 3000);
        return;
      }
      syncTimerUI();
    }, 1000);
  }

  // ==================== TRACK MANAGEMENT ====================
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function selectTrack(index, autoPlay = true) {
    currentIndex = ((index % tracks.length) + tracks.length) % tracks.length;
    const tr = tracks[currentIndex];
    engine.loadTrack(tr, autoPlay);

    document.documentElement.style.setProperty('--track-accent', tr.accent);
    document.documentElement.style.setProperty('--track-accent-2', tr.accent2);

    els.miniCover.textContent = tr.emoji;
    els.expCover.textContent = tr.emoji;
    els.expTitle.textContent = tr.title;
    els.expArtist.textContent = `${tr.artist} • ${audioOutputMode}`;
    els.aodNowPlaying.textContent = `${tr.emoji} ${tr.title}`;

    syncPlayUI();
    renderTrackList();
    updateMediaSession(tr);
  }

  function syncPlayUI() {
    const playing = engine.isPlaying;
    els.island.classList.toggle('is-playing', playing);
    els.btnPlayPause.textContent = playing ? '⏸' : '▶';
    els.btnPlayPause.classList.toggle('playing', playing);

    const tr = tracks[currentIndex];
    const liked = likedTracks.has(tr.id);
    els.btnLike.textContent = liked ? '♥' : '♡';
    els.btnLike.classList.toggle('liked', liked);

    els.visualizerStatus.textContent = playing ? 'LIVE WAVEFORM' : 'DIJEDA';
    els.visualizerStatus.classList.toggle('playing', playing);
    syncTimerUI();
  }

  function renderTrackList() {
    els.trackList.innerHTML = tracks
      .map((tr, idx) => {
        const isCurrent = idx === currentIndex;
        const badge = isCurrent ? (engine.isPlaying ? '🌊' : '⏸') : '▶';
        return `
          <div class="track-item ${isCurrent ? 'active' : ''}" data-idx="${idx}">
            <div class="track-thumb" style="background: linear-gradient(135deg, ${tr.accent}, ${tr.accent2});">
              ${tr.emoji}
            </div>
            <div class="track-info">
              <div class="track-title">${escapeHtml(tr.title)}</div>
              <div class="track-artist">${escapeHtml(tr.artist)}</div>
            </div>
            <div class="track-status-icon">${badge}</div>
          </div>
        `;
      })
      .join('');

    els.trackList.querySelectorAll('.track-item').forEach((item) => {
      item.addEventListener('click', () => {
        const idx = Number(item.dataset.idx);
        if (idx === currentIndex) {
          engine.toggle();
          syncPlayUI();
          renderTrackList();
        } else {
          selectTrack(idx, true);
          if (islandState === 'compact') {
            showIslandToast(tracks[idx].emoji, tracks[idx].title, 'PLAY', 1500);
          }
        }
      });
    });
  }

  function updateMediaSession(track) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: 'Dynamic Island iPhone 11'
      });
      navigator.mediaSession.setActionHandler('play', () => { engine.play(); syncPlayUI(); renderTrackList(); });
      navigator.mediaSession.setActionHandler('pause', () => { engine.pause(); syncPlayUI(); renderTrackList(); });
      navigator.mediaSession.setActionHandler('previoustrack', () => selectTrack(currentIndex - 1, true));
      navigator.mediaSession.setActionHandler('nexttrack', () => selectTrack(currentIndex + 1, true));
    } catch (_) {}
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  engine.onEnded = () => {
    selectTrack(currentIndex + 1, true);
  };

  // ==================== LIVE WAVEFORM RENDERING (60 FPS) ====================
  const smoothCompact = new Array(6).fill(0.12);
  const smoothExpanded = new Array(8).fill(0.12);
  const smoothBig = new Array(28).fill(0.08);

  function drawRoundedBar(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
    ctx.fill();
  }

  function renderWaveform(ctx, canvasEl, bars, targetArr, nowSec, accent1, accent2, compactStyle = false) {
    const w = canvasEl.width;
    const h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);

    const playing = engine.isPlaying;
    const count = targetArr.length;
    const gap = compactStyle ? 3 : 4;
    const barW = Math.max(2.5, (w - gap * (count - 1) - 4) / count);

    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, accent1);
    grad.addColorStop(1, accent2);
    ctx.fillStyle = grad;

    for (let i = 0; i < count; i++) {
      let target = 0.14;
      if (playing) {
        const fftVal = bars[i] || 0;
        const organic = 0.16 + 0.14 * Math.abs(Math.sin(nowSec * 5.2 + i * 0.7));
        target = Math.max(0.16, Math.min(1, fftVal * 0.92 + organic * 0.45));
      } else {
        target = 0.16 + 0.05 * Math.sin(nowSec * 1.8 + i * 0.6);
      }

      targetArr[i] += (target - targetArr[i]) * (playing ? 0.28 : 0.12);
      const barH = Math.max(3.5, targetArr[i] * (h - 4));
      const x = 2 + i * (barW + gap);
      const y = (h - barH) / 2;

      drawRoundedBar(ctx, x, y, barW, barH, barW / 2);
    }
  }

  function animationLoop(now) {
    const nowSec = now / 1000;
    const tr = tracks[currentIndex];

    const bins6 = engine.getFrequencyBins(6);
    const bins8 = engine.getFrequencyBins(8);
    const bins28 = engine.getFrequencyBins(28);

    renderWaveform(compactCtx, els.compactCanvas, bins6, smoothCompact, nowSec, tr.accent, tr.accent2, true);
    renderWaveform(expandedCtx, els.expandedCanvas, bins8, smoothExpanded, nowSec, tr.accent, tr.accent2, false);
    renderWaveform(bigCtx, els.bigCanvas, bins28, smoothBig, nowSec, tr.accent, tr.accent2, false);

    if (!isScrubbing) {
      const { current, duration } = engine.getTimeInfo();
      els.timeElapsed.textContent = formatTime(current);
      els.timeRemaining.textContent = `-${formatTime(Math.max(0, duration - current))}`;
      els.scrubber.value = duration > 0 ? ((current / duration) * 100).toFixed(1) : 0;
    }

    requestAnimationFrame(animationLoop);
  }

  // ==================== INTERACTION EVENTS ====================
  els.island.addEventListener('click', (e) => {
    if (e.target.closest('button') || e.target.closest('input')) return;
    if (islandState === 'expanded') setIslandState('compact');
    else setIslandState('expanded');
  });

  document.addEventListener('click', (e) => {
    if (
      islandState === 'expanded' &&
      !e.target.closest('#dynamic-island') &&
      !e.target.closest('#btn-mode-expanded') &&
      !e.target.closest('#btn-open-timer-tab')
    ) {
      setIslandState('compact');
    }
  });

  els.tabExpMusic.addEventListener('click', (e) => {
    e.stopPropagation();
    setExpandedTab('music');
  });

  els.tabExpTimer.addEventListener('click', (e) => {
    e.stopPropagation();
    setExpandedTab('timer');
  });

  document.querySelectorAll('.t-preset-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.t-preset-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      stopFocusTimer();
      timerState.presetSec = Number(btn.dataset.sec);
      timerState.remainingSec = timerState.presetSec;
      syncTimerUI();
    });
  });

  els.btnTimerToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFocusTimer();
  });

  els.btnTimerReset.addEventListener('click', (e) => {
    e.stopPropagation();
    stopFocusTimer();
    timerState.remainingSec = timerState.presetSec;
    syncTimerUI();
  });

  els.btnPlayPause.addEventListener('click', (e) => {
    e.stopPropagation();
    engine.toggle();
    syncPlayUI();
    renderTrackList();
  });

  els.btnPrev.addEventListener('click', (e) => {
    e.stopPropagation();
    selectTrack(currentIndex - 1, true);
  });

  els.btnNext.addEventListener('click', (e) => {
    e.stopPropagation();
    selectTrack(currentIndex + 1, true);
  });

  els.btnLike.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = tracks[currentIndex].id;
    if (likedTracks.has(id)) likedTracks.delete(id);
    else likedTracks.add(id);
    syncPlayUI();
  });

  els.btnAirplay.addEventListener('click', (e) => {
    e.stopPropagation();
    audioOutputMode = audioOutputMode === 'AirPods Pro' ? 'iPhone 11 Speaker' : 'AirPods Pro';
    const tr = tracks[currentIndex];
    els.expArtist.textContent = `${tr.artist} • ${audioOutputMode}`;
    showIslandToast(
      audioOutputMode === 'AirPods Pro' ? '🎧' : '🔊',
      `Output: ${audioOutputMode}`,
      audioOutputMode === 'AirPods Pro' ? '96%' : 'OK',
      1700
    );
  });

  els.scrubber.addEventListener('input', (e) => {
    isScrubbing = true;
    const pct = Number(e.target.value) / 100;
    const { duration } = engine.getTimeInfo();
    els.timeElapsed.textContent = formatTime(pct * duration);
    els.timeRemaining.textContent = `-${formatTime(Math.max(0, duration - pct * duration))}`;
  });

  els.scrubber.addEventListener('change', (e) => {
    engine.seek(Number(e.target.value) / 100);
    isScrubbing = false;
  });

  els.volumeSlider.addEventListener('input', (e) => {
    engine.setVolume(Number(e.target.value));
  });

  // Quick bar buttons
  els.btnModeCompact.addEventListener('click', () => setIslandState('compact'));
  els.btnModeExpanded.addEventListener('click', () => {
    setExpandedTab('music');
    setIslandState('expanded');
  });
  els.btnOpenTweaks.addEventListener('click', () => {
    els.tweakCenterCard.classList.toggle('collapsed');
    els.btnOpenTweaks.classList.toggle('active', !els.tweakCenterCard.classList.contains('collapsed'));
    if (!els.tweakCenterCard.classList.contains('collapsed')) {
      els.tweakCenterCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  els.btnOpenCalibrate.addEventListener('click', () => {
    els.calibrateCard.classList.toggle('collapsed');
    els.btnOpenCalibrate.classList.toggle('active', !els.calibrateCard.classList.contains('collapsed'));
    if (!els.calibrateCard.classList.contains('collapsed')) {
      els.calibrateCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  els.btnDemoAirpods.addEventListener('click', () => {
    if (calConfig.bootChime) engine.playTweakTick();
    showIslandToast('🎧', 'AirPods Pro Terhubung', '98%', 2200);
  });
  els.btnOpenTimerTab.addEventListener('click', () => {
    setExpandedTab('timer');
    setIslandState('expanded');
  });

  // Local MP3 / M4A File Upload
  const UPLOAD_COLORS = [
    ['#f43f5e', '#fb923c'],
    ['#3b82f6', '#2dd4bf'],
    ['#a855f7', '#ec4899'],
    ['#10b981', '#38bdf8']
  ];

  els.audioFileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const firstNewIdx = tracks.length;
    files.forEach((file, i) => {
      const url = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const palette = UPLOAD_COLORS[(tracks.length + i) % UPLOAD_COLORS.length];
      tracks.push({
        id: `local-${Date.now()}-${i}`,
        mode: 'file',
        url,
        title: cleanName,
        artist: 'Lagu Lokal • iPhone 11',
        emoji: '🎵',
        accent: palette[0],
        accent2: palette[1],
        duration: 0
      });
    });

    selectTrack(firstNewIdx, true);
    setExpandedTab('music');
    setIslandState('expanded');
    e.target.value = '';
  });

  // ==================== TWEAK CENTER & CALIBRATION CONFIG ====================
  const CAL_KEY = 'di_ip11_tweak_config_v2';

  function getDefaultConfig() {
    return {
      preset: 'ip11',
      top: 11,
      width: 196,
      scale: 100,
      wp: 'wp-aurora',
      aiGlow: false,
      bootChime: true,
      showBatPct: false,
      chargeLimit: 100
    };
  }

  function applyConfig(cfg) {
    document.documentElement.style.setProperty('--island-top', `${cfg.top}px`);
    document.documentElement.style.setProperty('--island-compact-w', `${cfg.width}px`);
    document.documentElement.style.setProperty('--island-scale', String(cfg.scale / 100));

    els.calTop.value = cfg.top;
    els.calTopVal.textContent = `${cfg.top}px`;
    els.calWidth.value = cfg.width;
    els.calWidthVal.textContent = `${cfg.width}px`;
    els.calScale.value = cfg.scale;
    els.calScaleVal.textContent = `${cfg.scale}%`;

    document.body.className = cfg.wp || 'wp-aurora';
    els.wallpaperDots.querySelectorAll('.wp-dot').forEach((d) => {
      d.classList.toggle('active', d.dataset.wp === (cfg.wp || 'wp-aurora'));
    });

    // Preset chips & island styling
    els.island.classList.remove('preset-ip11', 'preset-ip14p', 'preset-ip15p', 'preset-ip16p');
    els.island.classList.add(`preset-${cfg.preset || 'ip11'}`);
    els.devicePresetChips.querySelectorAll('.preset-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.preset === (cfg.preset || 'ip11'));
    });

    // Apple Intelligence Glow
    els.tweakAiGlow.checked = Boolean(cfg.aiGlow);
    els.aiEdgeGlow.classList.toggle('hidden', !cfg.aiGlow);
    els.island.classList.toggle('ai-glow-active', Boolean(cfg.aiGlow));

    // Boot Chime & Battery % & Charge Limit
    els.tweakBootChime.checked = Boolean(cfg.bootChime);
    els.tweakBatPct.checked = Boolean(cfg.showBatPct);
    els.statusBatPct.classList.toggle('hidden', !cfg.showBatPct);
    els.tweakChargeLimit.value = String(cfg.chargeLimit || 100);

    try {
      localStorage.setItem(CAL_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  function loadConfig() {
    const defaults = getDefaultConfig();
    try {
      const saved = JSON.parse(localStorage.getItem(CAL_KEY) || 'null');
      return { ...defaults, ...(saved || {}) };
    } catch (_) {
      return defaults;
    }
  }

  let calConfig = loadConfig();
  applyConfig(calConfig);

  // Device Preset Clicks
  els.devicePresetChips.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.preset;
      const p = DEVICE_PRESETS[key];
      if (!p) return;
      calConfig.preset = key;
      calConfig.top = p.top;
      calConfig.width = p.width;
      calConfig.scale = p.scale;
      calConfig.aiGlow = p.aiGlow;
      applyConfig(calConfig);
      if (calConfig.bootChime) engine.playTweakTick();
      showIslandToast('📱', `Preset ${p.label} Aktif`, key === 'ip16p' ? 'AI ✨' : 'OK', 1600);
    });
  });

  // Tweak Switches
  els.tweakAiGlow.addEventListener('change', (e) => {
    calConfig.aiGlow = e.target.checked;
    applyConfig(calConfig);
    if (calConfig.bootChime) engine.playTweakTick();
    if (calConfig.aiGlow) showIslandToast('✨', 'Apple Intelligence Glow', 'ON', 1500);
  });

  els.tweakBootChime.addEventListener('change', (e) => {
    calConfig.bootChime = e.target.checked;
    applyConfig(calConfig);
    if (calConfig.bootChime) engine.playBootChime();
  });

  els.btnTestChime.addEventListener('click', () => {
    engine.playBootChime();
    showIslandToast('🔔', 'Boot Chime Dimainkan', 'CHIME', 1800);
  });

  els.tweakBatPct.addEventListener('change', (e) => {
    calConfig.showBatPct = e.target.checked;
    applyConfig(calConfig);
    if (calConfig.bootChime) engine.playTweakTick();
  });

  els.tweakChargeLimit.addEventListener('change', (e) => {
    calConfig.chargeLimit = Number(e.target.value);
    applyConfig(calConfig);
    showIslandToast('🔋', `Batas Cas Diatur ke ${calConfig.chargeLimit}%`, 'SAFE', 1700);
  });

  els.btnSimCharge.addEventListener('click', () => {
    engine.playChargePing();
    const limit = calConfig.chargeLimit || 100;
    const isAtLimit = currentBatPct >= limit;
    showIslandToast(
      '⚡',
      isAtLimit ? `Batas Cas ${limit}% Tercapai` : `Mengisi Daya (Limit ${limit}%)`,
      `${currentBatPct}%`,
      2400
    );
  });

  // Always-On Display (AOD)
  els.btnEnterAod.addEventListener('click', () => {
    updateClock();
    setIslandState('compact');
    els.aodOverlay.classList.remove('hidden');
    if (calConfig.bootChime) engine.playTweakTick();
  });

  els.aodOverlay.addEventListener('click', () => {
    els.aodOverlay.classList.add('hidden');
  });

  // JSON Backup & Restore
  els.btnExportBackup.addEventListener('click', () => {
    const payload = {
      app: 'DynamicIsland-iPhone11-PWA',
      version: 2,
      exportedAt: new Date().toISOString(),
      config: calConfig
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dynamic-island-ip11-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (calConfig.bootChime) engine.playTweakTick();
    showIslandToast('💾', 'Backup JSON Tersimpan', 'OK', 1800);
  });

  els.inputRestoreBackup.addEventListener('change', (e) => {
    const file = (e.target.files || [])[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const restored = parsed.config || parsed;
        calConfig = { ...getDefaultConfig(), ...restored };
        applyConfig(calConfig);
        if (calConfig.bootChime) engine.playBootChime();
        showIslandToast('✅', 'Backup Tweak Dipulihkan', 'OK', 2000);
      } catch (_) {
        showIslandToast('⚠️', 'File Backup Tidak Valid', 'ERR', 2000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  els.btnResetTweaks.addEventListener('click', () => {
    calConfig = getDefaultConfig();
    applyConfig(calConfig);
    if (calConfig.bootChime) engine.playTweakTick();
    showIslandToast('↺', 'Semua Tweak Direset', 'DEFAULT', 1800);
  });

  // Notch Calibration Sliders
  els.calTop.addEventListener('input', (e) => {
    calConfig.top = Number(e.target.value);
    applyConfig(calConfig);
  });
  els.calWidth.addEventListener('input', (e) => {
    calConfig.width = Number(e.target.value);
    applyConfig(calConfig);
  });
  els.calScale.addEventListener('input', (e) => {
    calConfig.scale = Number(e.target.value);
    applyConfig(calConfig);
  });
  els.btnResetCal.addEventListener('click', () => {
    calConfig.top = 11;
    calConfig.width = 196;
    calConfig.scale = 100;
    applyConfig(calConfig);
    showIslandToast('📐', 'Kalibrasi Notch Direset', 'iP 11', 1500);
  });

  els.wallpaperDots.querySelectorAll('.wp-dot').forEach((dot) => {
    dot.addEventListener('click', () => {
      calConfig.wp = dot.dataset.wp;
      applyConfig(calConfig);
    });
  });

  // Register Service Worker
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // ==================== BOOT ====================
  // When running natively inside the iOS .ipa or Safari Standalone PWA on iPhone 11,
  // hide the simulated status bar (iOS draws the real one) and hide the Safari install guide.
  const isStandaloneIOS = Boolean(window.__NATIVE_IOS_APP__ || window.navigator.standalone);
  if (isStandaloneIOS) {
    document.body.classList.add('native-ios-mode');
    const guide = document.querySelector('.pwa-guide-card');
    if (guide) guide.classList.add('hidden');
    const simBar = document.querySelector('.ios-status-bar');
    if (simBar) simBar.style.opacity = '0';
  }

  els.btnOpenTweaks.classList.add('active');
  selectTrack(0, false);
  syncTimerUI();
  requestAnimationFrame(animationLoop);
})();
