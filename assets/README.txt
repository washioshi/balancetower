音声ファイルの置き場所
======================

ここに音声ファイルを置くと、ゲーム内蔵の簡易サウンドから自動で差し替わります。
置かなくてもゲームは普通に遊べます（内蔵の簡易サウンドで鳴ります）。

■ BGM（例：魔王魂）  →  assets/bgm/
  bgm_normal.mp3   通常時
  bgm_climax.mp3   高所・フィーバー時（無ければ normal を流し続けます）
  bgm_title.mp3    タイトル（無ければ normal を使います）

■ 効果音（例：効果音ラボ） →  assets/se/
  se_drop.mp3      物体を落とした
  se_land.mp3      着地
  se_safe.mp3      ギリセーフ！
  se_edge.mp3      攻め置き成功
  se_combo.mp3     コンボ
  se_fever.mp3     フィーバー突入
  se_sigh.mp3      謎のため息（横風）
  se_shake.mp3     スマホのバイブ・猫の寝返り・机ガタッ
  se_warn.mp3      イベントの予兆
  se_fall.mp3      1個落ちた
  se_collapse.mp3  崩壊
  se_gameover.mp3  ゲームオーバー
  se_retry.mp3     リトライ／スタート
  se_rotate.mp3    回転
  se_mission.mp3   ミッション達成
  se_record.mp3    自己ベスト更新（限界突破）
  se_button.mp3    ボタン

■ ファイル名を変えたいとき
  js/config.js の AUDIO_CONFIG の右側の文字列を書き換えてください。

■ 利用規約
  魔王魂・効果音ラボなど、各素材サイトの利用規約（クレジット表記の要否など）に従ってください。
