/* =========================================================
 *  自動プレイ（タイトル画面のデモ＆自動テスト用）
 *  style: 'center' = 堅実 / 'greedy' = 端を攻める / 'random' = 適当
 * ========================================================= */
(function () {
  const G = window.GAME_CONFIG;
  const CX = G.W / 2;

  function Bot(game, style, rng) {
    this.g = game; this.style = style || 'center';
    this.rng = rng || Math.random;
    this.plan = null; this.wait = 0;
  }

  Bot.prototype.topBody = function () {
    let best = null;
    for (const b of this.g.bodies) {
      if (b.plugin.fallen || !b.plugin.settledOnce) continue;
      if (!best || b.bounds.min.y < best.bounds.min.y) best = b;
    }
    return best;
  };

  Bot.prototype.update = function (dt) {
    const g = this.g;
    if (g.phase !== 'play' || !g.held) { this.plan = null; return; }
    if (!this.plan) {
      const h = g.held;
      const top = this.topBody();
      let x = top ? top.position.x : CX;
      const tw = top ? (top.bounds.max.x - top.bounds.min.x) : G.TABLE_W;
      const n = (this.rng() - 0.5);
      let rot = 0;
      if (h.type === 'phone') rot = 1;
      if (this.style === 'center') x += n * 10;
      else if (this.style === 'greedy') x += (this.rng() < 0.5 ? -1 : 1) * tw * 0.5 * (0.45 + this.rng() * 0.4);
      else x += n * tw * 1.2;
      // 塔全体の重心が中央からずれていたら少し戻す
      let m = 0, mx = 0;
      for (const b of g.bodies) if (!b.plugin.fallen) { m += b.mass; mx += b.mass * b.position.x; }
      if (m > 0 && this.style !== 'random') x -= (mx / m - CX) * 0.4;
      if (h.type === 'ufo' && this.style !== 'random') x -= h.facing * 12;
      this.plan = { x, rot, t: 0, delay: 0.25 + this.rng() * 0.6 };
    }
    const p = this.plan;
    p.t += dt;
    while (g.held.rot !== p.rot) g.rotate(1);
    g.aimTo(p.x);
    // 塔が落ち着くまで待つ（ただし最大4秒）
    const calm = g.danger < 0.25 && g.bodies.every((b) => b.plugin.fallen || (b.plugin.eval && b.plugin.eval.done) || !b.plugin.eval);
    if (p.t > p.delay && (calm || p.t > 4) && Math.abs(g.held.x - g.held.tx) < 2) {
      g.drop();
      this.plan = null;
    }
  };

  window.Bot = Bot;
})();
