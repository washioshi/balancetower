/* =========================================================
 *  限界バランス・タワー  設定ファイル
 *  ここだけ書き換えれば、音声ファイル名や難易度を調整できます。
 * ========================================================= */

/* platform.js を通さずに読み込まれた場合（tests/sim.html など）の予備 */
if (!window.L) {
  window.LANG = window.LANG || (/^ja/i.test(navigator.language || '') ? 'ja' : 'en');
  window.L = (ja, en) => (window.LANG === 'ja' ? ja : en);
}
if (!window.Platform) {
  window.Platform = {
    store: {
      get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    },
    onCrazyGames: false, sdkMuted: false,
    gameplay() {}, happytime() {}, onMuteSetting() {}, midgameAd(done) { done(); },
  };
}

/* ---------- 音声設定 ----------
 * BGM: 魔王魂 などのフリー素材を ./assets/bgm/ に置く
 * SE : 効果音ラボ などのフリー素材を ./assets/se/  に置く
 * ファイルが無い／再生できない場合は、自動で内蔵の簡易サウンド（Web Audio）に切り替わります。
 * ファイル名を変えたい場合は右側の文字列だけ書き換えてください。
 */
window.AUDIO_CONFIG = {
  bgmDir: './assets/bgm/',
  seDir: './assets/se/',
  // 音声ファイルは使わず、内蔵のサウンド（Web Audio）で鳴らす（軽量・ラグなし）。
  // ファイルを使いたい場合は bgm / se に { 種類: 'ファイル名' } を追加する（例: se: { drop: 'se_drop.mp3' }）
  bgm: {},
  se: {},
  defaultVolume: { master: 0.8, bgm: 0.5, se: 0.9 },
  poolSize: 4,               // 同じSEを同時に鳴らせる数
};

/* ---------- ゲームバランス ---------- */
window.GAME_CONFIG = {
  W: 540, H: 960,            // 論理解像度（縦長）
  PX_PER_M: 250,             // 250px = 1m
  TABLE_W: 330,              // 机の幅
  LIVES: 3,                  // 落としていい数（メンタル）
  DROP_COOLDOWN: 0.55,       // 落としてから次が出るまで（秒）
  SPAWN_ABOVE_TOP: 170,      // タワー最上部から何px上に出現するか
  IDLE_LIMIT: 12,            // 何秒放置すると自動落下するか
  FEVER_GAUGE: 8,            // フィーバーに必要なゲージ
  FEVER_TIME: 9,             // フィーバー秒数
  EVENT_START_AT: 6,         // 何個目からイベントが起き始めるか
  TOFU_FRICTION: 0.02,       // 豆腐の摩擦（小さいほど滑る）
  DEBUG: false,
};
