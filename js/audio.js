/* =========================================================
 *  サウンド管理
 *  - 音声ファイル（AUDIO_CONFIG）を優先して使う
 *  - 404・再生不可なら Web Audio の簡易サウンドに自動で切替
 *  - それも無理なら無音で続行（ゲームは止めない）
 * ========================================================= */
(function () {
  const C = window.AUDIO_CONFIG;
  const LS_KEY = 'genkai_tower_audio_v1';

  const state = {
    unlocked: false,
    ctx: null,
    master: null,
    seBus: null,
    bgmBus: null,
    muted: false,
    forceMute: {},     // 'sdk'（CrazyGamesのミュート設定）/ 'ad'（広告中）
    vol: Object.assign({}, C.defaultVolume),
    se: {},            // key -> {status, pool:[Audio], idx}
    bgm: {},           // key -> {status, el}
    bgmMode: null,     // 'title' | 'normal' | 'climax' | null
    tension: 0,
    fever: false,
    warned: false,
    synthBgm: null,
  };

  try {
    const saved = JSON.parse(Platform.store.get(LS_KEY) || 'null');
    if (saved) { state.muted = !!saved.muted; Object.assign(state.vol, saved.vol || {}); }
  } catch (e) { /* 保存データ破損時は無視 */ }

  const silent = () => state.muted || Object.keys(state.forceMute).some((k) => state.forceMute[k]);

  function save() {
    Platform.store.set(LS_KEY, JSON.stringify({ muted: state.muted, vol: state.vol }));
  }

  /* ---------- ファイル読み込み ---------- */
  const missing = [];
  function reportMissing() {
    if (state.warned) return;
    state.warned = true;
    setTimeout(() => {
      if (!missing.length) return;
      console.info(
        '%c[限界バランス・タワー] 音声ファイルが見つからないため、内蔵の簡易サウンドで再生しています。',
        'color:#e63b2e;font-weight:bold'
      );
      console.info('配置すると差し替わります（js/config.js の AUDIO_CONFIG でファイル名を変更可）:\n' +
        missing.map((m) => '  ' + m).join('\n'));
    }, 2500);
  }

  /* iOS/スマホ対策: HTMLAudio の volume は iOS で効かず、canplaythrough も発火しないため
     Web Audio の GainNode 経由にして音量を制御し、読み込み中のものは再生時に ok 扱いにする */
  function wire(el) {
    if (el._wired || !state.ctx) return;
    el._wired = true;
    try {
      const src = state.ctx.createMediaElementSource(el);
      const g = state.ctx.createGain();
      src.connect(g); g.connect(state.ctx.destination);
      el._g = g; el.volume = 1;
    } catch (e) { el._g = null; }
  }
  function setVol(el, v) {
    if (el._g) el._g.gain.value = v; else el.volume = v;
  }

  function loadSe(key, file) {
    // 効果音は Web Audio のバッファで鳴らす（軽量・低遅延）。読み込み→デコードまで起動直後に済ませる
    const entry = { status: 'loading', raw: null, buf: null };
    state.se[key] = entry;
    fetch(C.seDir + file + '?v=3')
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((ab) => { entry.raw = ab; decodeSe(entry); })
      .catch(() => { entry.status = 'missing'; missing.push(C.seDir + file); reportMissing(); });
  }
  function decodeSe(entry) {
    if (!entry.raw || !state.ctx || entry.buf || entry.decoding) return;
    entry.decoding = true;
    const raw = entry.raw; entry.raw = null;
    const done = (b) => { entry.buf = b; entry.status = 'ok'; };
    const fail = () => { entry.status = 'missing'; };
    try {
      const p = state.ctx.decodeAudioData(raw, done, fail);
      if (p && p.then) p.then(done, fail);
    } catch (e) { fail(); }
  }

  function loadBgm(key, file) {
    const el = new Audio();
    const entry = { status: 'loading', el, target: 0, cur: 0 };
    state.bgm[key] = entry;
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    el.addEventListener('canplaythrough', () => { if (entry.status === 'loading') entry.status = 'ok'; }, { once: true });
    el.addEventListener('error', () => { entry.status = 'missing'; missing.push(C.bgmDir + file); reportMissing(); }, { once: true });
    el.src = C.bgmDir + file + '?v=3';
  }

  // AudioContext は起動直後に作っておく（タップ前は suspended。デコードは suspended のままでも可能）
  try { ensureCtxLate(); } catch (e) {}
  Object.keys(C.se).forEach((k) => loadSe(k, C.se[k]));
  Object.keys(C.bgm).forEach((k) => loadBgm(k, C.bgm[k]));

  /* ---------- Web Audio（フォールバック） ---------- */
  function ensureCtxLate() { ensureCtx(); }
  function ensureCtx() {
    if (state.ctx) return state.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC({ latencyHint: 'interactive' });
      state.ctx = ctx;
      state.master = ctx.createGain();
      state.seBus = ctx.createGain();
      state.bgmBus = ctx.createGain();
      state.seBus.connect(state.master);
      state.bgmBus.connect(state.master);
      state.master.connect(ctx.destination);
      applyVolumes();
    } catch (e) {
      state.ctx = null;
    }
    return state.ctx;
  }

  function applyVolumes() {
    const m = silent() ? 0 : state.vol.master;
    if (state.master) {
      state.master.gain.value = m;
      state.seBus.gain.value = state.vol.se;
      state.bgmBus.gain.value = state.vol.bgm * 0.6;
    }
  }

  let noiseBuf = null;
  function noise() {
    const ctx = state.ctx;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    return s;
  }

  function tone(type, f0, f1, t0, dur, vol, bus) {
    const ctx = state.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus || state.curBus || state.seBus);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noiseHit(t0, dur, vol, freq, q, type, bus) {
    const ctx = state.ctx;
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = type || 'lowpass';
    f.frequency.value = freq;
    f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || state.curBus || state.seBus);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.05);
  }

  const SE_TRIM_DB = { drop: 0, land: -6, safe: 0.5, edge: 0, combo: 3.5, fever: 4.4, sigh: 5.5, shake: 2, warn: 1, fall: -3, collapse: -2.5, gameover: 0, retry: 1, rotate: 6, mission: 2, record: 1, button: 6 };
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI→Hz

  const synth = {
    drop(p) { const t = state.ctx.currentTime; tone('square', 520 * p, 260 * p, t, 0.09, 0.12); },
    land(p) { const t = state.ctx.currentTime; noiseHit(t, 0.12, 0.35 * p, 380, 1); tone('sine', 140, 60, t, 0.12, 0.3 * p); },
    safe() {
      const t = state.ctx.currentTime;
      [72, 76, 79, 84, 88].forEach((n, i) => tone('square', N(n), N(n), t + i * 0.055, 0.16, 0.1));
      tone('triangle', N(96), N(96), t + 0.3, 0.35, 0.08);
      noiseHit(t + 0.28, 0.3, 0.12, 6000, 1, 'highpass');
    },
    edge() { const t = state.ctx.currentTime; tone('triangle', N(81), N(81), t, 0.12, 0.15); tone('triangle', N(88), N(88), t + 0.08, 0.2, 0.15); },
    combo(p) { const t = state.ctx.currentTime; tone('square', 600 * p, 600 * p, t, 0.07, 0.08); tone('square', 900 * p, 900 * p, t + 0.05, 0.08, 0.07); },
    fever() {
      const t = state.ctx.currentTime;
      for (let i = 0; i < 10; i++) tone('sawtooth', N(60 + i * 3), N(60 + i * 3), t + i * 0.04, 0.12, 0.07);
      tone('square', N(84), N(96), t + 0.4, 0.4, 0.09);
    },
    sigh() {
      const t = state.ctx.currentTime;
      const s = noise(); const f = state.ctx.createBiquadFilter(); const g = state.ctx.createGain();
      f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(260, t + 1.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      s.connect(f); f.connect(g); g.connect(state.curBus || state.seBus); s.start(t); s.stop(t + 1.6);
    },
    shake() {
      const t = state.ctx.currentTime;
      for (let i = 0; i < 6; i++) tone('square', 95, 90, t + i * 0.09, 0.06, 0.1);
    },
    warn() { const t = state.ctx.currentTime; tone('square', N(81), N(81), t, 0.08, 0.1); tone('square', N(81), N(81), t + 0.14, 0.08, 0.1); },
    fall() { const t = state.ctx.currentTime; tone('sine', 900, 180, t, 0.55, 0.18); },
    collapse() {
      const t = state.ctx.currentTime;
      noiseHit(t, 0.9, 0.6, 900, 0.7); noiseHit(t + 0.12, 0.6, 0.4, 2500, 1);
      tone('sawtooth', 120, 40, t, 0.8, 0.2);
    },
    gameover() { const t = state.ctx.currentTime; [67, 63, 58].forEach((n, i) => tone('triangle', N(n), N(n - 0.5), t + i * 0.22, 0.3, 0.16)); },
    retry() { const t = state.ctx.currentTime; tone('square', N(72), N(84), t, 0.12, 0.1); },
    rotate() { const t = state.ctx.currentTime; tone('triangle', 1200, 1500, t, 0.04, 0.08); },
    mission() { const t = state.ctx.currentTime; [76, 79, 83, 88].forEach((n, i) => tone('triangle', N(n), N(n), t + i * 0.07, 0.18, 0.12)); },
    record() { const t = state.ctx.currentTime; [72, 72, 72, 79, 84].forEach((n, i) => tone('square', N(n), N(n), t + [0, 0.1, 0.2, 0.32, 0.5][i], i === 4 ? 0.5 : 0.09, 0.1)); },
    button() { const t = state.ctx.currentTime; tone('square', 880, 880, t, 0.03, 0.06); },
  };

  /* ---------- 簡易BGM（ファイルが無いとき） ---------- */
  function createSynthBgm() {
    const ctx = state.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(state.bgmBus);
    let step = 0;
    let nextT = ctx.currentTime + 0.1;
    let timer = null;
    // 少しとぼけた4小節ループ（I - vi - IV - V7）
    const prog = [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 65, 71, 74]];
    const leadPat = [0, null, 2, null, 1, 2, null, 3, 0, null, 2, 1, null, 3, 2, null];
    function sched() {
      const tempo = 108 + state.tension * 30 + (state.fever ? 14 : 0);
      const spb = 60 / tempo / 4; // 16分音符
      while (nextT < ctx.currentTime + 0.15) {
        const bar = Math.floor(step / 16) % 4;
        const s = step % 16;
        const ch = prog[bar];
        if (s % 4 === 0) tone('triangle', N(ch[0]), N(ch[0]), nextT, spb * 3.2, 0.22, bus);
        if (s % 4 === 2) tone('triangle', N(ch[0] + 12), N(ch[0] + 12), nextT, spb * 1.5, 0.12, bus);
        if (s === 4 || s === 12) ch.slice(1).forEach((n) => tone('square', N(n), N(n), nextT, spb * 1.2, 0.035, bus));
        if (s % 2 === 0) noiseHit(nextT, 0.03, s % 4 === 2 ? 0.06 : 0.035, 7000, 1, 'highpass', bus);
        if (s === 0 || s === 8 || (state.tension > 0.5 && s === 10)) noiseHit(nextT, 0.08, 0.2, 200, 1, 'lowpass', bus);
        if (state.fever || state.tension > 0.55) {
          const li = leadPat[s];
          if (li !== null) {
            const n = ch[1 + (li % 3)] + 12;
            tone('square', N(n), N(n), nextT, spb * 0.9, state.fever ? 0.05 : 0.03, bus);
          }
        }
        nextT += spb;
        step++;
      }
    }
    return {
      start() { if (!timer) { nextT = ctx.currentTime + 0.05; timer = setInterval(sched, 25); } bus.gain.setTargetAtTime(1, ctx.currentTime, 0.3); },
      stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => { if (bus.gain.value < 0.05 && timer) { clearInterval(timer); timer = null; } }, 900); },
    };
  }

  /* ---------- 公開API ---------- */
  const Audio2 = {
    /** ユーザー操作の中で呼ぶ（自動再生制限の解除） */
    unlock() {
      const ctx = ensureCtx();
      if (ctx && ctx.state !== 'running') { try { ctx.resume().catch(() => {}); } catch (e) {} }
      if (state.unlocked) return;
      state.unlocked = true;
      state.unlockAt = performance.now();
      Object.values(state.se).forEach(decodeSe);
      // BGM: 読み込み完了イベントが来ない端末（iOS等）でも ok 扱いにして、GainNode 経由で音量制御
      Object.values(state.bgm).forEach((b) => { if (b.status === 'loading') b.status = 'ok'; wire(b.el); });
    },

    play(key, opt) {
      opt = opt || {};
      if (silent() || !state.unlocked) return;
      const e = state.se[key];
      const pitch = opt.pitch || 1;
      if (e && e.buf && state.ctx) {
        try {
          if (state.ctx.state !== 'running') state.ctx.resume();
          const src = state.ctx.createBufferSource();
          src.buffer = e.buf;
          src.playbackRate.value = pitch;
          const g = state.ctx.createGain();
          g.gain.value = Math.min(2, opt.vol || 1);
          src.connect(g); g.connect(state.seBus);
          src.start();
        } catch (err) { this._synth(key, pitch); }
      } else if (e && e.status === 'loading') {
        /* 読み込み中は別の音を出さず無音（数百ms以内に完了する） */
      } else {
        this._synth(key, pitch);
      }
    },

    _synth(key, p) {
      if (!state.ctx || !synth[key]) return;
      try {
        // 効果音ごとの音量差を補正（実測のRMSを約 -29dB にそろえたトリム値）
        const g = state.ctx.createGain();
        g.gain.value = Math.pow(10, (SE_TRIM_DB[key] || 0) / 20);
        g.connect(state.seBus);
        state.curBus = g;
        try { synth[key](p || 1); } finally { state.curBus = null; }
      } catch (e) { /* 無音で続行 */ }
    },

    /** mode: 'title' | 'normal' | 'climax' | null(停止) */
    setBgm(mode) {
      if (mode === 'title' && state.bgm.title && state.bgm.title.status === 'missing') mode = 'normal';
      state.bgmMode = mode;
    },

    setTension(t, fever) {
      state.tension = Math.max(0, Math.min(1, t));
      state.fever = !!fever;
    },

    /** 毎フレーム呼ぶ（BGMのクロスフェード） */
    update(dt) {
      if (!state.unlocked) return;
      const want = state.bgmMode;
      let usedFile = false;
      Object.keys(state.bgm).forEach((k) => {
        const b = state.bgm[k];
        if (b.status !== 'ok') return;
        let target = 0;
        if (want === k) target = 1;
        // climax ファイルが無ければ normal を流し続ける
        if (want === 'climax' && k === 'normal' && (!state.bgm.climax || state.bgm.climax.status !== 'ok')) target = 1;
        if (want === 'title' && k === 'normal' && (!state.bgm.title || state.bgm.title.status !== 'ok')) target = 1;
        if (target > 0) usedFile = true;
        b.cur += (target - b.cur) * Math.min(1, dt * 2.5);
        const v = silent() ? 0 : b.cur * state.vol.master * state.vol.bgm;
        setVol(b.el, Math.max(0, Math.min(1, v)));
        if (b.cur > 0.01 && b.el.paused) b.el.play().catch(() => { b.status = 'missing'; });
        if (b.cur <= 0.01 && !b.el.paused) b.el.pause();
        // 緊張度・フィーバーでテンポ（ピッチ）を少し上げる
        const rate = 1 + state.tension * 0.06 + (state.fever ? 0.05 : 0);
        if (Math.abs(b.el.playbackRate - rate) > 0.01) { try { b.el.preservesPitch = false; b.el.playbackRate = rate; } catch (e) {} }
      });
      // ファイルBGMが鳴っていなければ簡易BGM
      if (state.ctx) {
        if (!state.synthBgm) state.synthBgm = createSynthBgm();
        // 読み込み中のファイルがある間は待つ（一瞬だけ簡易BGMが鳴るのを防ぐ）
        const loading = performance.now() - state.unlockAt < 3000 &&
          Object.values(state.bgm).some((b) => b.status === 'loading');
        const needSynth = want && !usedFile && !loading;
        if (needSynth && !silent()) state.synthBgm.start(); else state.synthBgm.stop();
      }
    },

    toggleMute() { state.muted = !state.muted; applyVolumes(); save(); return state.muted; },
    isMuted() { return state.muted || !!state.forceMute.sdk; },
    /** 外部からの強制ミュート（CrazyGames 設定・広告中）。ゲーム内のON/OFFより優先 */
    setForceMute(reason, on) { state.forceMute[reason] = !!on; applyVolumes(); },
    setVolume(kind, v) { state.vol[kind] = v; applyVolumes(); save(); },
    getVolume(kind) { return state.vol[kind]; },
  };

  window.Sound = Audio2;

  // 最初のタップ/キー入力で確実に解除（iOS は touchend/click 内でないと再生許可が下りない）
  ['touchend', 'pointerup', 'click', 'keydown'].forEach((ev) => {
    document.addEventListener(ev, () => Audio2.unlock(), { capture: true, passive: true });
  });
  // タブ復帰時（iOS はバックグラウンドで止まる）
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.ctx && state.ctx.state !== 'running') { try { state.ctx.resume().catch(() => {}); } catch (e) {} }
  });
})();
