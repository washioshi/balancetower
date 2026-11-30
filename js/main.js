/* =========================================================
 *  起動・入力・メインループ
 * ========================================================= */
(function () {
  const G = window.GAME_CONFIG;
  const $ = (id) => document.getElementById(id);
  const frame = $('frame'), cv = $('cv');
  const ctx = cv.getContext('2d');
  const params = new URLSearchParams(location.search);

  const game = new Game({ bestHeight: Save.get().bestHeight });
  window.__game = game; // デバッグ用
  UI.init(game);

  /* ---------- 画面サイズ（縦長スマホは論理高さを伸ばして黒帯を出さない） ---------- */
  let scale = 1;
  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const side = $('side') && getComputedStyle($('side')).display !== 'none' ? 300 : 0;
    const aw = vw - side, ah = vh;
    // 9:16 〜 9:20 の範囲で論理高さを決める
    let H = 960;
    if (ah / aw > 16 / 9) H = Math.min(1200, Math.round(540 * ah / aw));
    G.H = H;
    scale = Math.min(aw / 540, ah / H);
    const w = Math.floor(540 * scale), h = Math.floor(H * scale);
    frame.style.width = w + 'px';
    frame.style.height = h + 'px';
    frame.style.fontSize = (16 * scale) + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  window.addEventListener('resize', fit);
  fit();

  /* ---------- 音 ---------- */
  game.on('sfx', (s) => Sound.play(s.key, s));
  // CrazyGames の「ミュート」設定はゲーム内の音ON/OFFより優先
  Sound.setForceMute('sdk', Platform.sdkMuted);
  Platform.onMuteSetting((m) => { Sound.setForceMute('sdk', m); updateMuteUi(); });
  if (Platform.onCrazyGames) $('btn-post').style.display = 'none'; // 外部サイトへのリンクは出さない
  function updateMuteUi() {
    const m = Sound.isMuted();
    $('btn-mute').classList.toggle('muted', m);
    $('btn-mute2').textContent = m ? L('音：OFF', "Sound: OFF") : L('音：ON', "Sound: ON");
  }
  updateMuteUi();
  $('vol-bgm').value = Sound.getVolume('bgm');
  $('vol-se').value = Sound.getVolume('se');
  $('vol-bgm').addEventListener('input', (e) => Sound.setVolume('bgm', +e.target.value));
  $('vol-se').addEventListener('input', (e) => { Sound.setVolume('se', +e.target.value); Sound.play('button'); });
  const toggleMute = () => { Sound.unlock(); Sound.toggleMute(); updateMuteUi(); };
  $('btn-mute').addEventListener('click', toggleMute);
  $('btn-mute2').addEventListener('click', toggleMute);

  /* ---------- 画面遷移 ---------- */
  let mode = 'title';   // title | play | result
  let demoBot = null;

  function startDemo() {
    game.demo = true;
    game.start(null, { bestHeight: 0 });
    demoBot = new Bot(game, 'center');
  }

  function startRun() {
    if (adShowing) return;
    Sound.unlock();
    Sound.play('retry');
    game.demo = false;
    UI.seenTypes = {};
    demoBot = null;
    game.start(params.has('seed') ? +params.get('seed') : null, { bestHeight: Save.get().bestHeight });
    UI.startRun();
    mode = 'play';
    Platform.gameplay(true);
    Sound.setBgm('normal');
  }

  /* ---------- 広告（ゲームオーバー後の区切りでだけ。無い・ブロックされても必ず先へ進む） ---------- */
  let adShowing = false;
  function afterBreak(next) {
    if (mode !== 'result' || adShowing) { next(); return; }
    adShowing = true;
    Platform.midgameAd(() => { adShowing = false; next(); }, {
      pause: (on) => Sound.setForceMute('ad', on),
    });
  }
  const retry = () => afterBreak(startRun);

  function toTitle() {
    if (adShowing) return;
    Platform.gameplay(false);
    mode = 'title';
    $('hud').classList.add('hidden');
    UI.show('scr-title');
    const s = Save.get();
    $('title-best').textContent = s.plays ? L(`自己ベスト ${s.bestHeight.toFixed(2)}m ／ ハイスコア ${s.bestScore.toLocaleString()}`, `Best ${s.bestHeight.toFixed(2)}m / High score ${s.bestScore.toLocaleString()}`) : '';
    Sound.setBgm('title');
    startDemo();
  }

  game.on('result', (res) => {
    Platform.gameplay(false);
    const meta = Save.commitRun(res);
    if (meta.newBestHeight) Platform.happytime();
    meta.title = meta.title.name;
    meta.rank = UI.rankOf(res.score);
    meta.comment = UI.heightComment(res.height);
    game.bestHeight = Save.get().bestHeight;
    mode = 'result';
    UI.showResult(res, meta);
    meta.freshTitles.forEach((t, i) => setTimeout(() => UI.toast(L(`<b>称号ゲット</b>「${t.name}」`, `<b>New title</b> "${t.name}"`), 'title'), 400 + i * 500));
  });
  game.on('fever', (on) => Sound.setBgm(on ? 'climax' : 'normal'));

  function pause(on) {
    if (mode !== 'play') return;
    if (game.pause(on)) {
      Platform.gameplay(!on);
      if (on) {
        $('pause-missions').innerHTML = game.missions.map((m) => `<li class="${m.done ? 'done' : ''}">${m.done ? L('[済] ', '[Done] ') : ''}${m.def.text} (+${m.def.reward})</li>`).join('');
        UI.show('scr-pause');
      } else UI.hideScreens();
    }
  }

  const click = (id, fn) => $(id).addEventListener('click', (e) => { Sound.unlock(); Sound.play('button'); fn(e); });
  click('btn-start', startRun);
  click('btn-retry', retry);
  click('btn-restart', startRun);
  click('btn-resume', () => pause(false));
  click('btn-pause', () => pause(true));
  click('btn-quit', toTitle);
  click('btn-totitle', () => afterBreak(toTitle));
  click('btn-share', () => UI.shareImage());
  click('btn-post', () => UI.postX());
  click('btn-catalog', () => { UI.refreshCatalog(); UI.show('scr-catalog'); });
  click('btn-records', () => { UI.buildRecords(); UI.show('scr-records'); });
  document.querySelectorAll('.btn-back').forEach((b) => b.addEventListener('click', () => { Sound.play('button'); UI.show('scr-title'); }));
  $('btn-rotate').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); Sound.unlock(); game.rotate(1); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

  /* ---------- 入力：タッチ / マウス ---------- */
  let aiming = null;
  function toWorldX(e) {
    const r = cv.getBoundingClientRect();
    return (e.clientX - r.left) / r.width * G.W;
  }
  frame.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || e.target !== cv) return;
    Sound.unlock();
    if (e.button === 2) { game.rotate(1); return; }
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    aiming = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    game.aimTo(toWorldX(e));
  });
  frame.addEventListener('pointermove', (e) => {
    if (mode !== 'play') return;
    if (aiming === e.pointerId || (e.pointerType === 'mouse' && aiming === null && e.target === cv)) game.aimTo(toWorldX(e));
  });
  const release = (e, drop) => {
    if (aiming !== e.pointerId) return;
    aiming = null;
    if (drop && mode === 'play') {
      game.aimTo(toWorldX(e));
      if (game.held) game.held.x = game.held.tx; // 指を離した位置にそのまま落とす（遅延ゼロ）
      game.drop();
    }
  };
  frame.addEventListener('pointerup', (e) => release(e, true));
  frame.addEventListener('pointercancel', (e) => release(e, false));
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { if (mode === 'play') { e.preventDefault(); game.rotate(e.deltaY > 0 ? 1 : -1); } }, { passive: false });

  /* ---------- 入力：キーボード ---------- */
  const keys = {};
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (keys[k]) return;
    keys[k] = true;
    Sound.unlock();
    if (k === 'm' || k === 'M') { toggleMute(); return; }
    if (mode === 'title' && (k === 'Enter' || k === ' ') && $('scr-title').classList.contains('show')) { startRun(); return; }
    if (mode === 'result' && (k === 'r' || k === 'R' || k === 'Enter' || k === ' ')) { e.preventDefault(); retry(); return; }
    if (mode !== 'play') return;
    if (k === 'p' || k === 'P' || k === 'Escape') { pause(game.phase !== 'paused'); return; }
    if (game.phase === 'paused') return;
    if (k === ' ' || k === 'ArrowDown' || k === 'Enter' || k === 's' || k === 'S') game.drop();
    if (k === 'ArrowUp' || k === 'e' || k === 'E' || k === 'x' || k === 'X') game.rotate(1);
    if (k === 'q' || k === 'Q' || k === 'z' || k === 'Z') game.rotate(-1);
  });
  window.addEventListener('keyup', (e) => { keys[e.key] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  /* ---------- メインループ ---------- */
  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (mode === 'play' && game.held && game.phase === 'play') {
      const sp = (keys.Shift ? 120 : 430) * dt;
      if (keys.ArrowLeft || keys.a || keys.A) game.nudge(-sp);
      if (keys.ArrowRight || keys.d || keys.D) game.nudge(sp);
    }
    if (demoBot) {
      demoBot.update(dt);
      if (game.phase === 'over' && game.overT > 1.6) startDemo();
      if (game.drops > 26) startDemo();
    }
    game.update(dt);
    // 緊張度 → BGM
    if (mode === 'play') {
      const best = Math.max(game.bestHeight, 1.5);
      const tension = Math.max(Math.min(1, game.height / (best * 1.1)), Math.min(1, game.dangerSm / 1.5));
      Sound.setTension(tension, game.feverT > 0);
      if (game.feverT <= 0) Sound.setBgm(game.height > Math.max(2.2, best * 0.85) ? 'climax' : 'normal');
    } else Sound.setTension(0, false);
    Sound.update(dt);

    const s = cv.width / G.W;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    Renderer.draw(ctx, game, now / 1000);
    if (mode === 'play') UI.update();
    if (params.has('autoplay')) document.title = `[${mode}] phase=${game.phase} drops=${game.drops} h=${game.maxHeight.toFixed(2)} score=${game.score} camY=${game.camY.toFixed(0)} H=${G.H} top=${game.towerTop} heldY=${game.held ? game.held.y.toFixed(0) : "-"}`;
    if (!TICK) requestAnimationFrame(loop);
  }

  toTitle();
  // 検証用：?tick を付けると rAF の代わりにタイマーで回す（ヘッドレスブラウザでの自動テスト用）
  const TICK = params.has("tick");
  if (TICK) setInterval(() => loop(performance.now()), 16); else requestAnimationFrame(loop);

  /* ---------- 検証用（URL パラメータ） ---------- */
  if (params.has('autostart')) startRun();
  if (params.get('screen') === 'catalog') { UI.refreshCatalog(); UI.show('scr-catalog'); }
  if (params.get('screen') === 'records') { UI.buildRecords(); UI.show('scr-records'); }
  if (params.get('screen') === 'cutin') { startRun(); setTimeout(() => { UI.banner({ text: '謎のため息', sub: '横風が来る！重心を低く！', kind: 'event', arrow: 1 }); UI.cutin({ kind: 'safe', text: '超ギリセーフ!!!', sub: '+512', big: true }); UI.toast('<b>ミッション達成</b>猫を2匹積む +300', 'mission'); }, 300); }
  if (params.has('autoplay')) {
    const bot = new Bot(game, params.get('autoplay') || 'center');
    setInterval(() => { if (mode === 'play') bot.update(1 / 30); }, 33);
  }
})();

/* 検証用：?snap を付けると canvas の内容を <img> に写す（ヘッドレスブラウザのスクリーンショット用） */
(function () {
  if (!new URLSearchParams(location.search).has('snap')) return;
  const cv = document.getElementById('cv');
  const img = document.createElement('img');
  img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  cv.after(img);
  setInterval(() => { try { img.src = cv.toDataURL(); } catch (e) {} }, 250);
})();
