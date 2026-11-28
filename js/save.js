/* =========================================================
 *  記録・称号・ミッション（すべてブラウザ内 localStorage で完結）
 * ========================================================= */
(function () {
  const KEY = 'genkai_tower_save_v1';

  const DEFAULT = {
    plays: 0, bestHeight: 0, bestScore: 0, totalPlaced: 0, totalGiri: 0,
    totalFever: 0, missionsDone: 0, placedByType: {}, titles: {}, causes: {},
  };

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      return Object.assign({}, DEFAULT, d || {}, {
        placedByType: Object.assign({}, (d && d.placedByType) || {}),
        titles: Object.assign({}, (d && d.titles) || {}),
        causes: Object.assign({}, (d && d.causes) || {}),
      });
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULT)); }
  }
  let data = load();
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }

  /* ---------- 称号（レア度の高い順） ---------- */
  const TITLES = [
    { id: 'god', name: 'バランスの神', cond: '高さ4.5m到達', test: (r) => r.height >= 4.5 },
    { id: 'recover', name: '神リカバリー師', cond: '1プレイで神リカバリー2回', test: (r) => r.recover >= 2 },
    { id: 'nomiss', name: 'ノーミスの鬼', cond: '1つも落とさず20個積む', test: (r) => r.maxNoMiss >= 20 },
    { id: 'tower', name: 'ゴミの摩天楼', cond: '高さ3m到達', test: (r) => r.height >= 3 },
    { id: 'giri', name: 'ギリギリの民', cond: '1プレイでギリセーフ4回', test: (r) => r.giri >= 4 },
    { id: 'greedy', name: '攻めの美学', cond: '1プレイで攻め置き5回', test: (r) => r.edge >= 5 },
    { id: 'fever', name: 'ドーパミン中毒', cond: '1プレイでフィーバー2回', test: (r) => r.fever >= 2 },
    { id: 'senpai', name: 'トゲトゲ職人', cond: '1プレイでトゲトゲを3個積む', test: (r) => (r.placed.senpai || 0) >= 3 },
    { id: 'round', name: '転がし名人', cond: '1プレイで丸い物を2個積む', test: (r) => ['bowling', 'tire'].reduce((a, k) => a + (r.placed[k] || 0), 0) >= 2 },
    { id: 'cat', name: 'ねこの下僕', cond: '1プレイでねこを3匹積む', test: (r) => (r.placed.cat || 0) >= 3 },
    { id: 'shacho', name: '限界社畜', cond: '高さ2m到達', test: (r) => r.height >= 2 },
    { id: 'yokubari', name: '欲張りの末路', cond: '攻め置きが原因で崩壊', test: (r) => r.causeId === 'greedy' },
    { id: 'tofu', name: '豆腐メンタル', cond: '豆腐が滑って崩壊', test: (r) => r.causeId === 'tofu' },
    { id: 'rookie', name: 'クソ物体ビギナー', cond: '1回遊ぶ', test: () => true },
  ];

  /* ---------- ミッション（1プレイ内で達成できる小目標） ---------- */
  const MISSIONS = [
    { id: 'giri2', text: 'ギリセーフを2回', key: 'giri', goal: 2, reward: 300 },
    { id: 'giri4', text: 'ギリセーフを4回', key: 'giri', goal: 4, reward: 700, hard: true },
    { id: 'h15', text: '高さ1.5mに到達', key: 'height', goal: 1.5, reward: 300 },
    { id: 'h25', text: '高さ2.5mに到達', key: 'height', goal: 2.5, reward: 800, hard: true },
    { id: 'edge3', text: '攻め置きを3回', key: 'edge', goal: 3, reward: 400 },
    { id: 'nomiss10', text: 'ノーミスで10個積む', key: 'noMiss', goal: 10, reward: 400 },
    { id: 'nomiss18', text: 'ノーミスで18個積む', key: 'noMiss', goal: 18, reward: 900, hard: true },
    { id: 'combo8', text: '8コンボ達成', key: 'combo', goal: 8, reward: 400 },
    { id: 'fever1', text: 'フィーバーを発動', key: 'fever', goal: 1, reward: 400 },
    { id: 'cat2', text: 'ねこを2匹積む', key: 'type:cat', goal: 2, reward: 300 },
    { id: 'senpai2', text: 'トゲトゲを2個積む', key: 'type:senpai', goal: 2, reward: 500 },
    { id: 'duck1', text: 'ラバーダックを積む', key: 'type:duck', goal: 1, reward: 300 },
    { id: 'bowling1', text: 'ボーリング玉を積む', key: 'type:bowling', goal: 1, reward: 500, hard: true },
    { id: 'pudding2', text: 'プリンを2個積む', key: 'type:pudding', goal: 2, reward: 300 },
    { id: 'chain2', text: '同じ物体を2連続で積む', key: 'sameChain', goal: 2, reward: 300 },
    { id: 'recover1', text: '神リカバリーを決める', key: 'recover', goal: 1, reward: 600, hard: true },
  ];

  function pickMissions(rng) {
    const pool = MISSIONS.slice();
    const out = [];
    const usedKeys = {};
    // 経験が浅いうちは易しいものだけ
    const allowHard = data.plays >= 3;
    let guard = 0;
    while (out.length < 3 && guard++ < 200) {
      const m = pool[Math.floor(rng() * pool.length)];
      if (usedKeys[m.key]) continue;
      if (m.hard && !allowHard) continue;
      usedKeys[m.key] = 1;
      out.push(m);
    }
    return out;
  }

  window.Save = {
    get: () => data,
    TITLES, MISSIONS, pickMissions,
    /** リザルト確定時に呼ぶ。新しく得た称号などを返す */
    commitRun(r) {
      const prevBestH = data.bestHeight, prevBestS = data.bestScore;
      data.plays++;
      data.bestHeight = Math.max(data.bestHeight, r.height);
      data.bestScore = Math.max(data.bestScore, r.score);
      data.totalPlaced += r.count;
      data.totalGiri += r.giri;
      data.totalFever += r.fever;
      data.missionsDone += r.missionsDone;
      Object.keys(r.placed).forEach((k) => { data.placedByType[k] = (data.placedByType[k] || 0) + r.placed[k]; });
      if (r.causeId) data.causes[r.causeId] = (data.causes[r.causeId] || 0) + 1;
      const earned = TITLES.filter((t) => t.test(r));
      const fresh = earned.filter((t) => !data.titles[t.id]);
      earned.forEach((t) => { data.titles[t.id] = data.titles[t.id] || Date.now(); });
      persist();
      return {
        title: earned[0] || TITLES[TITLES.length - 1],
        freshTitles: fresh,
        newBestHeight: r.height > prevBestH + 0.005,
        newBestScore: r.score > prevBestS,
      };
    },
    reset() { data = JSON.parse(JSON.stringify(DEFAULT)); persist(); },
  };
})();
