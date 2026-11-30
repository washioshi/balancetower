/* =========================================================
 *  限界バランス・タワー  ゲーム本体
 *  - 物理（Matter.js）・判定・スコア・イベント・描画
 *  - DOM には触らない（UI へは emit で通知）。ヘッドレスでテスト可能。
 * ========================================================= */
(function () {
  const M = window.Matter;
  const G = window.GAME_CONFIG;
  const O = window.Objs;
  const W = G.W, CX = G.W / 2;
  const PX = G.PX_PER_M;
  const STEP = 1000 / 120;            // 物理の固定ステップ(ms)
  const GRAV = 1.1;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  const CAUSES = {
    sigh: L('謎のため息に吹き飛ばされた', "Blown away by a mysterious sigh"),
    tilt: L('机の傾きに耐えられなかった', "Could not handle the tilting desk"),
    phone: L('スマホに着信があった', "The phone got a call"),
    cat: L('猫が寝返りを打った', "The cat rolled over in its sleep"),
    senpai: L('トゲトゲがキレて跳ねた', "The spiky guy got mad and jumped"),
    bounce: L('跳ねる物に弾かれた', "Knocked off by something bouncy"),
    spring: L('ばねにビヨーンと飛ばされた', "Launched by the spring. Boing!"),
    cactus: L('サボテンにチクッとされた', "Poked by the cactus"),
    roll: L('ころころ転がっていった', "It just rolled away"),
    greedy: L('欲張って端に置いた', "Got greedy and placed it on the edge"),
    tofu: L('豆腐がスルッと滑った', "The tofu slipped right off"),
    pudding: L('プリンがぷるんと滑った', "The pudding wobbled and slid"),
    miss: L('足場のない所に落とした', "Dropped it where there was nothing to land on"),
    heavy: L('重さに耐えきれず崩れた', "Collapsed under its own weight"),
    idle: L('放置したら勝手に落ちた', "Waited too long and it dropped by itself"),
  };

  const EVENTS = {
    sigh: { name: L('謎のため息', "Mysterious Sigh"), sub: L('横風が来る！重心を低く！', "Side wind incoming! Keep it low!"), warn: 2.0, dur: 2.8 },
    tilt: { name: L('机がナナメってる気が…', "Is the desk... tilting?"), sub: L('傾く方向の逆に寄せろ！', "Lean against the tilt!"), warn: 2.0, dur: 4.5 },
    focus: { name: L('集中タイム', "Focus Time"), sub: L('時間がゆっくり＆得点1.5倍！', "Slow motion & 1.5x points!"), warn: 1.2, dur: 6.0 },
  };

  class Game {
    constructor(opts) {
      opts = opts || {};
      this.headless = !!opts.headless;
      this.listeners = {};
      this.bestHeight = opts.bestHeight || 0;
      this.phase = 'idle';
    }

    on(name, fn) { (this.listeners[name] = this.listeners[name] || []).push(fn); }
    emit(name, data) { if (this.demo) return; (this.listeners[name] || []).forEach((fn) => fn(data)); }

    /* ================= 初期化 ================= */
    start(seed, opts) {
      opts = opts || {};
      if (this.engine) { M.World.clear(this.engine.world, false); M.Engine.clear(this.engine); }
      this.seed = seed == null ? (Math.random() * 1e9) | 0 : seed;
      this.rng = mulberry32(this.seed);
      if (opts.bestHeight != null) this.bestHeight = opts.bestHeight;

      const engine = M.Engine.create({ positionIterations: 12, velocityIterations: 10, enableSleeping: false });
      engine.gravity.y = GRAV;
      engine.gravity.scale = 0.001;
      this.engine = engine;
      this.table = M.Bodies.rectangle(CX, 20, G.TABLE_W, 40, { isStatic: true, friction: 0.9, frictionStatic: 1, restitution: 0, label: 'table' });
      this.table.plugin = { type: 'table' };
      M.World.add(engine.world, this.table);
      M.Events.on(engine, 'collisionStart', (e) => this.onCollision(e));

      this.bodies = [];
      this.pendingBounce = [];
      this.t = 0; this.realT = 0; this.acc = 0;
      this.phase = 'play';
      this.score = 0; this.combo = 0; this.maxCombo = 0;
      this.lives = G.LIVES; this.count = 0; this.drops = 0;
      this.giri = 0; this.edge = 0; this.recover = 0; this.feverCount = 0;
      this.noMiss = 0; this.maxNoMiss = 0; this.placed = {};
      this.sameChain = 0; this.maxSameChain = 0; this.lastPlacedType = null;
      this.height = 0; this.maxHeight = 0; this.towerTop = 0;
      this.feverGauge = 0; this.feverT = 0;
      this.slowmoT = 0; this.slowmoCd = 0; this.overT = 0;
      this.danger = 0; this.dangerSm = 0;
      this.ep = { active: false, peak: 0, calm: 0, hadFall: false, dropDuring: false };
      this.event = null; this.nextEventT = null; this.lastEventType = null;
      this.incidents = []; this.falls = [];
      this.genHist = []; this.genCount = 0; this.sinceSafe = 0;
      this.introQ = ['box', 'pudding', 'cat'];
      this.zoneShown = false;
      this.camY = -(G.H - 180); this.camShake = 0; this.camRot = 0;
      this.particles = []; this.floaters = []; this.winds = [];
      this.snapshot = null;
      this.idleT = 0;
      this.firstDrop = true;
      this.missions = window.Save.pickMissions(this.rng).map((m) => ({ def: m, done: false, prog: 0 }));
      this.next = this.genType();
      this.held = null;
      this.spawnT = 0;
      this.spawnHeld();
      this.emit('start', this);
    }

    /* ================= 出現ロジック ================= */
    genType() {
      let type;
      if (this.introQ.length) type = this.introQ.shift();
      else {
        const n = this.genCount;
        // 個数に応じて段階的に解禁（序盤は覚えやすい物だけ）
        const w = {};
        Object.keys(O.DEFS).forEach((k) => {
          const d = O.DEFS[k];
          w[k] = n >= d.min ? d.w : 0;
        });
        w.box = Math.max(0.5, 2.2 - n * 0.1);
        if (n >= 6) w.senpai = Math.min(1.4, 0.6 + n * 0.03);
        const h = this.genHist;
        const last = h[h.length - 1], last2 = h[h.length - 2];
        if (last && last === last2) w[last] = 0;                         // 3連続はなし
        if (last === 'senpai') w.senpai = 0;                              // トゲトゲ連続なし
        const nonFlat = (k) => !O.DEFS[k].flat;
        const round = (k) => !!O.DEFS[k].round;
        if (last && round(last)) Object.keys(w).forEach((k) => { if (round(k)) w[k] = 0; }); // 転がる物の連続なし
        if (last && last2 && nonFlat(last) && nonFlat(last2)) {           // クセ強が2連続なら平らな物を保証
          Object.keys(w).forEach((k) => { if (nonFlat(k)) w[k] = 0; });
        }
        if (this.sinceSafe >= 7) {                                        // 救済：一定間隔で辞書/段ボール
          type = this.rng() < 0.6 ? 'jisho' : 'box';
        } else {
          const keys = Object.keys(w);
          const sum = keys.reduce((a, k) => a + w[k], 0);
          let r = this.rng() * sum;
          type = keys[keys.length - 1];
          for (const k of keys) { r -= w[k]; if (r <= 0) { type = k; break; } }
        }
      }
      this.genHist.push(type);
      if (this.genHist.length > 8) this.genHist.shift();
      this.sinceSafe = (type === 'box' || type === 'jisho') ? 0 : this.sinceSafe + 1;
      this.genCount++;
      return type;
    }

    spawnHeld() {
      const type = this.next;
      this.next = this.genType();
      const facing = (type === 'ufo' || type === 'duck') ? (this.rng() < 0.5 ? -1 : 1) : 1;
      const r = O.makeRenderable(type, facing);
      const prevX = this.held ? this.held.x : (this.lastDropX != null ? this.lastDropX : CX);
      this.held = { type, facing, rot: 0, angle: 0, x: prevX, tx: prevX, y: this.spawnY(), r, claw: 0, born: this.realT };
      this.clampHeld();
      this.idleT = 0;
      this.emit('held', this.held);
    }

    /** 手元の物体の高さ：揺れている物も含めた全物体の最上部より上（めり込み防止） */
    topAll() {
      let top = 0;
      for (const b of this.bodies) {
        if (b.plugin.fallen) continue;
        if (b.plugin.eval && !b.plugin.eval.touched) continue; // 落下中の物は除く
        if (b.bounds.min.y < top) top = b.bounds.min.y;
      }
      return top;
    }
    spawnY() { return Math.min(this.topAll(), this.towerTop, 0) - G.SPAWN_ABOVE_TOP; }

    /* ================= 入力 ================= */
    heldHalfW() {
      const h = this.held; if (!h) return 40;
      const b = h.r.bbox;
      const c = Math.abs(Math.cos(h.angle)), s = Math.abs(Math.sin(h.angle));
      return (b.w * c + b.h * s) / 2;
    }
    clampHeld() {
      if (!this.held) return;
      const hw = this.heldHalfW();
      this.held.tx = clamp(this.held.tx, hw + 4, W - hw - 4);
      this.held.x = clamp(this.held.x, hw + 4, W - hw - 4);
    }
    aimTo(x) { if (!this.held || this.phase !== 'play') return; this.held.tx = x; this.idleT = 0; this.clampHeld(); }
    nudge(dx) { if (!this.held || this.phase !== 'play') return; this.held.tx += dx; this.idleT = 0; this.clampHeld(); }
    rotate(dir) {
      if (!this.held || this.phase !== 'play') return false;
      this.held.rot = (this.held.rot + (dir || 1) + 4) % 4;
      this.held.angle = this.held.rot * Math.PI / 2;
      this.idleT = 0;
      this.clampHeld();
      this.emit('sfx', { key: 'rotate' });
      return true;
    }

    drop(auto) {
      if (!this.held || this.phase !== 'play') return false;
      const h = this.held;
      const b = O.build(h.type, h.x, Math.min(h.y, this.spawnY()), h.facing); // 念のため常に塔より上から
      M.Body.setAngle(b, h.angle);
      M.Body.setVelocity(b, { x: 0, y: 1.5 });
      b.plugin.fx.seed = this.rng();
      b.plugin.eval = {
        t0: this.t, touched: false, touchT: 0, calm: 0, done: false,
        focus: this.event && this.event.type === 'focus' && this.event.phase === 'on',
        duringDanger: this.ep.active,
      };
      b.plugin.calmT = 0; b.plugin.settledOnce = false; b.plugin.rest = 0;
      b.plugin.dropIdx = this.drops;
      this.initBehavior(b);
      M.World.add(this.engine.world, b);
      this.bodies.push(b);
      this.drops++;
      if (this.ep.active) this.ep.dropDuring = true;
      if (auto) this.incident('idle');
      this.lastDropX = h.x;
      this.held = null;
      this.spawnT = G.DROP_COOLDOWN;
      this.idleT = 0;
      this.emit('sfx', { key: 'drop', pitch: 0.9 + this.rng() * 0.2 });
      this.emit('drop', { type: h.type, auto: !!auto, first: this.firstDrop });
      this.firstDrop = false;
      return true;
    }

    /* ================= 物体ごとのクセ ================= */
    initBehavior(b) {
      const p = b.plugin;
      const R = () => this.rng();
      if (p.type === 'cat') p.fx.rollT = 7 + R() * 5;
      if (p.type === 'phone') p.fx.ringT = 7 + R() * 5;
      if (p.type === 'senpai') p.fx.madT = 9 + R() * 5;
      p.fx.rollWarn = 0; p.fx.ringWarn = 0; p.fx.ring = 0; p.fx.madWarn = 0;
    }

    loadAbove(b) {
      // b の上に乗っている物の質量合計
      let m = 0;
      const pairs = this.engine.pairs.list;
      for (let i = 0; i < pairs.length; i++) {
        const pr = pairs[i];
        if (!pr.isActive) continue;
        const a = pr.bodyA.parent, c = pr.bodyB.parent;
        const o = a === b ? c : (c === b ? a : null);
        if (o && !o.isStatic && o.position.y < b.position.y - 8) m += o.mass;
      }
      return m;
    }

    updateBehaviors(dt) {
      for (const b of this.bodies) {
        const p = b.plugin;
        if (p.fallen) continue;
        const fx = p.fx;
        // ぷるぷる（見た目）
        if (O.DEFS[p.type].jiggle) {
          p.jigV += (-p.jig * 260 - p.jigV * 9) * dt;
          p.jig += p.jigV * dt;
          if (Math.abs(b.angularVelocity) > 0.02) p.jigV += (this.rng() - 0.5) * 2;
        }
        if (fx.cool > 0) fx.cool -= dt;
        if (!p.settledOnce || this.phase !== 'play') continue;
        if (p.type === 'cat') {
          fx.rollT -= dt;
          fx.rollWarn = fx.rollT < 1.3 && fx.rollT > 0 ? 1 : 0;
          if (fx.rollT <= 0) {
            const load = this.loadAbove(b);
            const k = 1 / (1 + load / b.mass * 1.5);
            const dir = this.rng() < 0.5 ? -1 : 1;
            M.Body.setAngularVelocity(b, b.angularVelocity + dir * 0.024 * k);
            M.Body.setVelocity(b, { x: b.velocity.x + dir * 0.35 * k, y: b.velocity.y - 0.9 * k });
            fx.rollT = 8 + this.rng() * 6;
            this.incident('cat');
            this.emit('sfx', { key: 'shake', pitch: 0.7 });
            this.addFloater(b.position.x, b.bounds.min.y - 24, L('ゴロン', "Roll"), '#fff2b8', 20);
          }
        } else if (p.type === 'phone') {
          fx.ringT -= dt;
          fx.ringWarn = fx.ringT < 1.1 && fx.ringT > 0 ? 1 : 0;
          if (fx.ringT <= 0 && fx.ring <= 0) {
            fx.ring = 1.5;
            fx.ringT = 9 + this.rng() * 6;
            this.incident('phone');
            this.emit('sfx', { key: 'shake' });
          }
          if (fx.ring > 0) fx.ring -= dt;
        } else if (p.type === 'senpai') {
          fx.madT -= dt;
          fx.madWarn = fx.madT < 1.3 && fx.madT > 0 ? 1 : 0;
          if (fx.madT <= 0) {
            const load = this.loadAbove(b);
            const k = 1 / (1 + load / b.mass * 1.5);
            const dir = this.rng() < 0.5 ? -1 : 1;
            M.Body.setVelocity(b, { x: b.velocity.x + dir * 0.9 * k, y: b.velocity.y - 4.2 * k });
            M.Body.setAngularVelocity(b, b.angularVelocity + dir * 0.05 * k);
            fx.madT = 10 + this.rng() * 6;
            this.incident('senpai');
            this.addFloater(b.position.x, b.bounds.min.y - 24, L('ムカッ！', "Grr!"), '#ffb3a8', 22);
            this.emit('sfx', { key: 'land', pitch: 1.4 });
          }
        }
      }
    }

    /** 物理サブステップごとに力を加える（力はステップ毎にリセットされる） */
    applyForces() {
      const ev = this.event;
      const gs = this.engine.gravity.scale;
      if (ev && ev.phase === 'on' && ev.type === 'sigh') {
        const u = ev.t / ev.dur;
        const env = Math.sin(Math.PI * clamp(u, 0, 1));
        const a = ev.power * env;
        for (const b of this.bodies) if (!b.plugin.fallen) b.force.x += b.mass * gs * a * ev.dir;
      }
      // 豆腐のツルツル：豆腐が絡む接触面が傾いていたら、上側の物体を斜面方向へ滑らせる
      const gx = this.engine.gravity.x, gy = this.engine.gravity.y;
      const pairs = this.engine.pairs.list;
      for (let i = 0; i < pairs.length; i++) {
        const pr = pairs[i];
        if (!pr.isActive) continue;
        const a = pr.bodyA.parent, c = pr.bodyB.parent;
        const ta = a.plugin && a.plugin.type, tc = c.plugin && c.plugin.type;
        if (ta !== 'tofu' && tc !== 'tofu') continue;
        const up = a.position.y < c.position.y ? a : c, low = up === a ? c : a;
        if (up.isStatic) continue;
        let nx = pr.collision.normal.x, ny = pr.collision.normal.y;
        if (nx * (up.position.x - low.position.x) + ny * (up.position.y - low.position.y) < 0) { nx = -nx; ny = -ny; }
        if (ny > -0.5) continue; // 側面同士の接触は対象外
        const sinT = Math.abs(nx);                      // 面の傾き
        const eff = Math.max(0, sinT - 0.087);          // 5°未満は無視
        if (eff <= 0) continue;
        // 斜面に沿った重力成分の向き
        const dot = gx * nx + gy * ny;
        let px = gx - dot * nx, py = gy - dot * ny;
        const len = Math.hypot(px, py) || 1;
        const k = eff * 0.9 * GRAV;
        up.force.x += up.mass * gs * k * px / len;
        up.force.y += up.mass * gs * k * py / len;
      }
      for (const b of this.bodies) {
        const fx = b.plugin.fx;
        if (b.plugin.type === 'phone' && fx.ring > 0 && !b.plugin.fallen) {
          const ph = this.t * 70;
          b.force.x += b.mass * gs * 0.32 * Math.sin(ph);
          b.force.y += b.mass * gs * 0.12 * Math.cos(ph * 1.3);
          b.torque += b.inertia * 0.0000012 * Math.sin(ph * 0.7);
        }
      }
    }

    /* ================= 衝突 ================= */
    onCollision(e) {
      for (const pr of e.pairs) {
        const a = pr.bodyA.parent, b = pr.bodyB.parent;
        const pa = a.plugin, pb = b.plugin;
        const da = pa && O.DEFS[pa.type], db = pb && O.DEFS[pb.type];
        const rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
        // 衝撃吸収（プリン・ゼリー）とぷるぷる
        const absorb = (da && da.absorb) || (db && db.absorb);
        if (absorb) pr.restitution = 0;
        [[a, da], [b, db]].forEach(([x, d]) => {
          if (d && d.jiggle) x.plugin.jigV += Math.min(14, rel * 2.2) * (d.bounce ? 1 : (this.rng() < 0.5 ? -1 : 1));
        });
        // 跳ねる物の反発：Matter.js は積み重なった動的物体同士だと反発が消えるので自前で与える
        const bounce = Math.max((da && da.bounce) || 0, (db && db.bounce) || 0);
        if (bounce && !absorb && !a.isStatic && !b.isStatic) {
          const n = pr.collision.normal;
          // 近づいている速さが大きい方（＝落ちてきた方）を跳ね返す
          const mover = Math.hypot(a.velocity.x, a.velocity.y) > Math.hypot(b.velocity.x, b.velocity.y) ? a : b;
          const other = mover === a ? b : a;
          let nx = n.x, ny = n.y;
          if (nx * (mover.position.x - other.position.x) + ny * (mover.position.y - other.position.y) < 0) { nx = -nx; ny = -ny; }
          const vrel = (mover.velocity.x - other.velocity.x) * nx + (mover.velocity.y - other.velocity.y) * ny;
          if (vrel < -2.2) {
            this.pendingBounce.push({ b: mover, nx, ny, v: -vrel * bounce });
            const src = other.plugin && other.plugin.type;
            if (src === 'spring') { this.incident('spring'); this.addFloater(other.position.x, other.bounds.min.y - 20, L('ビヨーン', "Boing"), '#ffe14d', 22); }
            else this.incident('bounce');
          }
        }
        // サボテンのトゲ：触れた物を少し押し返す
        const spikeA = pr.bodyA.label === 'spike', spikeB = pr.bodyB.label === 'spike';
        if ((spikeA || spikeB) && !a.isStatic && !b.isStatic) {
          const cac = spikeA ? a : b, other = cac === a ? b : a;
          if (!(cac.plugin.fx.cool > 0)) {
            cac.plugin.fx.cool = 0.6;
            const dx = other.position.x - cac.position.x, dy = other.position.y - cac.position.y, dist = Math.hypot(dx, dy) || 1;
            this.pendingBounce.push({ b: other, nx: dx / dist, ny: dy / dist, v: 1.6 });
            this.incident('cactus');
            this.addFloater(other.position.x, other.bounds.min.y - 16, L('チクッ', "Poke"), '#7ee081', 20);
          }
        }
        // アヒルの「ピッ」・お皿の「ガシャン」（見た目と音だけ）
        [[a, pa], [b, pb]].forEach(([x, p]) => {
          if (!p || !p.fx || p.fx.cool > 0) return;
          if (p.type === 'duck' && rel > 2) { p.fx.cool = 0.4; this.addFloater(x.position.x, x.bounds.min.y - 12, L('ピッ', "Squeak"), '#ffe14d', 18); this.emit('sfx', { key: 'rotate', pitch: 1.8 }); }
          if (p.type === 'plates' && rel > 6) { p.fx.cool = 0.8; this.addFloater(x.position.x, x.bounds.min.y - 12, L('ガシャン', "Clang"), '#bfe3f2', 20); this.emit('sfx', { key: 'shake', pitch: 1.6 }); }
        });
        [[a, b], [b, a]].forEach(([s, o]) => {
          const ps = s.plugin;
          if (!ps || !ps.eval || ps.eval.touched) return;
          ps.eval.touched = true;
          ps.eval.touchT = this.t;
          const sp = Math.hypot(s.velocity.x - o.velocity.x, s.velocity.y - o.velocity.y);
          const k = clamp(sp / 8, 0.2, 1);
          this.emit('sfx', { key: 'land', vol: k, pitch: 0.85 + this.rng() * 0.3 });
          this.burst(s.position.x, s.bounds.max.y, 6 + Math.round(k * 6), '#e8dcc0', 2.5, 'dust');
          this.camShake = Math.max(this.camShake, k * (s.mass > 10 ? 5 : 2.5));
        });
      }
    }

    /* ================= 更新 ================= */
    update(dtReal) {
      dtReal = Math.min(dtReal, 1 / 20);
      this.realT += dtReal;
      if (this.phase === 'paused' || this.phase === 'idle') return;

      // 時間の流れ（スロー・集中タイム）
      let ts = 1;
      if (this.event && this.event.type === 'focus' && this.event.phase === 'on') ts = 0.6;
      if (this.slowmoT > 0) { this.slowmoT -= dtReal; ts = Math.min(ts, 0.4); }
      if (this.phase === 'over') ts = this.overT < 1.3 ? 0.4 : 1;
      this.slowmoCd -= dtReal;
      this.ts = ts;
      const dt = dtReal * ts;
      this.t += dt;

      // 物理（固定ステップ）
      this.engine.timing.timeScale = 1;
      this.acc += dt * 1000;
      let n = 0;
      while (this.acc >= STEP && n < 10) {
        this.applyForces();
        M.Engine.update(this.engine, STEP);
        if (this.pendingBounce.length) {
          for (const pb of this.pendingBounce) {
            M.Body.setVelocity(pb.b, { x: pb.b.velocity.x + pb.nx * pb.v, y: pb.b.velocity.y + pb.ny * pb.v });
          }
          this.pendingBounce.length = 0;
        }
        this.acc -= STEP; n++;
      }
      if (n >= 10) this.acc = 0;

      this.updateBehaviors(dt);
      this.updateTilt();
      this.updateBodies(dt);
      this.updateDanger(dtReal, dt);
      this.updateEvents(dt);
      this.updateHeld(dtReal);
      this.updateFever(dt);
      this.updateCamera(dtReal);
      this.updateFx(dtReal);

      if (this.phase === 'over') {
        this.overT += dtReal;
        if (!this.resultSent && this.overT > 1.9) { this.resultSent = true; this.emit('result', this.buildResult()); }
      }
    }

    updateTilt() {
      const ev = this.event;
      let target = 0;
      if (ev && ev.type === 'tilt' && ev.phase === 'on') {
        const u = ev.t / ev.dur;
        const env = u < 0.2 ? u / 0.2 : u > 0.8 ? (1 - u) / 0.2 : 1;
        target = ev.dir * ev.power * env;
      }
      this.camRot = target;
      this.engine.gravity.x = Math.sin(target) * GRAV;
      this.engine.gravity.y = Math.cos(target) * GRAV;
    }

    updateBodies(dt) {
      let top = 0;
      let calmTower = true;
      for (const b of this.bodies) {
        const p = b.plugin;
        if (p.fallen) {
          p.fallT += dt;
          if (p.fallT > 3 && !p.removed) { M.World.remove(this.engine.world, b); p.removed = true; }
          continue;
        }
        const sp = Math.hypot(b.velocity.x, b.velocity.y);
        const av = Math.abs(b.angularVelocity);
        // 落下判定
        const offX = Math.abs(b.position.x - CX) > G.TABLE_W / 2 + 80;
        if (b.position.y > 230 || (offX && b.velocity.y > 5 && b.position.y > -40) || b.position.x < -150 || b.position.x > W + 150) {
          this.handleFall(b);
          continue;
        }
        if (sp < 0.25 && av < 0.012) p.calmT += dt; else p.calmT = 0;
        if (p.calmT > 0.4) {
          if (!p.settledOnce) p.settledOnce = true;
          p.rest = b.angle;
        }
        if (p.settledOnce) top = Math.min(top, b.bounds.min.y);
        if (p.settledOnce && p.calmT <= 0.25) calmTower = false;
        // 着地評価
        const ev = p.eval;
        if (ev && !ev.done && ev.touched) {
          if (sp < 0.25 && av < 0.008) ev.calm += dt; else ev.calm = 0;
          if (ev.calm > 0.45 || this.t - ev.t0 > 4.5) this.evaluate(b);
        }
        // 表情
        p.exprT -= dt;
        if (p.exprT > 0) { /* 一時表情を維持 */ } else if (this.phase === 'over') p.expr = 'scared';
        else if (this.dangerSm > 0.45 || av > 0.05) p.expr = 'scared';
        else p.expr = 'calm';
      }
      this.towerTop = top;
      if (this.phase === 'play') {
        this.height = -top / PX;
        if (calmTower && this.height > this.maxHeight + 0.004) {
          this.maxHeight = this.height;
          this.takeSnapshot();
          if (!this.zoneShown && this.bestHeight >= 0.6 && this.maxHeight > this.bestHeight) {
            this.zoneShown = true;
            this.emit('banner', { text: L('限界突破！', "Beyond the Limit!"), sub: L('自己ベスト更新中：ここから得点1.5倍', "New personal best zone: 1.5x points"), kind: 'record' });
            this.emit('sfx', { key: 'record' });
          }
          this.checkMissions();
        }
      }
    }

    takeSnapshot() {
      this.snapshot = this.bodies.filter((b) => !b.plugin.fallen).map((b) => ({
        r: { type: b.plugin.type, localParts: b.plugin.localParts, facing: b.plugin.facing, bbox: b.plugin.bbox, expr: 'calm', fx: { seed: 0 }, jig: 0 },
        x: b.position.x, y: b.position.y, a: b.angle,
      }));
    }

    /** 物体の上面(top=true) / 底面 の x 範囲（端から tol px 以内の頂点） */
    static faceRange(body, top, tol) {
      const parts = body.parts.length > 1 ? body.parts.slice(1) : [body];
      let ext = top ? Infinity : -Infinity;
      parts.forEach((p) => p.vertices.forEach((v) => { ext = top ? Math.min(ext, v.y) : Math.max(ext, v.y); }));
      let lo = Infinity, hi = -Infinity;
      parts.forEach((p) => p.vertices.forEach((v) => {
        if (top ? v.y <= ext + tol : v.y >= ext - tol) { lo = Math.min(lo, v.x); hi = Math.max(hi, v.x); }
      }));
      return [lo, hi];
    }

    /** b を支えている面の x 範囲（b の底面と、下にある物の上面の重なり） */
    supportSpan(b) {
      let lo = Infinity, hi = -Infinity;
      const bottom = Game.faceRange(b, false, 18);
      const pairs = this.engine.pairs.list;
      for (let i = 0; i < pairs.length; i++) {
        const pr = pairs[i];
        if (!pr.isActive) continue;
        const a = pr.bodyA.parent, c = pr.bodyB.parent;
        const o = a === b ? c : (c === b ? a : null);
        if (!o || o.position.y < b.position.y - 4) continue;
        const top = o.isStatic ? [o.bounds.min.x, o.bounds.max.x] : Game.faceRange(o, true, 14);
        let l = Math.max(bottom[0], top[0]), h = Math.min(bottom[1], top[1]);
        if (l > h) {
          // 角で支えている場合は接触点
          l = Infinity; h = -Infinity;
          const n = pr.contactCount != null ? pr.contactCount : pr.contacts.length;
          for (let k = 0; k < n; k++) {
            const v = pr.contacts[k] && pr.contacts[k].vertex;
            if (v) { l = Math.min(l, v.x); h = Math.max(h, v.x); }
          }
          if (l > h) continue;
        }
        lo = Math.min(lo, l); hi = Math.max(hi, h);
      }
      return lo <= hi ? [lo, hi] : null;
    }

    evaluate(b) {
      const p = b.plugin, ev = p.eval;
      ev.done = true;
      if (this.phase !== 'play') return;
      const def = O.DEFS[p.type];
      // 攻め置き度：重心が足場の端にどれだけ寄っているか（0=中央, 1=端の真上）
      const span = this.supportSpan(b);
      let hang = 0;
      if (span) {
        const half = Math.max(8, (span[1] - span[0]) / 2);
        hang = clamp(Math.abs(b.position.x - (span[0] + span[1]) / 2) / half, 0, 1.2);
      }
      ev.hang = hang;
      const hM = Math.max(0, -b.bounds.min.y / PX);
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.count++;
      this.noMiss++; this.maxNoMiss = Math.max(this.maxNoMiss, this.noMiss);
      this.placed[p.type] = (this.placed[p.type] || 0) + 1;
      this.sameChain = this.lastPlacedType === p.type ? this.sameChain + 1 : 1;
      this.maxSameChain = Math.max(this.maxSameChain, this.sameChain);
      this.lastPlacedType = p.type;

      let edgeMul = 1, label = null, gauge = 1;
      if (hang >= 0.56) { edgeMul = 3; label = L('限界攻め！', "Edge Master!"); gauge += 2; this.edge++; }
      else if (hang >= 0.36) { edgeMul = 1.8; label = L('攻め置き', "Edgy!"); gauge += 1; this.edge++; }
      if (label) this.incident('greedy');
      const mult = this.multiplier();
      const focusMul = ev.focus ? 1.5 : 1;
      const pts = Math.round(def.pts * (1 + hM * 0.35) * edgeMul * mult * focusMul);
      this.score += pts;
      this.addGauge(gauge + (ev.focus ? 1 : 0));
      const y = b.bounds.min.y - 18;
      this.addFloater(b.position.x, y, '+' + pts, '#ffe14d', 26);
      if (label) {
        this.addFloater(b.position.x, y - 30, label, '#ff8a3d', 24);
        this.emit('sfx', { key: 'edge' });
        this.burst(b.position.x, b.bounds.min.y, 14, '#ffcf33', 4, 'spark');
      }
      if (this.combo >= 3) this.emit('sfx', { key: 'combo', pitch: 0.8 + Math.min(this.combo, 20) * 0.04 });
      this.emit('place', { type: p.type, pts, hang, label, combo: this.combo });
      this.checkMissions();
    }

    multiplier() {
      const comboMul = 1 + Math.min(this.combo, 20) * 0.05;
      const fever = this.feverT > 0 ? 2 : 1;
      const zone = this.bestHeight >= 0.6 && this.height > this.bestHeight ? 1.5 : 1;
      return comboMul * fever * zone;
    }

    addGauge(n) {
      if (this.feverT > 0) return;
      this.feverGauge = Math.min(G.FEVER_GAUGE, this.feverGauge + n);
      if (this.feverGauge >= G.FEVER_GAUGE) {
        this.feverT = G.FEVER_TIME;
        this.feverGauge = 0;
        this.feverCount++;
        this.emit('fever', true);
        this.emit('sfx', { key: 'fever' });
        this.emit('cutin', { kind: 'fever', text: L('フィーバー!!', "FEVER!!"), sub: L('得点2倍', "2x points") });
        this.checkMissions();
      }
    }

    updateFever(dt) {
      if (this.feverT > 0) {
        this.feverT -= dt;
        if (this.feverT <= 0) { this.feverT = 0; this.emit('fever', false); }
      }
    }

    /* ================= ギリセーフ検出 ================= */
    updateDanger(dtReal, dt) {
      let d = 0;
      for (const b of this.bodies) {
        const p = b.plugin;
        if (p.fallen) continue;
        const av = Math.abs(b.angularVelocity);
        let v = 0;
        if (p.settledOnce) {
          const da = Math.abs(b.angle - p.rest);
          const sp = Math.hypot(b.velocity.x, b.velocity.y);
          v = av * 14 + da * 3 + Math.max(0, sp - 0.5) * 0.22;
        } else if (p.eval && p.eval.touched && this.t - p.eval.touchT > 0.35) {
          v = av * 14;
        }
        if (v > d) d = v;
      }
      this.danger = d;
      this.dangerSm = lerp(this.dangerSm, d, 1 - Math.exp(-dtReal * 8));
      if (this.phase !== 'play') return;
      const ep = this.ep;
      if (!ep.active) {
        if (d >= 0.7) Object.assign(ep, { active: true, peak: d, calm: 0, hadFall: false, dropDuring: false, startT: this.t });
      } else {
        ep.peak = Math.max(ep.peak, d);
        if (d > 1.2 && this.slowmoCd <= 0) {
          this.slowmoT = 0.5; this.slowmoCd = 2.5;
          const tb = this.bodies.filter((x) => !x.plugin.fallen).sort((p, q) => p.bounds.min.y - q.bounds.min.y)[0];
          if (tb) this.addFloater(tb.position.x, tb.bounds.min.y - 30, L('ヒヤッ…', "Yikes..."), '#9fd8ff', 26);
          this.emit('hiyari', d);
        }
        if (d < 0.3) ep.calm += dt; else ep.calm = 0;
        if (ep.calm > 0.5) {
          ep.active = false;
          if (!ep.hadFall && ep.peak >= 0.8) this.giriSafe(ep.peak, ep.dropDuring);
        }
      }
    }

    giriSafe(peak, recovered) {
      this.giri++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const mult = this.multiplier();
      let bonus = Math.round((150 + Math.min(peak, 3) * 120) * mult);
      const big = peak >= 1.6;
      let text = big ? L('超ギリセーフ!!!', "SUPER CLOSE CALL!!!") : L('ギリセーフ!!', "Close Call!!");
      let sub = '+' + bonus;
      let gauge = 2;
      if (recovered) {
        const rb = Math.round(400 * mult);
        bonus += rb;
        this.recover++;
        text = L('神リカバリー!!', "Godlike Recovery!!");
        sub = L('立て直しボーナス +', "Recovery bonus +") + bonus;
        gauge += 3;
      }
      this.score += bonus;
      for (const b of this.bodies) if (!b.plugin.fallen) { b.plugin.expr = 'happy'; b.plugin.exprT = 1.4; }
      this.emit('cutin', { kind: recovered ? 'recover' : 'safe', text, sub, big });
      this.emit('sfx', { key: 'safe' });
      const topB = this.bodies.filter((b) => !b.plugin.fallen).sort((a, b) => a.bounds.min.y - b.bounds.min.y)[0];
      if (topB) this.burst(topB.position.x, topB.bounds.min.y, 26, '#ffcf33', 6, 'confetti');
      this.addGauge(gauge);
      this.checkMissions();
    }

    /* ================= 落下・ゲームオーバー ================= */
    incident(id) { this.incidents.push({ t: this.t, id }); if (this.incidents.length > 30) this.incidents.shift(); }

    findCause(b) {
      const p = b.plugin;
      const recent = this.incidents.filter((i) => this.t - i.t < 3.0 && i.id !== 'greedy');
      if (recent.length) return recent[recent.length - 1].id;
      const ev = p.eval;
      if (ev && !ev.done) {
        if (!ev.touched) return 'miss';
        if (O.DEFS[p.type].round) return 'roll';
        if (p.type === 'tofu') return 'tofu';
        if (p.type === 'pudding') return 'pudding';
        return 'miss';
      }
      const greedy = this.incidents.filter((i) => i.id === 'greedy' && this.t - i.t < 5);
      if (greedy.length) return 'greedy';
      if (O.DEFS[p.type].round) return 'roll';
      if (p.type === 'tofu') return 'tofu';
      if (p.type === 'pudding') return 'pudding';
      return 'heavy';
    }

    handleFall(b) {
      const p = b.plugin;
      p.fallen = true; p.fallT = 0; p.expr = 'panic'; p.exprT = 99;
      if (this.phase !== 'play') return;
      const cause = this.findCause(b);
      this.falls.push({ t: this.t, cause, type: p.type });
      this.lives--;
      this.combo = 0; this.noMiss = 0;
      this.ep.hadFall = true;
      if (this.feverT > 0) { this.feverT = 0; this.emit('fever', false); }
      this.emit('sfx', { key: 'fall' });
      this.camShake = Math.max(this.camShake, 6);
      if (this.lives <= 0) { this.gameOver(); return; }
      const sx = clamp(b.position.x, 60, W - 60);
      this.addFloater(sx, Math.min(b.position.y, this.camY + G.H - 160), L('あーっ！', "Nooo!"), '#ff6b5e', 30);
      this.emit('fall', { type: p.type, cause, text: CAUSES[cause], lives: this.lives });
    }

    gameOver() {
      this.phase = 'over';
      this.overT = 0;
      this.resultSent = false;
      this.held = null;
      this.event = null;
      this.camShake = 10;
      this.emit('sfx', { key: 'collapse' });
      setTimeout(() => this.emit('sfx', { key: 'gameover' }), this.headless ? 0 : 700);
      this.emit('gameover', {});
    }

    finalCause() {
      if (!this.falls.length) return 'heavy';
      const last = this.falls[this.falls.length - 1].t;
      const group = this.falls.filter((f) => last - f.t < 2.5);
      return group[0].cause;
    }

    buildResult() {
      const causeId = this.finalCause();
      this.checkMissions();
      return {
        score: this.score, height: Math.round(this.maxHeight * 100) / 100,
        count: this.count, drops: this.drops, giri: this.giri, edge: this.edge, recover: this.recover,
        fever: this.feverCount, maxCombo: this.maxCombo, maxNoMiss: this.maxNoMiss,
        placed: Object.assign({}, this.placed), causeId, causeText: CAUSES[causeId],
        missions: this.missions.map((m) => ({ text: m.def.text, done: m.done, reward: m.def.reward })),
        missionsDone: this.missions.filter((m) => m.done).length,
        snapshot: this.snapshot || [], seed: this.seed,
      };
    }

    /* ================= ミッション ================= */
    missionValue(key) {
      if (key.startsWith('type:')) return this.placed[key.slice(5)] || 0;
      switch (key) {
        case 'giri': return this.giri;
        case 'height': return this.maxHeight;
        case 'edge': return this.edge;
        case 'noMiss': return this.maxNoMiss;
        case 'combo': return this.maxCombo;
        case 'fever': return this.feverCount;
        case 'sameChain': return this.maxSameChain;
        case 'recover': return this.recover;
      }
      return 0;
    }
    checkMissions() {
      for (const m of this.missions) {
        m.prog = this.missionValue(m.def.key);
        if (!m.done && m.prog >= m.def.goal) {
          m.done = true;
          if (this.phase === 'play') {
            this.score += m.def.reward;
            this.emit('mission', m);
            this.emit('sfx', { key: 'mission' });
          }
        }
      }
    }

    /* ================= イベント ================= */
    updateEvents(dt) {
      if (this.phase !== 'play') return;
      if (this.count < G.EVENT_START_AT && !this.event) return;
      if (this.nextEventT == null) this.nextEventT = this.t + 6 + this.rng() * 5;
      const ev = this.event;
      if (!ev) {
        if (this.t >= this.nextEventT) {
          if (this.ep.active || this.feverT > 0) { this.nextEventT = this.t + 1.5; return; }
          this.startEvent();
        }
        return;
      }
      ev.t += dt;
      if (ev.phase === 'warn' && ev.t >= ev.warn) {
        ev.phase = 'on'; ev.t = 0;
        if (ev.type === 'sigh') this.emit('sfx', { key: 'sigh' });
        if (ev.type === 'tilt') this.emit('sfx', { key: 'shake', pitch: 0.6 });
        if (ev.type === 'focus') this.emit('sfx', { key: 'edge', pitch: 0.7 });
        this.emit('eventOn', ev);
      } else if (ev.phase === 'on') {
        if (ev.type === 'sigh' || ev.type === 'tilt') {
          ev.incT = (ev.incT || 0) - dt;
          if (ev.incT <= 0) { this.incident(ev.type); ev.incT = 0.4; }
        }
        if (ev.type === 'sigh' && this.rng() < 0.6) {
          this.winds.push({ x: ev.dir > 0 ? -40 : W + 40, y: this.rng() * G.H, v: ev.dir * (700 + this.rng() * 400), life: 1, len: 40 + this.rng() * 80 });
        }
        if (ev.t >= ev.dur) {
          this.event = null;
          this.lastEventType = ev.type;
          const gap = Math.max(10, 19 - this.count * 0.25) + this.rng() * 6;
          this.nextEventT = this.t + gap;
          this.emit('eventOff', ev);
        }
      }
    }

    startEvent(force) {
      const w = { sigh: 3, tilt: 2, focus: this.lives === 1 ? 3 : 1.6 };
      if (this.lastEventType) w[this.lastEventType] = 0;
      let type = force;
      if (!type) {
        const sum = w.sigh + w.tilt + w.focus;
        let r = this.rng() * sum;
        type = 'focus';
        for (const k of ['sigh', 'tilt', 'focus']) { r -= w[k]; if (r <= 0) { type = k; break; } }
      }
      const d = EVENTS[type];
      const hM = Math.max(this.height, 0);
      const ev = {
        type, name: d.name, sub: d.sub, warn: d.warn, dur: d.dur, t: 0, phase: 'warn',
        dir: this.rng() < 0.5 ? -1 : 1,
        power: type === 'sigh' ? Math.min(0.075, 0.04 + hM * 0.009) : type === 'tilt' ? (1.6 + Math.min(hM, 4) * 0.3) * Math.PI / 180 : 0,
      };
      this.event = ev;
      this.emit('eventWarn', ev);
      this.emit('sfx', { key: 'warn' });
    }

    /* ================= 手元の物体 ================= */
    updateHeld(dtReal) {
      if (this.phase !== 'play') return;
      if (!this.held) {
        this.spawnT -= dtReal;
        if (this.spawnT <= 0) this.spawnHeld();
        return;
      }
      const h = this.held;
      h.x = lerp(h.x, h.tx, 1 - Math.exp(-dtReal * 28));
      const sy = this.spawnY();
      h.y = sy < h.y ? sy : lerp(h.y, sy, 1 - Math.exp(-dtReal * 6)); // 上へは即座に、下へはゆっくり
      this.idleT += dtReal;
      if (this.idleT > G.IDLE_LIMIT) this.drop(true);
    }

    /* ================= カメラ・演出 ================= */
    updateCamera(dtReal) {
      const sy = this.held ? this.held.y : this.spawnY();
      const target = Math.min(-(G.H - 180), sy - 320);
      const k = target < this.camY ? 3 : 1.2;
      this.camY = lerp(this.camY, target, 1 - Math.exp(-dtReal * k));
      this.camShake = Math.max(0, this.camShake - dtReal * 20);
    }

    addFloater(x, y, text, color, size) {
      if (this.headless) return;
      this.floaters.push({ x, y, text, color, size: size || 24, life: 1.2, max: 1.2 });
    }

    burst(x, y, n, color, spd, kind) {
      if (this.headless) return;
      const cols = ['#ffcf33', '#e63b2e', '#2fb8a6', '#ffffff', '#4f8df7'];
      for (let i = 0; i < n; i++) {
        const a = kind === 'dust' ? Math.PI + this.rng() * Math.PI : this.rng() * Math.PI * 2;
        const s = spd * (0.4 + this.rng()) * 60;
        this.particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === 'confetti' ? 200 : 0),
          life: 0.5 + this.rng() * 0.6, max: 1, kind,
          color: kind === 'confetti' ? cols[i % cols.length] : color,
          size: kind === 'dust' ? 4 + this.rng() * 5 : 3 + this.rng() * 4, rot: this.rng() * 6,
        });
      }
      if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
    }

    updateFx(dt) {
      for (const p of this.particles) {
        p.life -= dt;
        p.vy += (p.kind === 'dust' ? 100 : 700) * dt;
        p.vx *= 1 - dt * (p.kind === 'dust' ? 4 : 1);
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 8;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const f of this.floaters) { f.life -= dt; f.y -= 40 * dt; }
      this.floaters = this.floaters.filter((f) => f.life > 0);
      for (const w of this.winds) { w.x += w.v * dt; w.life -= dt; }
      this.winds = this.winds.filter((w) => w.life > 0);
    }

    pause(on) {
      if (on && this.phase === 'play') { this.phase = 'paused'; return true; }
      if (!on && this.phase === 'paused') { this.phase = 'play'; return true; }
      return false;
    }

    /* ================= 着地予測 ================= */
    static vertAt(verts, x, wantMax) {
      // 多角形と縦線 x の交点の y（最小 or 最大）
      let best = null;
      for (let i = 0; i < verts.length; i++) {
        const a = verts[i], b = verts[(i + 1) % verts.length];
        if ((a.x <= x && b.x >= x) || (b.x <= x && a.x >= x)) {
          const y = a.x === b.x ? (wantMax ? Math.max(a.y, b.y) : Math.min(a.y, b.y)) : a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
          if (best === null || (wantMax ? y > best : y < best)) best = y;
        }
      }
      return best;
    }

    surfaceAt(x) {
      let best = Infinity;
      const list = [this.table].concat(this.bodies);
      for (const b of list) {
        if (b.plugin && b.plugin.fallen) continue;
        if (x < b.bounds.min.x || x > b.bounds.max.x) continue;
        const parts = b.parts.length > 1 ? b.parts.slice(1) : [b];
        for (const pt of parts) {
          const y = Game.vertAt(pt.vertices, x, false);
          if (y !== null && y < best) best = y;
        }
      }
      return best;
    }

    /** 今落としたらどこに着くか（真下に落ちた場合の近似） */
    predictLanding() {
      const h = this.held;
      if (!h) return null;
      const c = Math.cos(h.angle), s = Math.sin(h.angle);
      const parts = h.r.localParts.map((vs) => vs.map((v) => ({ x: v.x * c - v.y * s, y: v.x * s + v.y * c })));
      let minX = Infinity, maxX = -Infinity;
      parts.forEach((vs) => vs.forEach((v) => { minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); }));
      let bestY = Infinity, hit = false;
      const N = 11;
      for (let i = 0; i < N; i++) {
        const lx = minX + 1 + (maxX - minX - 2) * i / (N - 1);
        let bottom = null;
        parts.forEach((vs) => { const y = Game.vertAt(vs, lx, true); if (y !== null && (bottom === null || y > bottom)) bottom = y; });
        if (bottom === null) continue;
        const sy = this.surfaceAt(h.x + lx);
        if (sy === Infinity) continue;
        hit = true;
        bestY = Math.min(bestY, sy - bottom);
      }
      return hit ? { y: bestY, minX, maxX } : { y: null, minX, maxX };
    }
  }

  Game.CAUSES = CAUSES;
  window.Game = Game;
})();
