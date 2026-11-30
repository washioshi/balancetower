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
      const d = JSON.parse(Platform.store.get(KEY) || 'null');
      return Object.assign({}, DEFAULT, d || {}, {
        placedByType: Object.assign({}, (d && d.placedByType) || {}),
        titles: Object.assign({}, (d && d.titles) || {}),
        causes: Object.assign({}, (d && d.causes) || {}),
      });
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULT)); }
  }
  let data = load();
  function persist() { Platform.store.set(KEY, JSON.stringify(data)); }

  /* ---------- 称号（レア度の高い順） ---------- */
  const TITLES = [
    { id: 'god', name: L('バランスの神', "God of Balance"), cond: L('高さ4.5m到達', "Reach 4.5m"), test: (r) => r.height >= 4.5 },
    { id: 'recover', name: L('神リカバリー師', "Recovery Wizard"), cond: L('1プレイで神リカバリー2回', "2 Godlike Recoveries in one run"), test: (r) => r.recover >= 2 },
    { id: 'nomiss', name: L('ノーミスの鬼', "Flawless Demon"), cond: L('1つも落とさず20個積む', "Stack 20 without dropping any"), test: (r) => r.maxNoMiss >= 20 },
    { id: 'tower', name: L('ゴミの摩天楼', "Junk Skyscraper"), cond: L('高さ3m到達', "Reach 3m"), test: (r) => r.height >= 3 },
    { id: 'giri', name: L('ギリギリの民', "Close Call Citizen"), cond: L('1プレイでギリセーフ4回', "4 Close Calls in one run"), test: (r) => r.giri >= 4 },
    { id: 'greedy', name: L('攻めの美学', "Edge Artist"), cond: L('1プレイで攻め置き5回', "5 edge placements in one run"), test: (r) => r.edge >= 5 },
    { id: 'fever', name: L('ドーパミン中毒', "Dopamine Addict"), cond: L('1プレイでフィーバー2回', "2 Fevers in one run"), test: (r) => r.fever >= 2 },
    { id: 'senpai', name: L('トゲトゲ職人', "Spiky Craftsman"), cond: L('1プレイでトゲトゲを3個積む', "Stack 3 Spiky Guys in one run"), test: (r) => (r.placed.senpai || 0) >= 3 },
    { id: 'round', name: L('転がし名人', "Rolling Master"), cond: L('1プレイで丸い物を2個積む', "Stack 2 round things in one run"), test: (r) => ['bowling', 'tire'].reduce((a, k) => a + (r.placed[k] || 0), 0) >= 2 },
    { id: 'cat', name: L('ねこの下僕', "Servant of Cats"), cond: L('1プレイでねこを3匹積む', "Stack 3 cats in one run"), test: (r) => (r.placed.cat || 0) >= 3 },
    { id: 'shacho', name: L('限界社畜', "Overworked Stacker"), cond: L('高さ2m到達', "Reach 2m"), test: (r) => r.height >= 2 },
    { id: 'yokubari', name: L('欲張りの末路', "Price of Greed"), cond: L('攻め置きが原因で崩壊', "Collapse from an edge placement"), test: (r) => r.causeId === 'greedy' },
    { id: 'tofu', name: L('豆腐メンタル', "Tofu Mental"), cond: L('豆腐が滑って崩壊', "Collapse from slipping tofu"), test: (r) => r.causeId === 'tofu' },
    { id: 'rookie', name: L('クソ物体ビギナー', "Junk Beginner"), cond: L('1回遊ぶ', "Play once"), test: () => true },
  ];

  /* ---------- ミッション（1プレイ内で達成できる小目標） ---------- */
  const MISSIONS = [
    { id: 'giri2', text: L('ギリセーフを2回', "2 Close Calls"), key: 'giri', goal: 2, reward: 300 },
    { id: 'giri4', text: L('ギリセーフを4回', "4 Close Calls"), key: 'giri', goal: 4, reward: 700, hard: true },
    { id: 'h15', text: L('高さ1.5mに到達', "Reach 1.5m"), key: 'height', goal: 1.5, reward: 300 },
    { id: 'h25', text: L('高さ2.5mに到達', "Reach 2.5m"), key: 'height', goal: 2.5, reward: 800, hard: true },
    { id: 'edge3', text: L('攻め置きを3回', "3 edge placements"), key: 'edge', goal: 3, reward: 400 },
    { id: 'nomiss10', text: L('ノーミスで10個積む', "Stack 10 without a drop"), key: 'noMiss', goal: 10, reward: 400 },
    { id: 'nomiss18', text: L('ノーミスで18個積む', "Stack 18 without a drop"), key: 'noMiss', goal: 18, reward: 900, hard: true },
    { id: 'combo8', text: L('8コンボ達成', "Reach an 8 combo"), key: 'combo', goal: 8, reward: 400 },
    { id: 'fever1', text: L('フィーバーを発動', "Trigger Fever"), key: 'fever', goal: 1, reward: 400 },
    { id: 'cat2', text: L('ねこを2匹積む', "Stack 2 cats"), key: 'type:cat', goal: 2, reward: 300 },
    { id: 'senpai2', text: L('トゲトゲを2個積む', "Stack 2 Spiky Guys"), key: 'type:senpai', goal: 2, reward: 500 },
    { id: 'duck1', text: L('ラバーダックを積む', "Stack a rubber duck"), key: 'type:duck', goal: 1, reward: 300 },
    { id: 'bowling1', text: L('ボーリング玉を積む', "Stack a bowling ball"), key: 'type:bowling', goal: 1, reward: 500, hard: true },
    { id: 'pudding2', text: L('プリンを2個積む', "Stack 2 puddings"), key: 'type:pudding', goal: 2, reward: 300 },
    { id: 'chain2', text: L('同じ物体を2連続で積む', "Stack the same junk twice in a row"), key: 'sameChain', goal: 2, reward: 300 },
    { id: 'recover1', text: L('神リカバリーを決める', "Pull off a Godlike Recovery"), key: 'recover', goal: 1, reward: 600, hard: true },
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
