/* =========================================================
 *  UI（DOM の HUD・画面・演出・リザルトカード）
 * ========================================================= */
(function () {
  const O = window.Objs, G = window.GAME_CONFIG;
  const $ = (id) => document.getElementById(id);
  const INK = O.INK, FONT = O.FONT;

  const HEIGHT_COMMENTS = [
    [0.3, '机の上が散らかってるだけ'],
    [0.8, '世間一般でいうとゴミ'],
    [1.5, 'ちょっとした不法投棄'],
    [2.2, '現代アート（未評価）'],
    [3.0, 'オフィスの新名所'],
    [4.0, 'ゴミの摩天楼'],
    [5.0, '粗大ゴミ界の東京タワー'],
    [99, '神。もはや信仰の対象'],
  ];
  const RANKS = [[400, 'D'], [1200, 'C'], [2800, 'B'], [5500, 'A'], [9000, 'S'], [1e12, 'SS']];
  const heightComment = (h) => HEIGHT_COMMENTS.find((c) => h < c[0])[1];
  const rankOf = (s) => RANKS.find((r) => s < r[0])[1];

  const UI = {
    game: null,
    last: {},
    seenTypes: {},
    isTouch: matchMedia('(pointer: coarse)').matches,

    init(game) {
      this.game = game;
      game.on('held', (h) => this.onHeld(h));
      game.on('cutin', (c) => this.cutin(c));
      game.on('banner', (b) => this.banner(b));
      game.on('eventWarn', (ev) => this.banner({
        text: ev.name, sub: ev.sub, kind: 'event',
        arrow: ev.type === 'sigh' ? ev.dir : ev.type === 'tilt' ? ev.dir : 0,
      }));
      game.on('fall', (f) => {
        this.toast(`<b>あーっ！</b>${f.text}（のこり${f.lives}）`, 'fall');
        this.renderLives(true);
      });
      game.on('mission', (m) => this.toast(`<b>ミッション達成</b>${m.def.text} +${m.def.reward}`, 'mission'));
      game.on('fever', () => this.last.fever = null);
      game.on('gameover', () => {
        this.renderLives(true);
        this.stamp('ゲームオーバー', Game.CAUSES[game.finalCause()]);
        this.hint('');
      });
      game.on('drop', (d) => { if (d.first) this.hint(''); });
      game.on('place', () => { const e = document.querySelector('.hb-score'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); });
      this.buildCatalog();
    },

    show(id) {
      document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
    },
    hideScreens() { document.querySelectorAll('.screen').forEach((s) => s.classList.remove('show')); },

    /* ---------- HUD ---------- */
    startRun() {
      $('hud').classList.remove('hidden');
      this.hideScreens();
      this.last = {};
      const best = window.Save.get().bestHeight;
      $('h-best').textContent = 'BEST ' + best.toFixed(2) + 'm';
      this.renderLives(false);
      this.renderMissions();
      $('toasts').innerHTML = '';
      $('cutin').innerHTML = '';
      this.hint(this.isTouch
        ? '<span class="hand"></span>ドラッグで動かして、指をはなすと落ちる'
        : '<span class="hand"></span>マウスで動かして、クリックで落とす');
    },

    hint(html) {
      const h = $('hint');
      h.innerHTML = html;
      h.style.opacity = html ? 1 : 0;
    },

    renderLives(animate) {
      const g = this.game;
      const el = $('lives');
      if (!animate || el.children.length !== G.LIVES) {
        el.innerHTML = '';
        for (let i = 0; i < G.LIVES; i++) { const d = document.createElement('div'); d.className = 'life'; d.innerHTML = '<i></i>'; el.appendChild(d); }
      }
      [...el.children].forEach((d, i) => {
        const lost = i >= g.lives;
        if (lost && !d.classList.contains('lost') && animate) { d.classList.add('just-lost'); }
        d.classList.toggle('lost', lost);
      });
    },

    renderMissions() {
      const g = this.game;
      const fmt = (m) => {
        const v = m.def.key === 'height' ? Math.min(m.prog, m.def.goal).toFixed(1) + '/' + m.def.goal + 'm' : Math.min(m.prog, m.def.goal) + '/' + m.def.goal;
        return `<li class="${m.done ? 'done' : ''}"><span>${m.def.text}</span><b>${m.done ? 'クリア' : v}</b></li>`;
      };
      const html = g.missions.map(fmt).join('');
      if (html !== this.last.missions) { $('missions').innerHTML = html; this.last.missions = html; }
    },

    onHeld(h) {
      this.drawNext();
      // 初めて見る物体はコツを出す（慣れたら出さない）
      const save = window.Save.get();
      const seen = save.placedByType[h.type] || 0;
      if (!this.seenTypes[h.type] && seen < 6 && !this.game.demo) {
        this.seenTypes[h.type] = 1;
        const d = O.DEFS[h.type];
        const tip = $('tip');
        tip.innerHTML = `${seen === 0 ? '<span class="new">NEW</span>' : ''}${d.name}<p>${d.tip}</p>`;
        tip.classList.add('show');
        clearTimeout(this.tipTimer);
        this.tipTimer = setTimeout(() => tip.classList.remove('show'), 3600);
      }
      if (h.type === 'phone' && !this.rotHintShown && !this.game.demo) {
        this.rotHintShown = true;
        this.hint(this.isTouch ? '右下の「回転」で向きを変えられる' : '右クリック / Q・E で回転できる');
        setTimeout(() => this.hint(''), 3500);
      }
    },

    drawNext() {
      const g = this.game;
      const type = g.next;
      $('next-name').textContent = O.DEFS[type].short;
      $('side-tip').innerHTML = `<b>${O.DEFS[type].name}</b><br>${O.DEFS[type].feat}<br><br>コツ：${O.DEFS[type].tip}`;
      const cv = $('next-cv'), ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      const r = O.makeRenderable(type, 1);
      const sc = Math.min(170 / r.bbox.w, 110 / r.bbox.h, 1.25);
      ctx.save();
      ctx.translate(cv.width / 2, cv.height / 2 + 4);
      ctx.scale(sc, sc);
      O.drawRenderable(ctx, r, -(r.bbox.minX + r.bbox.maxX) / 2, -(r.bbox.minY + r.bbox.maxY) / 2, 0, 0);
      ctx.restore();
    },

    update() {
      const g = this.game;
      if (g.demo) return;
      const L = this.last;
      const h = g.phase === 'play' ? g.height : g.maxHeight;
      const hs = h.toFixed(2);
      if (hs !== L.h) { $('h-val').textContent = hs; L.h = hs; }
      if (g.score !== L.s) { $('s-val').textContent = g.score.toLocaleString(); L.s = g.score; }
      const mul = 'x' + g.multiplier().toFixed(1) + (g.feverT > 0 ? ' FEVER' : '');
      if (mul !== L.m) { $('mult').textContent = mul; L.m = mul; }
      const combo = g.combo >= 2 ? g.combo + ' COMBO' : '';
      if (combo !== L.c) { const e = $('combo'); e.textContent = combo; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); L.c = combo; }
      const fv = g.feverT > 0 ? 'on:' + Math.ceil(g.feverT * 4) : 'g:' + g.feverGauge;
      if (fv !== L.fever) {
        const f = $('fever');
        f.classList.toggle('on', g.feverT > 0);
        f.classList.toggle('full', g.feverT <= 0 && g.feverGauge >= G.FEVER_GAUGE - 1);
        $('fever-fill').style.width = (g.feverT > 0 ? g.feverT / G.FEVER_TIME : g.feverGauge / G.FEVER_GAUGE) * 100 + '%';
        L.fever = fv;
      }
      this.renderMissions();
      // 高さゲージ（右端）：自己ベストの1.25倍か2mを上限に
      const gmax = Math.max(2, window.Save.get().bestHeight * 1.25, g.maxHeight * 1.05);
      const gh = Math.round(Math.min(1, h / gmax) * 100);
      if (gh !== L.gh) { $('hg-fill').style.height = gh + '%'; L.gh = gh; }
      const gb = Math.round(Math.min(1, window.Save.get().bestHeight / gmax) * 100);
      if (gb !== L.gb) { const e = $('hg-best'); e.style.bottom = gb + '%'; e.style.display = gb > 0 ? '' : 'none'; L.gb = gb; }
      $('btn-rotate').style.visibility = g.held ? 'visible' : 'hidden';
    },

    /* ---------- 演出 ---------- */
    cutin(c) {
      const el = $('cutin');
      el.innerHTML = `<div class="burst ${c.kind} ${c.big ? 'big' : ''}"><div class="in"><div class="txt">${c.text}</div><div class="sub">${c.sub || ''}</div></div></div>`;
      clearTimeout(this.cutTimer);
      this.cutTimer = setTimeout(() => { el.innerHTML = ''; }, 1200);
    },
    banner(b) {
      const el = $('banner');
      const arrow = b.arrow ? `<span class="arrow">${b.arrow > 0 ? '&gt;&gt;&gt;' : '&lt;&lt;&lt;'}</span>` : '';
      const icon = b.kind === 'event' ? '<span class="warn">!</span>' : '';
      el.className = 'banner ' + (b.kind || '');
      el.innerHTML = `<div class="ribbon"><div class="t">${icon}${b.arrow < 0 ? arrow : ''}${b.text}${b.arrow > 0 ? arrow : ''}</div><div class="s">${b.sub || ''}</div></div>`;
      void el.offsetWidth;
      el.classList.add('show');
    },
    stamp(text, sub) {
      const el = $('stamp');
      el.innerHTML = `<span>${text}</span><small>${sub || ''}</small>`;
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    },
    toast(html, kind) {
      const el = document.createElement('div');
      el.className = 'toast ' + (kind || '');
      el.innerHTML = html;
      $('toasts').appendChild(el);
      while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
      setTimeout(() => el.remove(), 2900);
    },

    /* ---------- リザルト ---------- */
    showResult(res, meta) {
      $('hud').classList.add('hidden');
      this.result = res; this.meta = meta;
      drawCard($('card'), res, meta);
      const news = [];
      if (meta.newBestHeight) news.push('<b>自己ベスト更新！</b>');
      if (meta.freshTitles.length) news.push(`称号ゲット <b>「${meta.freshTitles[0].name}」</b>${meta.freshTitles.length > 1 ? 'ほか' + (meta.freshTitles.length - 1) + '件' : ''}`);
      $('result-news').innerHTML = news.join('　') || 'もう少し内側に置けば、まだいける。';
      this.show('scr-result');
      setTimeout(() => $('btn-retry').focus({ preventScroll: true }), 50);
    },

    shareText() {
      const r = this.result, m = this.meta;
      return `『限界バランス・タワー』で${r.height.toFixed(2)}m積んだ！（${m.comment}）\n` +
        `スコア${r.score.toLocaleString()}／ランク${m.rank}／ギリセーフ${r.giri}回\n死因：${r.causeText}\n#限界バランスタワー`;
    },

    async shareImage() {
      const cv = $('card');
      const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
      if (!blob) return;
      const file = new File([blob], 'genkai-tower.png', { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: this.shareText() });
          return;
        }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'genkai-tower.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      this.toast('<b>保存しました</b>画像をポストに添付してね', 'title');
    },

    postX() {
      const url = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(this.shareText());
      window.open(url, '_blank', 'noopener');
    },

    /* ---------- カタログ・記録 ---------- */
    buildCatalog() {
      const box = $('catalog');
      box.innerHTML = '';
      O.ORDER.forEach((k) => {
        const d = O.DEFS[k];
        const div = document.createElement('div');
        div.className = 'cat-item';
        div.innerHTML = `<canvas width="300" height="150"></canvas><h4>${d.name}</h4>
          <div class="stars">${'★'.repeat(d.stars)}${'☆'.repeat(4 - d.stars)} <span class="cnt" data-type="${k}"></span></div>
          <p>${d.feat}</p><p><b>コツ</b> ${d.tip}</p>`;
        box.appendChild(div);
        const cv = div.querySelector('canvas'), ctx = cv.getContext('2d');
        const r = O.makeRenderable(k, 1);
        r.fx = { seed: 0.5, rollWarn: 0, ringWarn: 0, ring: 0, madWarn: 0 };
        const sc = Math.min(260 / r.bbox.w, 110 / r.bbox.h, 1.5);
        ctx.translate(150, 78); ctx.scale(sc, sc);
        O.drawRenderable(ctx, r, -(r.bbox.minX + r.bbox.maxX) / 2, -(r.bbox.minY + r.bbox.maxY) / 2, 0, 0);
      });
    },
    refreshCatalog() {
      const s = window.Save.get();
      document.querySelectorAll('.cat-item .cnt').forEach((e) => { e.textContent = `累計 ${s.placedByType[e.dataset.type] || 0}個`; });
    },
    buildRecords() {
      const s = window.Save.get();
      const causes = Object.entries(s.causes).sort((a, b) => b[1] - a[1]).slice(0, 3);
      const T = window.Save.TITLES;
      $('records').innerHTML = `
        <div class="rec-grid">
          <div>最高の高さ<b>${s.bestHeight.toFixed(2)}m</b></div>
          <div>ハイスコア<b>${s.bestScore.toLocaleString()}</b></div>
          <div>プレイ回数<b>${s.plays}</b></div>
          <div>積んだ総数<b>${s.totalPlaced}</b></div>
          <div>ギリセーフ累計<b>${s.totalGiri}</b></div>
          <div>ミッション達成<b>${s.missionsDone}</b></div>
        </div>
        <h3 class="rec-h">称号（${T.filter((t) => s.titles[t.id]).length}/${T.length}）</h3>
        <ul class="titles">${T.map((t) => s.titles[t.id]
          ? `<li><span>${t.name}</span><span>${t.cond}</span></li>`
          : `<li class="lock"><span>？？？</span><span>${t.cond}</span></li>`).join('')}</ul>
        <h3 class="rec-h">よくある死因</h3>
        <ul class="titles">${causes.length ? causes.map(([id, n]) => `<li><span>${Game.CAUSES[id]}</span><span>${n}回</span></li>`).join('') : '<li class="lock"><span>まだない</span><span></span></li>'}</ul>
        <p style="font-size:.7em;font-weight:400;margin:0 0 .5em">記録はこのブラウザの中だけに保存されます。</p>`;
    },
  };

  /* ---------- リザルトカード（共有用画像） ---------- */
  function fitFont(ctx, text, maxW, size, weight) {
    let s = size;
    do { ctx.font = `${weight || 900} ${s}px ${FONT}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 10);
    return s + 2;
  }
  function stroked(ctx, text, x, y, size, fill, align, lw, maxW) {
    if (maxW) size = fitFont(ctx, text, maxW, size);
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.strokeText(text, x, y); }
    ctx.fillStyle = fill; ctx.fillText(text, x, y);
  }
  function rrect(ctx, x, y, w, h, r, fill, stroke, lw, shadow) {
    if (shadow) { ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(x + shadow, y + shadow, w, h, r); ctx.fill(); }
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 6; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function drawCard(cv, r, m) {
    const ctx = cv.getContext('2d');
    const Wc = cv.width, Hc = cv.height;
    ctx.save();
    // 背景：明るい黄色に水玉
    ctx.fillStyle = '#ffe7a8'; ctx.fillRect(0, 0, Wc, Hc);
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    for (let y = 20; y < Hc; y += 44) for (let x = (y / 44 % 2) * 22; x < Wc; x += 44) { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
    // ヘッダー
    ctx.fillStyle = '#fff8e6'; ctx.fillRect(0, 0, Wc, 150);
    ctx.fillStyle = INK; ctx.fillRect(0, 150, Wc, 8);
    rrect(ctx, 40, 40, 170, 70, 12, INK);
    stroked(ctx, 'RESULT', 125, 92, 38, '#ffd23f', 'center');
    stroked(ctx, '限界バランス・タワー', 240, 102, 66, '#e8453c', 'left', 10, 800);

    // タワー
    rrect(ctx, 40, 190, 500, 820, 24, '#8fd3ff', INK, 8, 10);
    ctx.save(); ctx.beginPath(); ctx.roundRect(44, 194, 492, 812, 20); ctx.clip();
    ctx.fillStyle = '#ffffff';
    [[120, 300, 1], [400, 420, 1.3], [230, 620, 0.8]].forEach(([x, y, s]) => { ctx.beginPath(); ctx.ellipse(x, y, 60 * s, 22 * s, 0, 0, Math.PI * 2); ctx.ellipse(x + 30 * s, y - 14 * s, 34 * s, 22 * s, 0, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#9bd77a'; ctx.fillRect(44, 940, 492, 70);
    window.Renderer.drawSnapshot(ctx, r.snapshot, 70, 230, 440, 750, 0);
    if (!r.snapshot || !r.snapshot.length) stroked(ctx, '何も積めなかった', 290, 600, 44, '#fff', 'center', 10);
    ctx.restore();

    // 記録
    const X = 580;
    rrect(ctx, X - 10, 190, 480, 560, 24, '#fff8e6', INK, 7, 10);
    stroked(ctx, '記録', X + 14, 250, 44, INK);
    if (m.newBestHeight) { rrect(ctx, X + 120, 205, 150, 56, 28, '#e8453c', INK, 5); stroked(ctx, '新記録!', X + 195, 248, 36, '#fff', 'center'); }
    stroked(ctx, r.height.toFixed(2), X + 14, 395, 140, '#2f7fe0', 'left', 18, 340);
    ctx.font = `900 140px ${FONT}`;
    stroked(ctx, 'm', X + 14 + Math.min(340, ctx.measureText(r.height.toFixed(2)).width) + 10, 395, 64, '#2f7fe0', 'left', 10);
    rrect(ctx, X + 10, 425, 440, 80, 40, '#ffd23f', INK, 6, 6);
    stroked(ctx, m.comment, X + 230, 480, 38, INK, 'center', 0, 400);

    stroked(ctx, 'SCORE', X + 14, 580, 38, '#e8453c');
    stroked(ctx, r.score.toLocaleString(), X + 14, 670, 88, '#ff8a1f', 'left', 12, 260);
    // ランク
    ctx.save(); ctx.translate(960, 640); ctx.rotate(-0.15);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(8, 8, 86, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8453c'; ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
    ctx.setLineDash([10, 8]); ctx.lineWidth = 4; ctx.strokeStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(0, 0, 72, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    stroked(ctx, 'RANK', 0, -36, 24, '#fff6e0', 'center');
    stroked(ctx, m.rank, 0, 50, m.rank.length > 1 ? 84 : 100, '#fff6e0', 'center', 8);
    ctx.restore();

    // 統計
    const stats = [['積んだ数', r.count + '個'], ['ギリセーフ', r.giri + '回'], ['最大コンボ', r.maxCombo], ['攻め置き', r.edge + '回'], ['フィーバー', r.fever + '回']];
    stats.forEach(([k, v], i) => {
      const y = 812 + i * 44;
      rrect(ctx, X - 10, y - 34, 480, 40, 12, i % 2 ? '#fff8e6' : '#fff1cf', INK, 3);
      stroked(ctx, k, X + 8, y, 28, INK);
      stroked(ctx, String(v), X + 452, y, 32, '#2f7fe0', 'right');
    });

    // 死因
    rrect(ctx, 40, 1040, 1000, 90, 45, '#e8453c', INK, 7, 8);
    stroked(ctx, '死因', 80, 1100, 36, '#ffd23f', 'left', 8);
    stroked(ctx, r.causeText, 180, 1102, 46, '#fff', 'left', 9, 820);
    // 称号・ミッション
    rrect(ctx, 40, 1150, 640, 90, 20, '#fff8e6', INK, 7, 8);
    stroked(ctx, '称号', 68, 1208, 32, '#e8453c');
    stroked(ctx, '「' + m.title + '」', 150, 1210, 46, INK, 'left', 0, 510);
    rrect(ctx, 710, 1150, 330, 90, 20, '#3fb34f', INK, 7, 8);
    stroked(ctx, 'ミッション ' + r.missionsDone + '/' + r.missions.length, 875, 1210, 40, '#fff', 'center', 8, 300);
    stroked(ctx, '#限界バランスタワー', Wc / 2, 1312, 36, INK, 'center');
    ctx.restore();
  }

  UI.drawCard = drawCard;
  UI.heightComment = heightComment;
  UI.rankOf = rankOf;
  window.UI = UI;
})();
