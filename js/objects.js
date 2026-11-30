/* =========================================================
 *  クソ物体カタログ（20種）
 *  - 当たり判定の頂点 = 描画の輪郭（見た目と判定を一致させる）
 *  - 各物体：見た目の特徴 / 物理のクセ / 置き方のコツ
 * ========================================================= */
(function () {
  const M = window.Matter;
  const INK = '#2a1a10';   // こげ茶の輪郭線
  const FONT = "'BIZ UDPGothic','Hiragino Kaku Gothic ProN','Hiragino Sans','Yu Gothic UI','Meiryo',sans-serif";

  /* ---------- 定義 ----------
   * flat:   上面が平らで積みやすい   round: 転がる
   * min:    何個目から出現するか     w: 出現の重み
   * bounce: 跳ね返り（自前で付与）   absorb: 衝撃吸収   sticky: ベタつく   slick: ツルツル
   * jiggle: ぷるぷる揺れる見た目 */
  const DEFS = {
    box: { name: L('段ボール箱', "Cardboard Box"), short: L('段ボール', "Box"), pts: 10, stars: 1, flat: true, min: 0, w: 1.2,
      feat: L('素直で軽い。クソ物体界の良心。', "Light and honest. The only decent junk around."), tip: L('迷ったら土台に。でも点は低い。', "When in doubt, use it as a base. Low points, though.") },
    jisho: { name: L('積み上がった本', "Stack of Books"), short: L('本', "Books"), pts: 12, stars: 1, flat: true, min: 0, w: 0.5,
      feat: L('平たく重く、よく止まる救世主。一定間隔で必ず来る。', "Flat, heavy and stays put. A savior that shows up regularly."), tip: L('グラついたタワーの上に乗せて重しにすると安定する。', "Put it on top of a wobbly tower as a weight to steady it.") },
    tofu: { name: L('つるつる豆腐', "Slippery Tofu"), short: L('豆腐', "Tofu"), pts: 20, stars: 2, flat: true, min: 0, w: 1.2, slick: true,
      feat: L('水平なら止まるが、少しでも傾いた面だとスルスル滑る。', "Stays on flat ground, but slides off any slope."), tip: L('水平な面の真ん中へ。上に乗せた物も滑らせるので注意。', "Aim for the middle of a flat surface. Things on top slide too.") },
    phone: { name: L('ぶるぶるスマホ', "Buzzing Phone"), short: L('スマホ', "Phone"), pts: 25, stars: 2, flat: true, min: 0, w: 1.1,
      feat: L('細長い。予告のあと着信してブルブル震える。', "Long and thin. After a warning, it rings and vibrates."), tip: L('回転して寝かせて置け。「着信」予告が出たら揺れが収まるまで待て。', "Rotate it to lay it flat. When CALL shows up, wait for the buzzing to stop.") },
    pudding: { name: L('ぷるぷるプリン', "Wobbly Pudding"), short: L('プリン', "Pudding"), pts: 30, stars: 2, flat: false, min: 0, w: 1.1, absorb: true, jiggle: true,
      feat: L('上がせまく、ややツルツル。衝撃は吸収する。', "Narrow top, a bit slippery. Absorbs impacts."), tip: L('跳ねる物のクッションに最適。逆さにすると上が広くなる。', "Great cushion for bouncy stuff. Flip it for a wider top.") },
    cat: { name: L('お昼寝ねこ', "Napping Cat"), short: L('ねこ', "Cat"), pts: 40, stars: 3, flat: true, min: 0, w: 1.1,
      feat: L('横長で重い。「ムニャ…」のあと寝返りを打つ。', "Long and heavy. After a sleepy mumble, it rolls over."), tip: L('重いので土台向き。上に重しを乗せると寝返りが弱まる。', "Heavy, so it makes a good base. Weight on top weakens the roll.") },
    pancake: { name: L('シロップパンケーキ', "Syrup Pancake"), short: L('パンケーキ', "Pancake"), pts: 15, stars: 1, flat: true, min: 0, w: 0.9, sticky: true,
      feat: L('シロップでベタベタ。上に乗った物がくっついて滑らない。', "Sticky with syrup. Things on top stick and do not slide."), tip: L('豆腐や丸い物の受け皿に。ここぞという時の接着剤。', "A plate for tofu or round things. Glue for the clutch moment.") },
    plates: { name: L('重なったお皿', "Stacked Plates"), short: L('お皿', "Plates"), pts: 15, stars: 1, flat: true, min: 0, w: 0.9,
      feat: L('平たくて軽い。強くぶつけると「ガシャン」と揺れる。', "Flat and light. Hit them hard and they clang and shake."), tip: L('低い位置からそっと乗せる土台役。上はややツルツル。', "Place gently from low as a base. The top is a bit slippery.") },
    ufo: { name: L('カップ焼きそば（湯切り前）', "Cup Noodles (Not Drained)"), short: L('焼きそば', "Noodles"), pts: 35, stars: 3, flat: false, min: 4, w: 1.0,
      feat: L('麺がはみ出た側に重心がかたよっている。', "The weight is on the side where the noodles spill out."), tip: L('重い側（麺がはみ出た側）をタワーの内側に向けて置け。', "Point the heavy side (the noodle side) toward the inside of the tower.") },
    duck: { name: L('ラバーダック', "Rubber Duck"), short: L('アヒル', "Duck"), pts: 25, stars: 2, flat: false, min: 4, w: 0.9, bounce: 0.45,
      feat: L('軽くてよく跳ねる。着地のたびに「ピッ」。', "Light and bouncy. Squeaks every time it lands."), tip: L('跳ねるので低い所かプリンの上へ。背中は意外と平ら。', "It bounces, so go low or onto pudding. Its back is surprisingly flat.") },
    jelly: { name: L('ぷよぷよゼリー', "Jiggly Jelly"), short: L('ゼリー', "Jelly"), pts: 25, stars: 2, flat: true, min: 4, w: 0.9, absorb: true, jiggle: true,
      feat: L('衝撃を吸収してぷよんと揺れる。少しツルツル。', "Absorbs impacts and jiggles. A bit slippery."), tip: L('跳ねる物・重い物の受け止め役。端はすべりやすい。', "Catches bouncy and heavy things. The edges are slippery.") },
    croissant: { name: L('クロワッサン', "Croissant"), short: L('クロワッサン', "Croissant"), pts: 25, stars: 2, flat: false, min: 4, w: 0.9,
      feat: L('弓なりで両端が下がっている。乗せるとゆらゆら揺れる。', "Curved with drooping ends. It rocks when placed."), tip: L('回転して山を下にすると、くぼみに物を置ける。', "Rotate it hump-down to make a dip you can fill.") },
    senpai: { name: L('怒ったトゲトゲ', "Angry Spiky Guy"), short: L('トゲトゲ', "Spiky"), pts: 50, stars: 4, flat: false, min: 6, w: 1.0, bounce: 0.65,
      feat: L('よく跳ねる。ときどき「ムカッ」として飛び跳ねる。', "Very bouncy. Sometimes gets mad and jumps."), tip: L('プリンやゼリーの上なら跳ねない。怒りマークが出たら上に重しを。', "No bouncing on pudding or jelly. When it gets angry, put weight on it.") },
    bowling: { name: L('ボーリング玉', "Bowling Ball"), short: L('ボーリング玉', "Bowling Ball"), pts: 40, stars: 3, flat: false, round: true, min: 6, w: 0.7,
      feat: L('重くて丸い。平らな所でもコロコロ転がる。', "Heavy and round. Rolls even on flat ground."), tip: L('くぼみか、物と物の間に落とせ。乗ればかなり重しになる。', "Drop it into a dip or a gap. Once settled, it is a great weight.") },
    trophy: { name: L('トロフィー', "Trophy"), short: L('トロフィー', "Trophy"), pts: 45, stars: 3, flat: true, min: 6, w: 0.8,
      feat: L('上が広く重い頭でっかち。脚が細いのでグラつく。', "Wide, heavy top on a thin stem. Wobbly."), tip: L('真ん中に、まっすぐ。上は広いので積みやすい。', "Center and straight. The wide top is easy to stack on.") },
    spring: { name: L('スプリングばね', "Spring"), short: L('ばね', "Spring"), pts: 35, stars: 3, flat: true, min: 6, w: 0.8, bounce: 0.85, jiggle: true,
      feat: L('上に落ちてきた物をビヨーンと跳ね返す。', "Bounces anything that lands on it. Boing!"), tip: L('上にはプリンかゼリーを。または一番上に置いて終わらせる。', "Put pudding or jelly on it, or make it the very top.") },
    cactus: { name: L('サボテン', "Cactus"), short: L('サボテン', "Cactus"), pts: 40, stars: 3, flat: false, min: 8, w: 0.8, prick: true,
      feat: L('上がせまい。トゲに触れた物を「チクッ」と押し返す。', "Narrow top. Pokes away anything touching its spines."), tip: L('回転して寝かせると扱いやすい。鉢の側は重い。', "Easier when rotated to lie down. The pot side is heavy.") },
    tire: { name: L('ころがるタイヤ', "Rolling Tire"), short: L('タイヤ', "Tire"), pts: 35, stars: 3, flat: false, round: true, min: 8, w: 0.6, bounce: 0.35,
      feat: L('丸くて少し跳ねる。止まらずに転がっていく。', "Round and a bit bouncy. Keeps rolling."), tip: L('左右を何かで挟める場所に落とせ。', "Drop it where something blocks both sides.") },
  };
  const ORDER = ['box', 'jisho', 'pancake', 'plates', 'tofu', 'phone', 'pudding', 'jelly', 'cat', 'duck',
    'croissant', 'ufo', 'trophy', 'spring', 'bowling', 'tire', 'cactus', 'senpai'];
  const defOf = (b) => (b && b.plugin && DEFS[b.plugin.type]) || null;

  /* ---------- 接触ペアの特性を物体ごとに上書き ----------
   * Matter.js は毎ステップ「静止摩擦=大きい方」「反発=大きい方」で合成し直すため、
   * 豆腐のツルツルやプリンの衝撃吸収が相手の値に負けてしまう。ここで上書きする。 */
  if (!M.Pair.__genkaiPatched) {
    const origUpdate = M.Pair.update;
    M.Pair.update = function (pair, collision, timestamp) {
      origUpdate.call(this, pair, collision, timestamp);
      const da = defOf(collision.parentA), db = defOf(collision.parentB);
      if (!da && !db) return;
      if ((da && da.sticky) || (db && db.sticky)) {
        pair.friction = 1; pair.frictionStatic = 2;
      } else if ((da && da.slick) || (db && db.slick)) {
        // 接触面の傾きで切り替え：ほぼ水平なら止まる／5°以上傾いた面ならツルツル
        const slope = Math.abs(collision.normal.x);
        if (slope > 0.087) {
          pair.frictionStatic = 0; pair.friction = window.GAME_CONFIG.TOFU_FRICTION; // Matter内部で約5倍される
          // 前ステップの摩擦の持ち越し（実質的な静止摩擦）を消す
          for (let i = 0; i < pair.contacts.length; i++) if (pair.contacts[i]) pair.contacts[i].tangentImpulse = 0;
        } else {
          pair.friction = 0.12; pair.frictionStatic = 0.4;
        }
      }
      if ((da && da.absorb) || (db && db.absorb)) pair.restitution = 0;
    };
    M.Pair.__genkaiPatched = true;
  }

  /* ---------- 物理ボディ生成 ---------- */
  const COMMON = { frictionAir: 0.012, slop: 0.02 };
  const opt = (o) => Object.assign({}, COMMON, o);

  function poly(x, y, pts, o) {
    const verts = M.Vertices.clockwiseSort(pts.map((p) => ({ x: x + p[0], y: y + p[1] })));
    const c = M.Vertices.centre(verts);
    return M.Body.create(Object.assign({ position: c, vertices: verts }, o));
  }
  function compound(parts, o) { return M.Body.create(opt(Object.assign({ parts }, o))); }

  function build(type, x, y, facing) {
    facing = facing || 1;
    const f = facing;
    let b;
    switch (type) {
      case 'box':
        b = M.Bodies.rectangle(x, y, 100, 60, opt({ density: 0.001, friction: 0.8, frictionStatic: 0.9, restitution: 0.05 })); break;
      case 'jisho':
        b = M.Bodies.rectangle(x, y, 124, 46, opt({ density: 0.0024, friction: 0.95, frictionStatic: 1.0, restitution: 0 })); break;
      case 'tofu':
        b = M.Bodies.rectangle(x, y, 74, 50, opt({ density: 0.0012, friction: 0.015, frictionStatic: 0.05, restitution: 0.02 })); break;
      case 'phone':
        b = M.Bodies.rectangle(x, y, 36, 88, opt({ density: 0.0018, friction: 0.45, frictionStatic: 0.6, restitution: 0.08, chamfer: { radius: 6 } })); break;
      case 'pudding':
        b = poly(x, y, [[-30, -31], [30, -31], [45, 31], [-45, 31]], opt({ density: 0.0011, friction: 0.2, frictionStatic: 0.28, restitution: 0 })); break;
      case 'cat':
        b = M.Bodies.rectangle(x, y, 132, 58, opt({ density: 0.0021, friction: 0.7, frictionStatic: 0.8, restitution: 0.02, chamfer: { radius: [24, 24, 10, 10] } })); break;
      case 'pancake':
        b = M.Bodies.rectangle(x, y, 104, 42, opt({ density: 0.0011, friction: 1, frictionStatic: 1.5, restitution: 0, chamfer: { radius: 14 } })); break;
      case 'plates':
        b = M.Bodies.rectangle(x, y, 118, 30, opt({ density: 0.0016, friction: 0.35, frictionStatic: 0.45, restitution: 0.05, chamfer: { radius: [6, 6, 12, 12] } })); break;
      case 'ufo': {
        const cup = poly(x, y, [[-52, -18], [52, -18], [42, 18], [-42, 18]], { density: 0.0009 });
        const lump = M.Bodies.polygon(x + f * 34, y - 30, 6, 15, { density: 0.0065 });
        b = compound([cup, lump], { friction: 0.6, frictionStatic: 0.7, restitution: 0.05 }); break;
      }
      case 'duck': {
        const body = M.Bodies.rectangle(x, y + 8, 84, 40, { chamfer: { radius: [12, 12, 18, 18] }, density: 0.0007 });
        const head = M.Bodies.polygon(x + f * 22, y - 22, 10, 17, { density: 0.0007 });
        b = compound([body, head], { friction: 0.6, frictionStatic: 0.7, restitution: 0.45 }); break;
      }
      case 'jelly':
        b = M.Bodies.rectangle(x, y, 84, 48, opt({ density: 0.0012, friction: 0.3, frictionStatic: 0.35, restitution: 0, chamfer: { radius: 12 } })); break;
      case 'croissant': {
        const mid = M.Bodies.rectangle(x, y - 4, 46, 30, { chamfer: { radius: 12 }, density: 0.0008 });
        const l = M.Bodies.rectangle(x - 32, y + 6, 36, 22, { chamfer: { radius: 10 }, angle: -0.55, density: 0.0008 });
        const r = M.Bodies.rectangle(x + 32, y + 6, 36, 22, { chamfer: { radius: 10 }, angle: 0.55, density: 0.0008 });
        b = compound([mid, l, r], { friction: 0.75, frictionStatic: 0.85, restitution: 0.02 }); break;
      }
      case 'senpai':
        b = M.Bodies.polygon(x, y, 8, 37, opt({ density: 0.0014, friction: 0.55, frictionStatic: 0.7, restitution: 0.55 })); break;
      case 'bowling':
        b = M.Bodies.circle(x, y, 30, opt({ density: 0.0045, friction: 0.5, frictionStatic: 0.6, restitution: 0.05 }), 24); break;
      case 'trophy': {
        const base = M.Bodies.rectangle(x, y + 36, 58, 14, { density: 0.0022 });
        const stem = M.Bodies.rectangle(x, y + 20, 16, 20, { density: 0.0022 });
        const cup = poly(x, y - 8, [[-38, -24], [38, -24], [20, 12], [-20, 12]], { density: 0.0024 });
        b = compound([base, stem, cup], { friction: 0.6, frictionStatic: 0.7, restitution: 0.05 }); break;
      }
      case 'spring':
        b = M.Bodies.rectangle(x, y, 52, 62, opt({ density: 0.0018, friction: 0.7, frictionStatic: 0.8, restitution: 0.6, chamfer: { radius: 4 } })); break;
      case 'cactus': {
        const pot = poly(x, y + 30, [[-28, -16], [28, -16], [21, 18], [-21, 18]], { density: 0.0024 });
        const stem = M.Bodies.rectangle(x, y - 16, 28, 62, { chamfer: { radius: [13, 13, 2, 2] }, density: 0.0007, label: 'spike' });
        const al = M.Bodies.rectangle(x - 21, y - 18, 14, 24, { chamfer: { radius: [6, 6, 2, 2] }, density: 0.0007, label: 'spike' });
        const ar = M.Bodies.rectangle(x + 21, y - 26, 14, 22, { chamfer: { radius: [6, 6, 2, 2] }, density: 0.0007, label: 'spike' });
        b = compound([pot, stem, al, ar], { friction: 0.7, frictionStatic: 0.8, restitution: 0.05 }); break;
      }
      case 'tire':
        b = M.Bodies.polygon(x, y, 16, 38, opt({ density: 0.0016, friction: 0.9, frictionStatic: 1, restitution: 0.3 })); break;
      default:
        throw new Error('unknown type ' + type);
    }
    // 角度0のときのローカル形状を保存（描画・リザルトカード用）
    const parts = b.parts.length > 1 ? b.parts.slice(1) : [b];
    const localParts = parts.map((p) => p.vertices.map((v) => ({ x: v.x - b.position.x, y: v.y - b.position.y })));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    localParts.forEach((vs) => vs.forEach((v) => {
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }));
    b.plugin = {
      type, facing, localParts,
      bbox: { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY },
      expr: 'calm', exprT: 0,
      jig: 0, jigV: 0,          // ぷるぷる（見た目だけ）
      fx: {},                   // 種類ごとの状態
    };
    return b;
  }

  /* ---------- 描画ユーティリティ ---------- */
  function pathPoly(ctx, vs) {
    ctx.beginPath();
    ctx.moveTo(vs[0].x, vs[0].y);
    for (let i = 1; i < vs.length; i++) ctx.lineTo(vs[i].x, vs[i].y);
    ctx.closePath();
  }
  function fillStroke(ctx, fill, lw) {
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = lw || 3.5; ctx.strokeStyle = INK; ctx.stroke();
  }
  function shape(ctx, vs, fill, lw) { pathPoly(ctx, vs); fillStroke(ctx, fill, lw); }
  function clip(ctx, vs, fn) { ctx.save(); pathPoly(ctx, vs); ctx.clip(); fn(); ctx.restore(); }
  function outline(ctx, vs, lw) { pathPoly(ctx, vs); ctx.lineWidth = lw || 3.5; ctx.strokeStyle = INK; ctx.stroke(); }
  function ctr(vs) { let x = 0, y = 0; vs.forEach((v) => { x += v.x; y += v.y; }); return { x: x / vs.length, y: y / vs.length }; }
  function bnd(vs) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    vs.forEach((v) => { a = Math.min(a, v.x); b = Math.min(b, v.y); c = Math.max(c, v.x); d = Math.max(d, v.y); });
    return { x0: a, y0: b, x1: c, y1: d, w: c - a, h: d - b, cx: (a + c) / 2, cy: (b + d) / 2 };
  }
  function shine(ctx, x, y, rx, ry, rot, a) {
    ctx.fillStyle = `rgba(255,255,255,${a || 0.55})`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fill();
  }
  function txt(ctx, s, x, y, size, color, align) {
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || INK;
    ctx.fillText(s, x, y);
  }

  /* 表情：calm / scared / happy / panic(落下) / sleep / angry */
  function face(ctx, x, y, s, expr, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = o.ink || INK; ctx.fillStyle = o.ink || INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    const eyeDX = o.eyeDX || 9;
    if (expr === 'sleep') {
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(d * eyeDX, -1, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); });
      ctx.beginPath(); ctx.arc(0, 6, 2.2, 0, Math.PI * 2); ctx.stroke();
    } else if (expr === 'happy') {
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(d * eyeDX, 1, 4, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); });
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(0, 4, 5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill();
      ctx.fillStyle = 'rgba(255,110,90,.5)';
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.ellipse(d * (eyeDX + 7), 6, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill(); });
    } else if (expr === 'scared') {
      ctx.fillStyle = '#fff';
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(d * eyeDX, -1, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = o.ink || INK;
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(d * eyeDX, -1, 1.7, 0, Math.PI * 2); ctx.fill(); });
      ctx.beginPath(); ctx.moveTo(-5, 9); ctx.lineTo(-2, 7); ctx.lineTo(1, 9); ctx.lineTo(4, 7); ctx.stroke();
      ctx.fillStyle = '#5cc3ff'; ctx.strokeStyle = INK; ctx.beginPath();
      ctx.moveTo(eyeDX + 10, -9); ctx.quadraticCurveTo(eyeDX + 15, -2, eyeDX + 10, 0); ctx.quadraticCurveTo(eyeDX + 5, -2, eyeDX + 10, -9); ctx.fill();
      ctx.lineWidth = 1.5; ctx.stroke();
    } else if (expr === 'panic') {
      [-1, 1].forEach((d) => {
        ctx.beginPath(); ctx.moveTo(d * eyeDX - 3.5, -4.5); ctx.lineTo(d * eyeDX + 3.5, 2.5);
        ctx.moveTo(d * eyeDX + 3.5, -4.5); ctx.lineTo(d * eyeDX - 3.5, 2.5); ctx.stroke();
      });
      ctx.beginPath(); ctx.ellipse(0, 9, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (expr === 'angry') {
      [-1, 1].forEach((d) => {
        ctx.beginPath(); ctx.moveTo(d * (eyeDX + 5), -8); ctx.lineTo(d * (eyeDX - 4), -3); ctx.stroke();
        ctx.beginPath(); ctx.arc(d * eyeDX, 0, 2.4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.beginPath(); ctx.moveTo(-6, 10); ctx.quadraticCurveTo(0, 5, 6, 10); ctx.stroke();
    } else { // calm
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(d * eyeDX, 0, 2.6, 0, Math.PI * 2); ctx.fill(); });
      ctx.beginPath(); ctx.arc(0, 4, 3.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    ctx.restore();
  }

  /* 「怒」マーク */
  function angerMark(ctx, x, y, s, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? (color || '#e63b2e') : INK; ctx.lineWidth = pass ? 3 : 6;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(3, 2); ctx.quadraticCurveTo(7, 3, 8, 8); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* 吹き出し */
  function bubble(ctx, x, y, s, bg, fg) {
    ctx.save();
    ctx.font = `900 15px ${FONT}`;
    const w = ctx.measureText(s).width + 18;
    ctx.translate(x, y);
    ctx.beginPath();
    const r = 10;
    ctx.moveTo(-w / 2 + r, -14); ctx.lineTo(w / 2 - r, -14); ctx.quadraticCurveTo(w / 2, -14, w / 2, -4);
    ctx.lineTo(w / 2, 4); ctx.quadraticCurveTo(w / 2, 14, w / 2 - r, 14); ctx.lineTo(6, 14); ctx.lineTo(0, 22); ctx.lineTo(-4, 14);
    ctx.lineTo(-w / 2 + r, 14); ctx.quadraticCurveTo(-w / 2, 14, -w / 2, 4); ctx.lineTo(-w / 2, -4); ctx.quadraticCurveTo(-w / 2, -14, -w / 2 + r, -14);
    ctx.closePath();
    ctx.fillStyle = bg || '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    txt(ctx, s, 0, 0.5, 15, fg || INK);
    ctx.restore();
  }

  /* ---------- 種類ごとの描画（ローカル座標系） ---------- */
  const DRAW = {
    box(ctx, r) {
      const vs = r.localParts[0];
      shape(ctx, vs, '#d9a35b');
      clip(ctx, vs, () => {
        ctx.fillStyle = '#c0843e'; ctx.fillRect(-50, 16, 100, 14);
        ctx.fillStyle = '#e8bf7c'; ctx.fillRect(-50, -30, 100, 8);
        ctx.fillStyle = '#f2dcaa'; ctx.fillRect(-10, -30, 20, 60);
      });
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-10, -30, 20, 60);
      ctx.save(); ctx.translate(-30, -12); ctx.rotate(-0.1);
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2; ctx.strokeRect(-14, -7, 28, 14);
      txt(ctx, L('ﾜﾚﾓﾉ', "FRAGILE"), 0, 0.5, 9, '#c0392b'); ctx.restore();
      outline(ctx, vs);
      face(ctx, 28, 4, 0.8, r.expr);
    },
    jisho(ctx, r) {
      const vs = r.localParts[0];
      const cols = [['#2f9e5a', '#1f7a43'], ['#f2a33a', '#c97a14'], ['#3d7fd6', '#2a5ea8']];
      shape(ctx, vs, '#fffdf3');
      clip(ctx, vs, () => {
        cols.forEach(([c, d], i) => {
          const y = -23 + i * 15.3, off = [-4, 5, -2][i];
          ctx.fillStyle = '#fbf3dc'; ctx.fillRect(-62, y, 124, 15.3);
          ctx.fillStyle = c; ctx.fillRect(-62 + off, y, 104, 15.3);
          ctx.fillStyle = d; ctx.fillRect(-62 + off, y + 11, 104, 4.3);
          ctx.fillStyle = '#ffe38a'; ctx.fillRect(-48 + off, y + 4, 6, 7); ctx.fillRect(10 + off, y + 4, 6, 7);
          ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(44 + off, y + 4 + k * 4); ctx.lineTo(60, y + 4 + k * 4); ctx.stroke(); }
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-62, y + 15.3); ctx.lineTo(62, y + 15.3); ctx.stroke();
        });
      });
      outline(ctx, vs);
      face(ctx, -14, -15, 0.6, r.expr, { eyeDX: 7, ink: '#fff' });
    },
    tofu(ctx, r) {
      const vs = r.localParts[0];
      shape(ctx, vs, '#fbfbf3');
      clip(ctx, vs, () => {
        ctx.fillStyle = '#e5e8de'; ctx.fillRect(-37, 10, 74, 15);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-37, -25, 74, 7);
      });
      outline(ctx, vs);
      // 薬味
      ctx.fillStyle = '#4caf50'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      [[-6, -19, 0.6], [3, -20, -0.5], [-1, -15, 0.1]].forEach(([x, y, a]) => { ctx.beginPath(); ctx.ellipse(x, y, 5, 3, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = '#8fd3ff';
      [[-26, -10], [24, -4], [-14, 16]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill(); });
      face(ctx, 4, 2, 0.85, r.expr);
    },
    phone(ctx, r, t) {
      const vs = r.localParts[0];
      const ring = r.fx.ring > 0;
      shape(ctx, vs, '#cfd6e2');
      ctx.fillStyle = '#2b3040'; ctx.beginPath(); ctx.roundRect(-14, -38, 28, 72, 4); ctx.fill();
      ctx.fillStyle = ring ? (Math.floor(t * 12) % 2 ? '#7ff0c8' : '#ffffff') : '#5aa8ff';
      ctx.fillRect(-12, -34, 24, 64);
      if (!ring) { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(-12, -34); ctx.lineTo(4, -34); ctx.lineTo(-12, -6); ctx.fill(); }
      ctx.fillStyle = INK; ctx.fillRect(-5, -40, 10, 3);
      outline(ctx, vs);
      if (ring) txt(ctx, L('着信', "CALL"), 0, -22, 10, INK);
      face(ctx, 0, 4, 0.7, r.expr, { eyeDX: 7 });
    },
    pudding(ctx, r) {
      const vs = r.localParts[0];
      ctx.save();
      const j = r.jig || 0;
      ctx.transform(1 + j * 0.05, 0, j * 0.18, 1 - j * 0.05, 0, 0);
      shape(ctx, vs, '#ffd25a');
      clip(ctx, vs, () => {
        ctx.fillStyle = '#e9a92c'; ctx.fillRect(-50, 18, 100, 16);
        ctx.fillStyle = '#7a3e13';
        ctx.beginPath(); ctx.moveTo(-40, -40); ctx.lineTo(40, -40); ctx.lineTo(40, -19);
        ctx.quadraticCurveTo(26, -14, 22, -6); ctx.quadraticCurveTo(16, -18, 4, -17); ctx.quadraticCurveTo(-8, -9, -12, -17);
        ctx.quadraticCurveTo(-24, -20, -40, -14); ctx.closePath(); ctx.fill();
        shine(ctx, -22, 6, 4, 12, 0.25, 0.6);
      });
      outline(ctx, vs);
      face(ctx, 4, 10, 0.85, r.expr);
      ctx.restore();
    },
    cat(ctx, r) {
      const vs = r.localParts[0];
      ctx.fillStyle = '#fff8ee'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      [[24, -27, '#f0a050'], [46, -25, '#4a3a33']].forEach(([x, y, c]) => {
        ctx.beginPath(); ctx.moveTo(x - 8, y + 9); ctx.lineTo(x, y - 1); ctx.lineTo(x + 8, y + 9); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffb3a8'; ctx.beginPath(); ctx.moveTo(x - 4, y + 8); ctx.lineTo(x, y + 3); ctx.lineTo(x + 4, y + 8); ctx.fill();
      });
      shape(ctx, vs, '#fff8ee');
      clip(ctx, vs, () => {
        ctx.fillStyle = '#f0a050';
        ctx.beginPath(); ctx.ellipse(-28, -22, 28, 15, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(28, -24, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a3a33';
        ctx.beginPath(); ctx.ellipse(-62, 4, 12, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(54, -22, 12, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-6, -24, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
      });
      outline(ctx, vs);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-50, 22); ctx.quadraticCurveTo(-20, 30, 0, 20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, 28); ctx.quadraticCurveTo(14, 20, 20, 28); ctx.moveTo(22, 28); ctx.quadraticCurveTo(26, 20, 32, 28); ctx.stroke();
      face(ctx, 41, -2, 0.75, r.expr === 'calm' ? 'sleep' : r.expr, { eyeDX: 9 });
      ctx.fillStyle = '#ff9a8a'; ctx.beginPath(); ctx.moveTo(38, 2); ctx.lineTo(44, 2); ctx.lineTo(41, 5); ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(56, 4); ctx.lineTo(66, 2); ctx.moveTo(56, 7); ctx.lineTo(66, 8);
      ctx.moveTo(26, 4); ctx.lineTo(16, 2); ctx.moveTo(26, 7); ctx.lineTo(16, 8); ctx.stroke();
    },
    pancake(ctx, r) {
      const vs = r.localParts[0];
      shape(ctx, vs, '#f2b25c');
      clip(ctx, vs, () => {
        for (let i = 0; i < 3; i++) {
          const y = -21 + i * 14;
          ctx.fillStyle = '#f9cf86'; ctx.fillRect(-52, y, 104, 6);
          ctx.fillStyle = '#d98a35'; ctx.fillRect(-52, y + 11, 104, 3);
        }
        ctx.fillStyle = '#a8541a';
        ctx.beginPath(); ctx.moveTo(-52, -21); ctx.lineTo(52, -21); ctx.lineTo(52, -12);
        ctx.quadraticCurveTo(44, -10, 42, 6); ctx.quadraticCurveTo(38, 10, 36, 2); ctx.quadraticCurveTo(34, -12, 20, -12);
        ctx.quadraticCurveTo(-10, -10, -30, -12); ctx.quadraticCurveTo(-36, -6, -38, 12); ctx.quadraticCurveTo(-42, 16, -44, 8); ctx.quadraticCurveTo(-46, -10, -52, -12);
        ctx.closePath(); ctx.fill();
        shine(ctx, -10, -17, 16, 2.5, 0, 0.5);
      });
      outline(ctx, vs);
      ctx.fillStyle = '#ffe680'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-10, -20, 20, 9, 2); ctx.fill(); ctx.stroke();
      face(ctx, 10, 4, 0.7, r.expr, { eyeDX: 8 });
    },
    plates(ctx, r) {
      const vs = r.localParts[0];
      shape(ctx, vs, '#e9f2f7');
      clip(ctx, vs, () => {
        const cs = ['#bfe3f2', '#cde9c4', '#f3d9b4', '#e9f2f7'];
        cs.forEach((c, i) => {
          const y = -15 + i * 7.5;
          ctx.fillStyle = c; ctx.fillRect(-60, y, 120, 7.5);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-60, y + 7.5); ctx.lineTo(60, y + 7.5); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-40 + i * 6, y + 1.5, 30, 2);
        });
      });
      outline(ctx, vs);
      face(ctx, 30, 0, 0.6, r.expr, { eyeDX: 8 });
    },
    ufo(ctx, r, t) {
      const [cup, lump] = r.localParts;
      const f = r.facing;
      const lc = ctr(lump);
      shape(ctx, lump, '#d39a4a', 3);
      ctx.strokeStyle = '#8a5418'; ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(lc.x - 10, lc.y + i * 6); ctx.bezierCurveTo(lc.x - 4, lc.y + i * 6 - 6, lc.x + 2, lc.y + i * 6 + 6, lc.x + 10, lc.y + i * 6); ctx.stroke();
      }
      ctx.fillStyle = '#7bc043'; ctx.beginPath(); ctx.arc(lc.x - 4, lc.y - 4, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8453c'; ctx.beginPath(); ctx.arc(lc.x + 5, lc.y + 2, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d39a4a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lc.x + f * 8, lc.y + 10); ctx.quadraticCurveTo(lc.x + f * 18, lc.y + 22, lc.x + f * 14, lc.y + 34); ctx.stroke();
      const b = bnd(cup);
      shape(ctx, cup, '#ffffff');
      clip(ctx, cup, () => {
        ctx.fillStyle = '#e8453c'; ctx.fillRect(b.x0, b.y0 + 9, b.w, 12);
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(b.x0, b.y0 + 21, b.w, 3);
        ctx.fillStyle = '#c9ced8'; ctx.fillRect(b.x0, b.y0, b.w, 6);
      });
      outline(ctx, cup);
      txt(ctx, L('焼そば', "NOODLE"), b.cx - f * 22, b.y0 + 15.5, 11, '#ffffff');
      face(ctx, b.cx + f * 16, b.y0 + 28, 0.62, r.expr, { eyeDX: 7 });
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5;
      const s = Math.sin(t * 3) * 3;
      for (let k = 0; k < 2; k++) {
        ctx.beginPath(); ctx.moveTo(b.cx - f * (14 + k * 12), b.y0 - 4); ctx.quadraticCurveTo(b.cx - f * (20 + k * 12) + s, b.y0 - 14, b.cx - f * (14 + k * 12), b.y0 - 24); ctx.stroke();
      }
    },
    duck(ctx, r) {
      const [body, head] = r.localParts;
      const f = r.facing;
      const hb = bnd(body), hc = ctr(head);
      shape(ctx, body, '#ffd23f');
      clip(ctx, body, () => {
        ctx.fillStyle = '#f2b51a'; ctx.fillRect(hb.x0, hb.y1 - 10, hb.w, 10);
        shine(ctx, hb.cx - f * 18, hb.y0 + 10, 12, 4, -0.2, 0.55);
      });
      outline(ctx, body);
      // 羽
      ctx.fillStyle = '#ffe36e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(hb.cx - f * 8, hb.cy + 2, 16, 9, f * -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // しっぽ
      ctx.fillStyle = '#ffd23f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(hb.x0 + (f > 0 ? 2 : hb.w - 2), hb.y0 + 12); ctx.lineTo(hb.cx - f * 46, hb.y0 + 2); ctx.lineTo(hb.cx - f * 38, hb.y0 + 18); ctx.closePath();
      if (f < 0) { ctx.beginPath(); ctx.moveTo(hb.x1 - 2, hb.y0 + 12); ctx.lineTo(hb.cx + 46, hb.y0 + 2); ctx.lineTo(hb.cx + 38, hb.y0 + 18); ctx.closePath(); }
      ctx.fill(); ctx.stroke();
      shape(ctx, head, '#ffd23f');
      shine(ctx, hc.x - 5, hc.y - 7, 5, 3, -0.4, 0.6);
      // くちばし
      ctx.fillStyle = '#ff8a1f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(hc.x + f * 10, hc.y - 1); ctx.quadraticCurveTo(hc.x + f * 26, hc.y + 1, hc.x + f * 22, hc.y + 7); ctx.quadraticCurveTo(hc.x + f * 14, hc.y + 9, hc.x + f * 10, hc.y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (r.expr === 'scared' || r.expr === 'panic') face(ctx, hc.x + f * 2, hc.y - 3, 0.55, r.expr, { eyeDX: 6 });
      else { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hc.x + f * 4, hc.y - 4, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hc.x + f * 5, hc.y - 5, 1, 0, Math.PI * 2); ctx.fill(); }
    },
    jelly(ctx, r) {
      const vs = r.localParts[0];
      ctx.save();
      const j = r.jig || 0;
      ctx.transform(1 + j * 0.06, 0, j * 0.2, 1 - j * 0.06, 0, 0);
      shape(ctx, vs, '#e9f6ff');
      clip(ctx, vs, () => {
        const cubes = [[-42, 0, 28, '#5fd16b'], [-14, 0, 28, '#ff5d5d'], [14, 0, 28, '#4fb3ff'], [-28, -24, 28, '#ffd23f'], [0, -24, 28, '#ff9f43'], [28, -24, 14, '#5fd16b']];
        cubes.forEach(([x, y, w, c]) => {
          ctx.fillStyle = c; ctx.fillRect(x, y, w, 24);
          ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 4, y + 4, 6, 9);
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, 24);
        });
      });
      outline(ctx, vs);
      face(ctx, 0, 12, 0.7, r.expr, { eyeDX: 8 });
      ctx.restore();
    },
    croissant(ctx, r) {
      const [mid, l, rr] = r.localParts;
      [l, rr].forEach((p) => {
        shape(ctx, p, '#e39a3b');
        const c = ctr(p);
        ctx.strokeStyle = '#a35f17'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(c.x - 3, c.y - 9); ctx.quadraticCurveTo(c.x + 2, c.y, c.x - 3, c.y + 9); ctx.stroke();
      });
      shape(ctx, mid, '#f0b04f');
      const m = bnd(mid);
      clip(ctx, mid, () => { shine(ctx, m.cx - 6, m.y0 + 7, 12, 3, 0, 0.5); });
      ctx.strokeStyle = '#a35f17'; ctx.lineWidth = 2;
      [-12, 12].forEach((dx) => { ctx.beginPath(); ctx.moveTo(m.cx + dx, m.y0 + 3); ctx.quadraticCurveTo(m.cx + dx * 1.3, m.cy, m.cx + dx, m.y1 - 3); ctx.stroke(); });
      face(ctx, m.cx, m.cy + 2, 0.62, r.expr, { eyeDX: 7 });
    },
    senpai(ctx, r, t) {
      const vs = r.localParts[0];
      const mad = r.fx.madWarn > 0;
      const body = mad ? '#ff4a1c' : '#f26a2b';
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      // トゲ（各頂点から少しだけ外へ）
      for (let i = 0; i < vs.length; i++) {
        const v = vs[i], len = Math.hypot(v.x, v.y), nx = v.x / len, ny = v.y / len;
        const px = -ny, py = nx;
        ctx.beginPath();
        ctx.moveTo(v.x * 0.86 + px * 7, v.y * 0.86 + py * 7);
        ctx.lineTo(v.x + nx * 11, v.y + ny * 11);
        ctx.lineTo(v.x * 0.86 - px * 7, v.y * 0.86 - py * 7);
        ctx.closePath(); ctx.fillStyle = '#ffb347'; ctx.fill(); ctx.stroke();
      }
      shape(ctx, vs, body);
      clip(ctx, vs, () => { shine(ctx, -12, -18, 11, 6, -0.5, 0.35); ctx.fillStyle = 'rgba(120,20,0,.18)'; ctx.fillRect(-40, 14, 80, 30); });
      outline(ctx, vs);
      face(ctx, 0, 4, 0.95, r.expr === 'calm' ? 'angry' : r.expr);
      const pulse = mad ? 1 + Math.abs(Math.sin(t * 14)) * 0.35 : 1;
      angerMark(ctx, 19, -19, pulse, '#ffffff');
    },
    bowling(ctx, r) {
      const vs = r.localParts[0];
      pathPoly(ctx, vs);
      const g = ctx.createRadialGradient(-10, -12, 4, 0, 0, 34);
      g.addColorStop(0, '#5a6494'); g.addColorStop(1, '#232842');
      fillStroke(ctx, g);
      shine(ctx, -12, -14, 9, 5, -0.6, 0.55);
      ctx.fillStyle = INK;
      [[8, -12, 3.6], [16, -6, 3.6], [10, 0, 3.2]].forEach(([x, y, s]) => { ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill(); });
      face(ctx, -4, 10, 0.65, r.expr, { eyeDX: 8, ink: '#ffffff' });
    },
    trophy(ctx, r) {
      const [base, stem, cup] = r.localParts;
      const cb = bnd(cup);
      // 取っ手（少しだけ外）
      ctx.strokeStyle = INK; ctx.lineWidth = 7;
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(cb.cx + d * 36, cb.y0 + 14, 10, d > 0 ? -1.4 : Math.PI - 1.7, d > 0 ? 1.7 : Math.PI + 1.4); ctx.stroke(); });
      ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 3.5;
      [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(cb.cx + d * 36, cb.y0 + 14, 10, d > 0 ? -1.4 : Math.PI - 1.7, d > 0 ? 1.7 : Math.PI + 1.4); ctx.stroke(); });
      shape(ctx, base, '#8a5a32');
      shape(ctx, stem, '#e0a820');
      shape(ctx, cup, '#f7cd3b');
      clip(ctx, cup, () => {
        ctx.fillStyle = '#e0a820'; ctx.fillRect(cb.x0, cb.y1 - 10, cb.w, 10);
        ctx.fillStyle = '#fff3b0'; ctx.fillRect(cb.x0, cb.y0, cb.w, 5);
        shine(ctx, cb.cx - 20, cb.cy - 2, 4, 10, 0.2, 0.7);
      });
      outline(ctx, cup);
      const bb = bnd(base);
      ctx.fillStyle = '#ffe38a'; ctx.fillRect(bb.cx - 12, bb.cy - 3, 24, 6);
      face(ctx, cb.cx + 4, cb.cy + 2, 0.7, r.expr, { eyeDX: 8 });
    },
    spring(ctx, r) {
      const vs = r.localParts[0];
      const j = Math.max(-0.4, Math.min(0.4, r.jig || 0));
      ctx.save();
      ctx.translate(0, 31); ctx.scale(1, 1 - j * 0.35); ctx.translate(0, -31);
      // コイル（判定の箱の中に描く）
      for (let i = 0; i < 5; i++) {
        const y = -18 + i * 10;
        ctx.strokeStyle = INK; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.ellipse(0, y, 22, 6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#b8c0cc'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(0, y, 22, 6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#eef2f7'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, y, 22, 6, 0, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
      }
      ctx.fillStyle = '#e8453c'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-26, -31, 52, 9, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-26, 22, 52, 9, 3); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 0; pathPoly(ctx, vs); ctx.globalAlpha = 1;
      face(ctx, 0, 2, 0.6, r.expr, { eyeDX: 8 });
    },
    cactus(ctx, r) {
      const [pot, stem, al, ar] = r.localParts;
      [al, ar, stem].forEach((p) => {
        shape(ctx, p, '#4cb34f');
        const b = bnd(p);
        clip(ctx, p, () => {
          ctx.strokeStyle = '#2f8a35'; ctx.lineWidth = 2;
          for (let x = b.x0 + 7; x < b.x1 - 3; x += 7) { ctx.beginPath(); ctx.moveTo(x, b.y0); ctx.lineTo(x, b.y1); ctx.stroke(); }
          shine(ctx, b.x0 + 5, b.cy - 4, 2, b.h * 0.25, 0, 0.4);
        });
        outline(ctx, p, 3);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
        for (let y = b.y0 + 8; y < b.y1 - 4; y += 10) {
          ctx.beginPath(); ctx.moveTo(b.x0, y); ctx.lineTo(b.x0 - 4, y - 2); ctx.moveTo(b.x1, y + 4); ctx.lineTo(b.x1 + 4, y + 2); ctx.stroke();
        }
      });
      const sb = bnd(stem);
      ctx.fillStyle = '#ff6fa3'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; ctx.beginPath(); ctx.ellipse(sb.cx + Math.cos(a) * 4, sb.y0 + 5 + Math.sin(a) * 3, 3, 2, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      shape(ctx, pot, '#d9733b');
      const pb = bnd(pot);
      ctx.fillStyle = '#e88a52'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(pb.x0, pb.y0, pb.w, 9, 2); ctx.fill(); ctx.stroke();
      face(ctx, sb.cx, sb.cy + 6, 0.6, r.expr, { eyeDX: 6 });
    },
    tire(ctx, r) {
      const vs = r.localParts[0];
      shape(ctx, vs, '#33363d');
      // トレッド
      ctx.strokeStyle = '#17181c'; ctx.lineWidth = 3;
      vs.forEach((v, i) => { if (i % 2) return; ctx.beginPath(); ctx.moveTo(v.x * 0.82, v.y * 0.82); ctx.lineTo(v.x * 0.97, v.y * 0.97); ctx.stroke(); });
      ctx.fillStyle = '#4a4e57'; ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b8c0cc'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a929e';
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * 10, Math.sin(a) * 10, 2, 0, Math.PI * 2); ctx.fill(); }
      shine(ctx, -18, -20, 8, 4, -0.7, 0.25);
      face(ctx, 0, 1, 0.55, r.expr, { eyeDX: 7 });
    },
  };

  /** r: {type, localParts, facing, expr, fx, jig} を x,y,angle に描く */
  function drawRenderable(ctx, r, x, y, angle, t, o) {
    o = o || {};
    // 落ち影（向きに関係なく右下へ）
    if (!o.noShadow) {
      ctx.save();
      ctx.translate(x + 4, y + 5); ctx.rotate(angle);
      ctx.fillStyle = 'rgba(70,40,15,.22)';
      r.localParts.forEach((vs) => { pathPoly(ctx, vs); ctx.fill(); });
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineJoin = 'round';
    if (o.glow) {
      ctx.strokeStyle = o.glow; ctx.lineWidth = 11;
      r.localParts.forEach((vs) => { pathPoly(ctx, vs); ctx.stroke(); });
    }
    DRAW[r.type](ctx, r, t || 0);
    ctx.restore();
  }

  /** 物体の上に出るオーバーレイ（回転しない吹き出しなど） */
  function drawOverlay(ctx, b, t) {
    const p = b.plugin;
    const x = b.position.x, y = b.bounds.min.y - 6;
    if (p.type === 'cat') {
      if (p.fx.rollWarn > 0) bubble(ctx, x, y - 16, L('ムニャ…', "Zzz..."), '#fff2b8');
      else if (p.expr === 'calm') {
        const k = (t * 0.6 + (p.fx.seed || 0)) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.font = `900 ${14 + k * 8}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText('z', x + 30 + k * 16, y - k * 26);
        ctx.fillStyle = '#7fb8ff'; ctx.fillText('z', x + 30 + k * 16, y - k * 26);
        ctx.globalAlpha = 1;
      }
    } else if (p.type === 'phone') {
      if (p.fx.ringWarn > 0) bubble(ctx, x, y - 16, L('着信', "CALL"), '#7ff0c8');
      if (p.fx.ring > 0) {
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        [-1, 1].forEach((d) => { for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(x, b.position.y, 30 + k * 8, d > 0 ? -0.5 : Math.PI - 0.5, d > 0 ? 0.5 : Math.PI + 0.5); ctx.stroke(); } });
        ctx.lineCap = 'butt';
      }
    } else if (p.type === 'senpai' && p.fx.madWarn > 0) {
      bubble(ctx, x, y - 16, L('ムカッ', "Grr"), '#ffd2cc', '#c21d10');
    }
  }

  window.Objs = {
    DEFS, ORDER, INK, FONT, build,
    draw(ctx, b, t) { drawRenderable(ctx, b.plugin, b.position.x, b.position.y, b.angle, t); },
    drawRenderable, drawOverlay, face, txt, bubble,
    /** カタログ等のアイコン描画用：物理エンジンに入れずに形だけ作る */
    makeRenderable(type, facing) {
      const b = build(type, 0, 0, facing || 1);
      return Object.assign({}, b.plugin, { expr: 'calm', fx: { seed: 0.3 } });
    },
  };
})();
