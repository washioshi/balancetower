/* =========================================================
 *  限界バランス・タワー  設定ファイル
 *  ここだけ書き換えれば、音声ファイル名や難易度を調整できます。
 * ========================================================= */

/* ---------- 音声設定 ----------
 * BGM: 魔王魂 などのフリー素材を ./assets/bgm/ に置く
 * SE : 効果音ラボ などのフリー素材を ./assets/se/  に置く
 * ファイルが無い／再生できない場合は、自動で内蔵の簡易サウンド（Web Audio）に切り替わります。
 * ファイル名を変えたい場合は右側の文字列だけ書き換えてください。
 */
window.AUDIO_CONFIG = {
  bgmDir: './assets/bgm/',
  seDir: './assets/se/',
  bgm: {
    normal: 'bgm_normal_v2.mp3',   // 通常時
    climax: 'bgm_climax_v2.mp3',   // 高所・フィーバー時
    title: 'bgm_title_v2.mp3',     // タイトル（無ければ normal を使用）
  },
  se: {
    drop: 'se_drop_v3.wav',         // 物体を落とした
    land: 'se_land_v3.wav',         // 着地
    safe: 'se_safe_v3.wav',         // ギリセーフ！
    edge: 'se_edge_v3.wav',         // 攻め置き成功
    combo: 'se_combo_v3.wav',       // コンボ加算
    fever: 'se_fever_v3.wav',       // フィーバー突入
    sigh: 'se_sigh_v3.wav',         // 謎のため息（横風）
    shake: 'se_shake_v3.wav',       // スマホのバイブ・机ガタッ
    warn: 'se_warn_v3.wav',         // イベント予兆
    fall: 'se_fall_v3.wav',         // 1個落ちた
    collapse: 'se_collapse_v3.wav', // 崩壊
    gameover: 'se_gameover_v3.wav', // ゲームオーバー
    retry: 'se_retry_v3.wav',       // リトライ
    rotate: 'se_rotate_v3.wav',     // 回転
    mission: 'se_mission_v3.wav',   // ミッション達成
    record: 'se_record_v3.wav',     // 自己ベスト更新
    button: 'se_button_v3.wav',     // UIボタン
  },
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
