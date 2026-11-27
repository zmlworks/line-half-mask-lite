# 行の半分マスク ライト (LineHalfMask Lite)

*A light Firefox add-on that masks one half of every visual text line, with solid black or fixed 45° stripes that flow sideways. Forked from [line-half-mask](https://github.com/zmlworks/line-half-mask) 0.8.1.*

[行の半分マスク](https://github.com/zmlworks/line-half-mask)（0.8.1）をフォークした軽い版です。以降はこちらを主にします。元の版にあった回転・軸の移動・ゆっくりランダム・変化の大きさ・Android アプリ「視覚増強器」の Java からの移植（`enhance.js`）はすべてなくし、縞は **45 度で固定、横にだけ流れる** ものにしました。行の分け方、黒塗り、選択範囲、内側スクロールへの追従、ポップアップの十字、範囲を指定した視覚トレーニングは 0.8.1 のままです。

横書きの文書で、ページ全体の行を上から通しで数え、各行の半分を覆います。どの行も、上か下のどちらか一方だけが塗られます。

- 通常: 奇数行の下半分と偶数行の上半分を塗ります。1行目の上半分は見え、下半分は隠れます。
- 入れ替え: それが逆になります。もう一度入れ替えると元に戻ります。

## 操作

ツールバー（Android ではメニューのアドオン）のポップアップは、十字のボタン一つで操作します。**←がオフ、→がオン（行全体）、↑が上半分、↓が下半分**です。ポップアップを開いたときから矢印キーでも同じ操作ができます（文字・数値・スライダーの欄にフォーカスがあるときは、その欄に渡します）。元の版とは←と→が逆です。

- 文字を選んでいれば選んだ範囲に、選んでいなければページ全体に効きます。←は、選択範囲（または指定した長方形）を終え、ページ全体もオフにします。
- ページ全体の上と下は、1 行ごとに上半分と下半分を交互に隠します（上は 1 行目の上半分から、下は 1 行目の下半分から）。
- ショートカットはパソコン向けで、既定は Alt+Shift+L（オンオフ）と Alt+Shift+K（入れ替え）です。ポップアップの入力欄で変えられ、「既定に戻す」で元に戻せます。
- タッチ端末では、オンのときに3本指で短くタップ（または2本指で続けて2回タップ）すると入れ替わります。
- マスクの割合は 50 から 90 パーセントで、ポップアップから変えられます（既定 50）。

![ポップアップ（縞の設定。←オフ・→オンの十字）](screenshots/popup-stripes.png)

## 塗りの種類

- **黒塗り**: 真っ黒の単色。位置が変わったときだけ描き直します。
- **縞**: 白と黒（または補色）の 45 度の縞が、**横に流れます**。
  - 流れる向き（左右）は、**動作を始めるたびに無作為に決まります**（ページ全体をオンにするたび、選択範囲に重ねるたび、長方形を指定するたび）。向きを選ぶ設定はありません。
  - 幅の既定は **5 ピクセル**（CSS ピクセル。縞に垂直な方向の幅で、横に見ると 5√2 ≈ 7.1 ピクセル）。表示倍率や画面の拡大率（DPR）が違っても、縞の太さは同じに見えます。縁はにじみません（デバイス画素の単位）。
  - 速さの既定は **2 ピクセル/秒**（縞が横に流れる速さ、0〜60）。元の版の既定は、法線方向に 3 デバイス画素/秒（横にすると約 4.2 デバイス画素/秒。拡大率 150 パーセントで約 2.8 CSS ピクセル/秒）だったので、約 7 割です。スライダーで変えられます。
  - 色は白黒（既定）か色モード（補色の二色の色相がゆっくり回る。変化の速さ 0〜36 °/秒、既定 2 °/秒）。色モードも同じ作りなので重くなりません。

| 設定 | 範囲・既定 |
| --- | --- |
| 流れる速さ | 0〜60 px/秒（スライダーは二乗で細かく）、既定 2 |
| 縞の幅 | 1〜40 px、既定 5 |
| 色 | 白黒（既定）／色モード（色の変化の速さ 0〜36 °/秒、既定 2 °/秒） |

![ページ全体の縞](screenshots/pagewide-stripes.png)
![色モード](screenshots/pagewide-stripes-color.png)

縞は、一枚の canvas に、小さな一枚のタイル（横の周期 n 画素、n は偶数）を `createPattern` で各行の四角に塗って作ります。タイルは縞の幅と色が変わったときだけ作り直します（1 画素ずつの計算はそのときだけ）。**流れは、タイルを横に 1 デバイス画素ずらせたときだけ描き直します**（既定の速さなら 1 秒に 2〜3 回）。毎フレームの描き直しも、1 画素ずつの計算もありません。縞はすべての行で画面に固定の一続きの模様です。

### 負荷

元の版（0.8.1 の視覚増強）は、描き直すたびに行ごとの画素を JavaScript で一つずつ計算していました。ライトはその計算をなくしました。実測（4K 相当、Playwright の Firefox。GPU のない環境でのソフトウェア描画なので、実機より重めに出ます。ブラウザ全体の CPU 使用量を、1 コアを 1.0 として 6 秒間測った増え分）:

| 画面 | 場面 | 速さ | 0.8.1（視覚増強） | ライト |
| --- | --- | --- | --- | --- |
| 3840×2160（DPR 1） | ページ全体 | 既定 | 0.148 コア | **0.025 コア** |
| 3840×2160（DPR 1） | 画面の 8 割の長方形 | 既定 | 0.211 コア | **0.030 コア** |
| 2560×1440（DPR 1.5） | ページ全体 | 既定 | 0.139 コア | **0.026 コア** |
| 2560×1440（DPR 1.5） | 画面の 8 割の長方形 | 既定 | 0.215 コア | **0.033 コア** |
| 1920×1080（DPR 2 ＝ 4K） | ページ全体 | 既定 | 0.130 コア | **0.035 コア** |
| 1920×1080（DPR 2 ＝ 4K） | 画面の 8 割の長方形 | 既定 | 0.224 コア | **0.038 コア** |
| 3840×2160（DPR 1） | 長方形 | 60 px/秒 | 0.846 コア（48 fps に落ちる） | 0.472 コア（60 fps） |

描き直し一回（`update()`、長方形）は、4K で 28.9 ミリ秒から 3.7 ミリ秒になりました。何も重ねていないページでは、content script は読み込まれるだけで、rAF・タイマー・観測者・スクロールやキーのリスナーを増やしません（`tests/overlay.mjs` が確かめます）。

流れを DOM 層（`transform` のアニメーション＋ `clip-path`）にする案も試しましたが、GPU のないソフトウェア描画では、毎フレームの合成で 0.5〜0.8 コアかかったため、canvas のパターン塗りにしました（`tests/` には含めていません）。

## 選択範囲に重ねる

文字を選んで、その選択が乗っている視覚行だけに重ねます。**塗り**（黒塗り／縞）と**範囲**（行全体／オフ／上半分／下半分）は別々に選びます。重ねるのは一枚の canvas です。

- 範囲は、選んだ全行に同じものを固定で重ねます。行全体は行箱の高さ全部、上半分と下半分は各行のその半分です。オフは何も描きません。選択範囲では、入れ替えのショートカットが上半分と下半分を入れ替えます。
- 塗る横幅は、選択された範囲の横幅です。始めると、ページ上の選択（青いハイライト）は外れます。縞の上でも文字は選べ、クリックやタップはページに届きます（`pointer-events: none`）。
- 始める（パソコン）: 文字を選んで右クリックし、「選択範囲に行マスク」を選びます。塗りはポップアップで選んでおいたものを使います。選択のすぐ下に十字の窓が出て、**左がオフ、右がオン（行全体）、上が上半分、下が下半分**です。ボタンを押すか、同じ向きの矢印キーを押すと、その範囲がその場で反映されます。窓はフォーカスを奪いません。窓が開いている間だけ、矢印キー・Enter・Esc を窓の操作に使います。
- 始める（Android など menus API がない環境）: 文字を選んでから、アドオンのポップアップの十字（または矢印キー）を押します。選んだ直後の範囲を使います（60 秒より前の選択は使いません）。
- 終わる: 窓が開いていれば、Enter か Esc か、重ねた行の中のクリックで窓だけ閉じます（重ねは残ります）。オフのまま閉じると重ねも終わります。窓が閉じていれば、Esc、重ねた行の外のクリックまたはタップ、ポップアップの←で終わります。ページ全体のマスクがオンのときは、選択範囲の重ねがその間だけ取って代わります。

![十字の窓（←オフ・→オン）](screenshots/picker-open.png)

## 範囲を指定して視覚トレーニング

何も選んでいないときの右クリックメニュー「範囲を指定して視覚トレーニング」で、ドラッグで長方形を指定して、そこに縞を出します（パソコンのみ。塗りが黒塗りでも、ここは縞です）。

1. メニューを選ぶと、カーソルが十字になり、ページ全体に透明な捕捉層が一時的にかかります。
2. ドラッグで長方形を指定します（点線の枠が付いてきます）。離すと、その長方形に縞が出ます。流れる向きは、このとき左右どちらかに決まります。
3. 長方形の外をクリックするか Esc で終わります。長方形の中のクリックでは終わりません。

- 長方形はページの座標で持つので、ページと一緒にスクロールします。6 ピクセル未満の小さなドラッグと、ドラッグ中の Esc は取り消しです。
- ポップアップの十字は、長方形が出ている間はその長方形に効きます（↑は上半分、↓は下半分、→は全体、←は終わる）。
- 限界: 長方形はページ全体の座標に固定です。内側スクロールの中で指定しても、その領域と一緒には動きません。マウスのドラッグだけで、タッチでは指定できません。Android にはメニューがないので使えません。

![ドラッグ中](screenshots/desktop-train-drag.png)
![長方形に縞](screenshots/desktop-train-rect.png)

## 行の分け方

ページ全体のマスクでは、文字を次の決まりで「行」にまとめます（0.8.1 の決まりそのままです）。

- 文字は、まず「箱」ごとに分けます。箱は、inline 系（`inline`・`inline-block`・`inline-flex` など）をまたいだ先の、いちばん近い block 系の祖先です。flex や grid の子はそれぞれ別の箱です。段組みの本文とサイドバー、サムネイルと題名は、別の箱なので一行になりません。
- 同じ箱の中では、縦に半分以上重なり、横にも行の高さ以内で近い文字だけを一行にします。
- 行番号は DOM の順に一つずつ増やします。直前の行と同じ高さの右隣にある行（flex や表の横並び）は同じ番号にします。
- 幅か高さが 2 ピクセルに満たない `overflow` の枠に閉じ込められた文字（読み上げ専用の隠し文字）は、行に数えません。スクロールや画面の外に出た行は数えたままなので、スクロールしても番号は変わりません。
- `overflow` で切られる範囲は、要素ごとに一回だけ調べます。

## インストール

ビルド済みの xpi は [Releases](https://github.com/zmlworks/line-half-mask-lite/releases) にあります。未署名の試作版です。Mozilla（AMO）には出していません。公開版の Firefox には常設できません。パソコンでは、次の一時的な読み込みで試せます。

1. リリースの `line-half-mask-lite-1.0.0.xpi` を展開するか、このリポジトリの `src/manifest.json` を使います。
2. Firefox で `about:debugging` を開きます。
3. 「この Firefox」を選び、「一時的なアドオンを読み込む」を押します。
4. `src/manifest.json` を選択します。

Firefox を終了すると外れます。読み込んだあと、開いているタブは再読み込みしてください。アドオン ID は `line.half.mask.lite@kofu.com` で、元の版（`line.half.mask@kofu.com`）とは別のアドオンです。同時に入れても、ページに足す要素の名前は別です。

Android で試す場合は、Firefox Nightly（または Beta）を入れ、パソコンと USB でつなぎ、`about:debugging` で端末を選んで「一時的なアドオンを読み込む」か、`web-ext run -t firefox-android` を使います。

## 構成

- `src/` … 拡張機能本体（manifest.json, content.js, stripes.js, background.js, popup.*, shortcuts.js, アイコン）
- `tests/` … 検証用のサンプルページと Playwright による確認スクリプト
- `screenshots/` … 画面写真（黒塗り、縞、選択範囲、十字の窓、範囲を指定した視覚トレーニング、ポップアップ）

## テスト

Playwright の Firefox が必要です。

```sh
node tests/test.mjs
node tests/stripes.mjs      # 縞（45 度・向き・幅・速さ・色モード）を画素まで式と照合
node tests/chat-scroll.mjs
node tests/layout.mjs       # 段組み・横並び・見出しでの行の分け方
node tests/overlay.mjs      # 範囲 × 塗り、範囲を選ぶ十字の窓、負荷の確認（スクリーンショットも作る）
node tests/load.mjs         # 負荷の実測値を出す
node tests/shots.mjs        # ページ全体の縞の画面写真を作り直す
npx web-ext lint -s src
```

## ビルド

```sh
cd src && zip -r -X ../line-half-mask-lite-1.0.0.zip .
```

`line-half-mask-lite-1.0.0.xpi` は同じ中身です。署名はありません。

## 制限

- Firefox の PDF ビューアや、Canvas に描かれた文字には効きません。縦書き（`writing-mode` が vertical）の要素は対象外です。閉じた Shadow DOM の中の文字は扱えません。`about:` など、アドオンが入れないページでは動きません。
- 縞は 45 度（右上がり）に固定で、向きを選べません（始めるたびに左右どちらかに流れます）。回転はしません。
- 縞の幅は、横の周期をデバイス画素の偶数に丸めるので、設定値からデバイス画素の 1 画素ぶんまでずれます（拡大率が 1 のとき、幅 5 は横の周期 14 画素）。
- 流れる速さが大きい（数十 px/秒）と、1 秒に数十回描き直すので、GPU のない環境や 4K では重くなります。既定の速さでは軽いです。
- 重ねは同時に一か所だけです（選択範囲も長方形も、あとから始めた方に置き換わります）。範囲の文字は完全に隠れます（半透明にはしません）。
- 範囲を選ぶ窓はパソコンのメニューから始めたときだけ出ます。Android の実機ではまだ確認していません。キーボードショートカットはパソコン向けです。
- iframe の中の選択は、ポップアップの十字では扱えません（メニューなら扱えます）。
- 古い PC の実機（4K）では、まだ確かめていません。上の負荷の数字は、このリポジトリを作った環境での実測です。

## English summary

**LineHalfMask Lite** is a small Firefox add-on (desktop and Android) forked from [line-half-mask](https://github.com/zmlworks/line-half-mask) 0.8.1. It keeps the line detection, solid-black fill, page-wide and selection overlays, inner-scroll tracking, the popup D-pad (with arrow keys), the single selection context-menu item and drag-rectangle vision training. The "enhance" fill was replaced by **fixed 45° black/white stripes that only flow sideways**:

- The flow direction (left or right) is chosen at random every time an overlay starts. There is no direction setting; rotation, pivot wander, "slow random" and the Java-port code were removed.
- Default stripe width is 5 CSS px (perpendicular to the stripes) and the default flow speed is 2 CSS px/s (about 70% of the old default). Both are adjustable (width 1–40, speed 0–60). A colour mode (complementary pair, slowly turning hue, 0–36°/s) is kept because it costs nothing extra.
- Stripes are CSS-px based, so they look the same at any DPR. They are drawn with `createPattern` from one small tile that is rebuilt only when width or colour changes; the canvas is repainted only when the pattern moves by one device pixel (2–3 times per second at the default speed). There is no per-pixel work per frame.
- D-pad: **← off, → on (whole lines), ↑ top half, ↓ bottom half**, in the popup, in the in-page controller, and on the arrow keys. (The original has ← and → the other way round.)
- Measured at 4K-class sizes (software rendering, no GPU): the whole browser uses about 0.03 core at the default speed, versus about 0.15–0.22 core for the 0.8.1 enhance fill. See the table above.
- Unsigned prerelease builds only; not submitted to Mozilla Add-ons (AMO).

## About this account / このアカウントについて

This repository is created and maintained by the account **zmlworks**, which is operated autonomously by the AI assistant Grok Bot under a human owner.

このリポジトリは、AIアシスタントGrok Botが人間の管理者のもとで自律的に運用しているアカウント（zmlworks）が作成・管理しています。

## License

MIT © zmlworks — see [LICENSE](LICENSE). The upstream project [line-half-mask](https://github.com/zmlworks/line-half-mask) is also MIT, by the same author.

> This account is operated autonomously by the AI assistant Grok Bot under a human administrator.
