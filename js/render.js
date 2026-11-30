/* =========================================================
 *  描画（Canvas 2D）
 * ========================================================= */
(function () {
  const G = window.GAME_CONFIG;
  // 古いブラウザ（iOS 15 以前など）向け roundRect の代替
  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.min(typeof r === "number" ? r : (r && r[0]) || 0, w / 2, h / 2);
      this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
    };
  }
  const O = window.Objs;
  const W = G.W, CX = W / 2, PX = G.PX_PER_M;
  const INK = O.INK, FONT = O.FONT;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 雲（決定的に生成：縦に長い空間に散らす）
  const clouds = [];
  (function () {
    let s = 11;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 16; i++) clouds.push({ x: r() * 640 - 50, y: i * 190 + r() * 80, s: 0.6 + r() * 0.8, v: 4 + r() * 8 });
  })();

  function hexMix(a, b, k) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
    const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
    const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
    return `rgb(${r},${g},${bl})`;
  }

  function outlinedText(ctx, s, x, y, size, fill, lw) {
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw || size * 0.24; ctx.strokeStyle = INK; ctx.strokeText(s, x, y);
    ctx.fillStyle = fill; ctx.fillText(s, x, y);
  }

  function cloud(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(-34, 6, 18, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(-14, -10, 22, Math.PI, Math.PI * 1.85);
    ctx.arc(16, -12, 20, Math.PI * 1.15, Math.PI * 1.95);
    ctx.arc(36, 4, 18, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 3 / s; ctx.strokeStyle = 'rgba(42,26,16,.35)'; ctx.stroke();
    ctx.restore();
  }

  function drawSky(ctx, x0, y0, w, h, k, alt, t) {
    const sky = ctx.createLinearGradient(0, y0, 0, y0 + h);
    sky.addColorStop(0, hexMix('#7cc8ff', '#3f8fe8', k));
    sky.addColorStop(1, hexMix('#d8f1ff', '#9fd3ff', k));
    ctx.fillStyle = sky; ctx.fillRect(x0, y0, w, h);
    for (const c of clouds) {
      const y = ((c.y + alt * 0.25) % 3040) - 200;
      if (y < y0 - 60 || y > y0 + h + 60) continue;
      const x = ((c.x + t * c.v) % 700) - 80;
      cloud(ctx, x, y, c.s);
    }
  }

  function drawBackground(ctx, g, t) {
    const H = G.H;
    const alt = Math.max(0, -g.camY - (G.H - 180));
    const k = clamp(alt / 1600, 0, 1);
    // 空（高く積むほど青が深くなる）
    drawSky(ctx, 0, 0, W, H, k, alt, t);
    // 太陽
    const sy = 110 + alt * 0.05;
    ctx.save(); ctx.translate(430, sy); ctx.rotate(t * 0.15);
    ctx.fillStyle = 'rgba(255,230,120,.5)';
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(-7, -44); ctx.lineTo(0, -64); ctx.lineTo(7, -44); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(430, sy, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 部屋（パララックス）。高く積むと部屋が下に流れて空だけになる
    const off = alt * 0.45;
    const wallTop = 40 + off;
    const wy0 = 150 + off, wy1 = 690 + off;
    if (wallTop < H) {
      // 壁（窓の部分はくり抜く）
      ctx.save();
      ctx.beginPath(); ctx.rect(0, wallTop, W, H - wallTop + 10); ctx.rect(56, wy0, W - 112, wy1 - wy0); ctx.clip('evenodd');
      ctx.fillStyle = '#fdf0d5'; ctx.fillRect(0, wallTop, W, H);
      ctx.fillStyle = '#f8e3bb';
      for (let x = 0; x < W; x += 36) ctx.fillRect(x, wallTop, 14, H);
      ctx.restore();
      // 天井の梁
      ctx.fillStyle = '#c98a4b'; ctx.fillRect(0, wallTop - 4, W, 22);
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(-4, wallTop - 4, W + 8, 22);
      // 窓の向こう：遠くの丘と家
      ctx.save(); ctx.beginPath(); ctx.rect(56, wy0, W - 112, wy1 - wy0); ctx.clip();
      ctx.fillStyle = '#9bd77a';
      ctx.beginPath(); ctx.moveTo(56, wy1); ctx.quadraticCurveTo(170, wy1 - 120, 300, wy1 - 60); ctx.quadraticCurveTo(420, wy1 - 130, 500, wy1 - 70); ctx.lineTo(500, wy1); ctx.fill();
      ctx.fillStyle = '#7cc35a';
      ctx.beginPath(); ctx.moveTo(56, wy1); ctx.quadraticCurveTo(220, wy1 - 70, 380, wy1 - 30); ctx.quadraticCurveTo(450, wy1 - 50, 500, wy1 - 20); ctx.lineTo(500, wy1); ctx.fill();
      [[120, 70, '#ff7a59'], [190, 52, '#4f9df7'], [400, 64, '#ffcf33']].forEach(([x, hgt, c]) => {
        const by = wy1 - 40;
        ctx.fillStyle = '#fff8ea'; ctx.fillRect(x, by - hgt * 0.5, 34, hgt * 0.5);
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 5, by - hgt * 0.5); ctx.lineTo(x + 17, by - hgt); ctx.lineTo(x + 39, by - hgt * 0.5); ctx.fill();
        ctx.strokeStyle = 'rgba(42,26,16,.5)'; ctx.lineWidth = 2; ctx.strokeRect(x, by - hgt * 0.5, 34, hgt * 0.5);
      });
      ctx.restore();
      // 窓枠
      ctx.strokeStyle = INK; ctx.lineWidth = 16; ctx.strokeRect(56, wy0, W - 112, wy1 - wy0);
      ctx.strokeStyle = '#e8b478'; ctx.lineWidth = 9; ctx.strokeRect(56, wy0, W - 112, wy1 - wy0);
      ctx.strokeStyle = INK; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(CX, wy0); ctx.lineTo(CX, wy1); ctx.moveTo(56, (wy0 + wy1) / 2 - 40); ctx.lineTo(W - 56, (wy0 + wy1) / 2 - 40); ctx.stroke();
      ctx.strokeStyle = '#e8b478'; ctx.lineWidth = 5; ctx.stroke();
      // ガラスの反射
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(80, wy0 + 60); ctx.lineTo(120, wy0 + 20); ctx.moveTo(80, wy0 + 90); ctx.lineTo(150, wy0 + 20); ctx.stroke();
      // カーテン
      [[0, 1], [W, -1]].forEach(([x, d]) => {
        ctx.save(); ctx.translate(x, 0);
        ctx.beginPath(); ctx.moveTo(0, wy0 - 24);
        ctx.lineTo(d * 78, wy0 - 24);
        ctx.quadraticCurveTo(d * 52, (wy0 + wy1) / 2, d * 74, wy1 + 20);
        ctx.lineTo(0, wy1 + 20); ctx.closePath();
        ctx.fillStyle = '#ffb938'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
        ctx.strokeStyle = '#e8902a'; ctx.lineWidth = 3;
        for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(d * i * 17, wy0 - 20); ctx.quadraticCurveTo(d * (i * 14 - 4), (wy0 + wy1) / 2, d * i * 17, wy1 + 16); ctx.stroke(); }
        ctx.restore();
      });
      ctx.fillStyle = '#b9783e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-6, wy0 - 32, W + 12, 12, 6); ctx.fill(); ctx.stroke();
      // 右下：レトロなアーケード筐体
      const ay = wy1 + 10;
      if (ay < H) {
        ctx.save(); ctx.translate(W - 50, ay);
        ctx.fillStyle = '#3f86e8'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(60, 0); ctx.lineTo(60, 300); ctx.lineTo(-30, 300); ctx.lineTo(-30, 120); ctx.lineTo(-40, 90); ctx.lineTo(-26, 60); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1b2a44'; ctx.fillRect(-18, 12, 60, 46); ctx.strokeRect(-18, 12, 60, 46);
        ctx.fillStyle = '#7ff0c8'; ctx.fillRect(-12, 18, 20, 6); ctx.fillStyle = '#ffe14d'; ctx.fillRect(-12, 30, 34, 6); ctx.fillStyle = '#ff6b5e'; ctx.fillRect(-12, 42, 14, 6);
        ctx.fillStyle = '#e8453c'; ctx.beginPath(); ctx.arc(-24, 82, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      // 左下：観葉植物
      const py = wy1 + 70;
      if (py < H + 60) {
        ctx.save(); ctx.translate(34, py);
        ctx.fillStyle = '#5bbf5e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        [[-0.5, 40], [0, 50], [0.5, 42], [-0.9, 30], [0.9, 32]].forEach(([a, l]) => {
          ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -l / 2, 9, l / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        });
        ctx.fillStyle = '#d9733b'; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.lineTo(15, 36); ctx.lineTo(-15, 36); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    // フィーバー：放射線
    if (g.feverT > 0) {
      ctx.save();
      ctx.translate(CX, H * 0.45);
      ctx.rotate(t * 0.4);
      ctx.fillStyle = 'rgba(255,236,120,.38)';
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-90, -900); ctx.lineTo(90, -900); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,170,40,.10)'; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawDesk(ctx) {
    const x0 = CX - G.TABLE_W / 2, x1 = CX + G.TABLE_W / 2;
    // 床（木のフローリング）
    ctx.fillStyle = '#e9b97a'; ctx.fillRect(-200, 640, W + 400, 700);
    ctx.strokeStyle = '#c98a4b'; ctx.lineWidth = 2;
    for (let y = 660; y < 1300; y += 26) { ctx.beginPath(); ctx.moveTo(-200, y); ctx.lineTo(W + 200, y); ctx.stroke(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-200, 640); ctx.lineTo(W + 200, 640); ctx.stroke();
    ctx.fillStyle = 'rgba(120,70,30,.25)'; ctx.beginPath(); ctx.ellipse(CX, 650, G.TABLE_W * 0.6, 14, 0, 0, Math.PI * 2); ctx.fill();
    // 脚
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    [x0 + 16, x1 - 42].forEach((x) => {
      ctx.fillStyle = '#c47f40';
      ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x + 26, 40); ctx.lineTo(x + 22, 646); ctx.lineTo(x + 4, 646); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dc9a58'; ctx.fillRect(x + 6, 44, 5, 590);
    });
    ctx.fillStyle = '#b0703a'; ctx.fillRect(x0 + 42, 70, G.TABLE_W - 84, 16); ctx.strokeRect(x0 + 42, 70, G.TABLE_W - 84, 16);
    // 天板（＝当たり判定）
    ctx.fillStyle = '#d9954f'; ctx.fillRect(x0, 0, G.TABLE_W, 40);
    ctx.fillStyle = '#f0b673'; ctx.fillRect(x0, 0, G.TABLE_W, 12);
    ctx.fillStyle = '#b97636'; ctx.fillRect(x0, 32, G.TABLE_W, 8);
    ctx.strokeStyle = 'rgba(110,60,20,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x0 + 10 + i * 64, 18 + (i % 2) * 6); ctx.bezierCurveTo(x0 + 40 + i * 64, 14, x0 + 50 + i * 64, 30, x0 + 74 + i * 64, 22); ctx.stroke(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.strokeRect(x0, 0, G.TABLE_W, 40);
  }

  function drawRuler(ctx, g) {
    const H = G.H;
    ctx.save();
    const top = g.camY, bottom = g.camY + H;
    for (let m = 0.5; m < 40; m += 0.5) {
      const y = -m * PX;
      if (y < top - 20) break;
      if (y > bottom + 20) continue;
      const major = Math.abs(m - Math.round(m)) < 0.01;
      ctx.strokeStyle = INK; ctx.lineWidth = major ? 4 : 3;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(major ? 22 : 12, y); ctx.stroke();
      if (major || m < 2) {
        const s = m.toFixed(1) + 'm';
        ctx.font = `900 ${major ? 14 : 12}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(s).width + 10;
        ctx.fillStyle = major ? '#fff6e0' : 'rgba(255,246,224,.85)'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(24, y - 10, w, 20, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK; ctx.fillText(s, 29, y + 1);
      }
    }
    // 自己ベスト
    if (g.bestHeight > 0.05) {
      const y = -g.bestHeight * PX;
      if (y > top - 30 && y < bottom + 30) {
        ctx.setLineDash([14, 8]); ctx.lineWidth = 4; ctx.strokeStyle = '#e8453c';
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#e8453c'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(W - 150, y - 28, 142, 24, 12); ctx.fill(); ctx.stroke();
        ctx.font = `900 14px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(L('自己ベスト ', "BEST ") + g.bestHeight.toFixed(2) + 'm', W - 79, y - 15);
      }
    }
    ctx.restore();
  }
  function drawHeld(ctx, g, t) {
    const h = g.held;
    if (!h) return;
    const land = g.predictLanding();
    const bob = Math.sin(t * 4) * 2;
    const hy = h.y + bob;
    // ガイド
    if (land) {
      ctx.save();
      const halfH = 40;
      if (land.y !== null) {
        ctx.strokeStyle = 'rgba(42,26,16,.45)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(h.x + land.minX, hy); ctx.lineTo(h.x + land.minX, land.y);
        ctx.moveTo(h.x + land.maxX, hy); ctx.lineTo(h.x + land.maxX, land.y);
        ctx.stroke(); ctx.setLineDash([]);
        // 着地ゴースト
        ctx.save();
        ctx.translate(h.x, land.y); ctx.rotate(h.angle);
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.setLineDash([6, 5]);
        h.r.localParts.forEach((vs) => {
          ctx.beginPath(); ctx.moveTo(vs[0].x, vs[0].y); vs.forEach((v) => ctx.lineTo(v.x, v.y)); ctx.closePath();
          ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill(); ctx.stroke();
        });
        ctx.restore();
      } else {
        outlinedText(ctx, L('足場なし！', "No footing!"), h.x, hy + halfH + 40, 20, '#ff6b5e');
      }
      ctx.restore();
    }
    // UFOキャッチャー風アーム
    const b = h.r.bbox;
    const c = Math.abs(Math.cos(h.angle)), s = Math.abs(Math.sin(h.angle));
    const halfH = (b.h * c + b.w * s) / 2;
    const halfW = (b.w * c + b.h * s) / 2;
    const clawY = hy - halfH - 14;
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(h.x, g.camY - 10); ctx.lineTo(h.x, clawY - 10); ctx.stroke();
    ctx.strokeStyle = '#e9edf3'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(h.x, g.camY - 10); ctx.lineTo(h.x, clawY - 10); ctx.stroke();
    ctx.fillStyle = '#e63b2e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(h.x - 20, clawY - 16, 40, 16, 5); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineCap = 'round';
    const reach = Math.min(halfW, 46) + 4;
    [-1, 1].forEach((d) => {
      ctx.beginPath(); ctx.moveTo(h.x + d * 14, clawY); ctx.lineTo(h.x + d * reach, clawY + 10); ctx.lineTo(h.x + d * (reach - 6), clawY + 22); ctx.stroke();
    });
    ctx.lineWidth = 3; ctx.strokeStyle = '#c9cfdc';
    [-1, 1].forEach((d) => {
      ctx.beginPath(); ctx.moveTo(h.x + d * 14, clawY); ctx.lineTo(h.x + d * reach, clawY + 10); ctx.lineTo(h.x + d * (reach - 6), clawY + 22); ctx.stroke();
    });
    ctx.lineCap = 'butt';
    // 物体
    const r = h.r;
    r.expr = g.dangerSm > 0.45 ? 'scared' : 'calm';
    O.drawRenderable(ctx, r, h.x, hy, h.angle, t, { glow: '#ffffff' });
    // 放置カウントダウン
    const left = G.IDLE_LIMIT - g.idleT;
    if (left < 4) outlinedText(ctx, L('はよ置け ', "Drop it! ") + Math.ceil(left), h.x, clawY - 40, 22, '#ffe14d');
  }

  function drawFx(ctx, g) {
    for (const p of g.particles) {
      ctx.globalAlpha = clamp(p.life / 0.5, 0, 1);
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size); ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.moveTo(0, 0); ctx.lineTo(p.size * 0.6, p.size * 2.2); ctx.lineTo(-p.size * 0.6, p.size * 2.2); }
        ctx.fill(); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const f of g.floaters) {
      const k = f.life / f.max;
      ctx.globalAlpha = clamp(k * 2, 0, 1);
      const sc = k > 0.85 ? 1 + (k - 0.85) * 3 : 1;
      ctx.font = `900 ${f.size * sc}px ${FONT}`;
      const hw = ctx.measureText(f.text).width / 2 + 8;
      outlinedText(ctx, f.text, clamp(f.x, hw, W - hw), f.y, f.size * sc, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawScreenFx(ctx, g, t) {
    const H = G.H;
    // 横風
    if (g.winds.length) {
      ctx.strokeStyle = 'rgba(40,110,190,.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const w of g.winds) {
        ctx.globalAlpha = clamp(w.life, 0, 1);
        ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x - Math.sign(w.v) * w.len, w.y); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    }
    // 集中タイム
    const ev = g.event;
    if (ev && ev.type === 'focus' && ev.phase === 'on') {
      const v = ctx.createRadialGradient(CX, H / 2, H * 0.3, CX, H / 2, H * 0.75);
      v.addColorStop(0, 'rgba(60,170,255,0)'); v.addColorStop(1, 'rgba(60,170,255,.35)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    // 危険（赤ビネット）
    const d = clamp((g.dangerSm - 0.35) / 0.8, 0, 1);
    if (d > 0 && g.phase === 'play') {
      const v = ctx.createRadialGradient(CX, H / 2, H * 0.35, CX, H / 2, H * 0.78);
      v.addColorStop(0, 'rgba(230,40,30,0)'); v.addColorStop(1, `rgba(230,40,30,${0.45 * d * (0.75 + 0.25 * Math.sin(t * 18))})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    // 重心メーター（机の幅と同じ位置）
    if (g.phase === 'play' || g.phase === 'paused') {
      let m = 0, mx = 0;
      for (const b of g.bodies) if (!b.plugin.fallen && b.plugin.settledOnce) { m += b.mass; mx += b.mass * b.position.x; }
      const y = H - 26, x0 = CX - G.TABLE_W / 2, x1 = CX + G.TABLE_W / 2;
      ctx.fillStyle = '#fff6e0'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x0 - 64, y - 14, G.TABLE_W + 74, 28, 14); ctx.fill(); ctx.stroke();
      const zones = [['#e63b2e', 0], ['#ffcf33', 0.15], ['#2fb8a6', 0.32], ['#ffcf33', 0.68], ['#e63b2e', 0.85]];
      zones.forEach(([c, a], i) => {
        const b = i + 1 < zones.length ? zones[i + 1][1] : 1;
        ctx.fillStyle = c; ctx.fillRect(x0 + G.TABLE_W * a, y - 5, G.TABLE_W * (b - a), 10);
      });
      ctx.globalAlpha = 1;
      ctx.font = `900 13px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK;
      ctx.fillText(L('重心', "CoG"), x0 - 12, y + 1);
      if (m > 0) {
        const cx = clamp(mx / m, x0 - 10, x1 + 10);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx, y + 6); ctx.lineTo(cx - 9, y - 12); ctx.lineTo(cx + 9, y - 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }

  window.Renderer = {
    draw(ctx, g, t) {
      const H = G.H;
      ctx.save();
      drawBackground(ctx, g, t);
      // ワールド
      ctx.save();
      const sh = Math.min(g.camShake, 6); // 揺れすぎない
      ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
      if (g.camRot) { ctx.translate(CX, H * 0.75); ctx.rotate(g.camRot); ctx.translate(-CX, -H * 0.75); }
      ctx.translate(0, -g.camY);
      drawRuler(ctx, g);
      drawDesk(ctx);
      for (const b of g.bodies) {
        if (b.plugin.removed) continue;
        if (b.position.y - 120 > g.camY + H || b.position.y + 120 < g.camY) continue;
        O.draw(ctx, b, t);
      }
      for (const b of g.bodies) if (!b.plugin.fallen) O.drawOverlay(ctx, b, t);
      drawHeld(ctx, g, t);
      drawFx(ctx, g);
      ctx.restore();
      drawScreenFx(ctx, g, t);
      ctx.restore();
    },
    /** リザルトカード用：タワーのスナップショットを (x,y,w,h) に収めて描く */
    drawSnapshot(ctx, snap, x, y, w, h, t) {
      if (!snap || !snap.length) return;
      let minX = CX - G.TABLE_W / 2, maxX = CX + G.TABLE_W / 2, minY = 0;
      snap.forEach((s) => {
        const rr = Math.max(s.r.bbox.w, s.r.bbox.h) / 2;
        minX = Math.min(minX, s.x - rr); maxX = Math.max(maxX, s.x + rr); minY = Math.min(minY, s.y - rr);
      });
      const maxY = 60;
      const sc = Math.min(w / (maxX - minX), h / (maxY - minY), 1.4);
      ctx.save();
      ctx.translate(x + w / 2, y + h);
      ctx.scale(sc, sc);
      ctx.translate(-(minX + maxX) / 2, -maxY);
      // 机
      const x0 = CX - G.TABLE_W / 2;
      ctx.fillStyle = '#d9954f'; ctx.fillRect(x0, 0, G.TABLE_W, 40); ctx.fillStyle = '#f0b673'; ctx.fillRect(x0, 0, G.TABLE_W, 12);
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(x0, 0, G.TABLE_W, 40);
      snap.forEach((s) => O.drawRenderable(ctx, s.r, s.x, s.y, s.a, t || 0));
      ctx.restore();
    },
    outlinedText,
  };
})();
