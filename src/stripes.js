// 縞の設定。popup.js（スライダー）と content.js（描画）が共有する。画面に依存しない値だけを置く。
// 縞は 45 度で固定。幅と速さは CSS ピクセルで、速さは縞が横に流れる速さ。
(() => {
  if (globalThis.LineHalfMaskStripes) return;

  const D = { speed: 2, width: 5, color: 0, hueRate: 2 };
  const SPEED_MAX = 60, WIDTH_MIN = 1, WIDTH_MAX = 40, HUE_MAX = 36;
  const STEPS = 1000;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

  // 保存された値を、範囲内の正しい型にそろえる。
  function normalize(c) {
    c = c || {};
    return {
      speed: clamp(Math.round(num(c.speed, D.speed)), 0, SPEED_MAX),
      width: clamp(Math.round(num(c.width, D.width)), WIDTH_MIN, WIDTH_MAX),
      color: c.color === 1 ? 1 : 0,
      hueRate: clamp(num(c.hueRate, D.hueRate), 0, HUE_MAX),
    };
  }

  // スライダー（0〜1000）と値の対応。遅い側を細かくとる。
  const t01 = (p) => clamp(p / STEPS, 0, 1);
  const scales = {
    STEPS,
    speedFromProgress: (p) => Math.round(SPEED_MAX * t01(p) ** 2),
    progressFromSpeed: (v) => Math.round(STEPS * Math.sqrt(clamp(v, 0, SPEED_MAX) / SPEED_MAX)),
    hueRateFromProgress: (p) => HUE_MAX * t01(p) ** 3,
    progressFromHueRate: (v) => Math.round(STEPS * Math.cbrt(clamp(v, 0, HUE_MAX) / HUE_MAX)),
  };

  const fmt = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
  const labels = {
    hueRate(v) {
      if (v <= 0) return "固定";
      const period = 360 / v;
      return period >= 120 ? fmt(period / 60) + " 分で一周" : fmt(period) + " 秒で一周";
    },
  };

  // 色モードの二色は、彩度・明度が最大で色相が 180 度離れた補色。ImageData 用の ABGR（リトルエンディアン）で返す。
  const BLACK = 0xFF000000, WHITE = 0xFFFFFFFF;
  function colorAtHue(h) {
    const h6 = (((h % 360) + 360) % 360) / 60;
    const i = Math.floor(h6) % 6, f = h6 - Math.floor(h6);
    const q = 1 - f;
    const [r, g, b] = [[1, f, 0], [q, 1, 0], [0, 1, f], [0, q, 1], [f, 0, 1], [1, 0, q]][i].map((v) => Math.round(v * 255));
    return ((0xFF << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  const hueColors = (h) => [colorAtHue(h), colorAtHue(h + 180)];

  globalThis.LineHalfMaskStripes = {
    defaults: () => Object.assign({}, D),
    normalize, scales, labels, hueColors, colorAtHue, BLACK, WHITE,
    WIDTH_MIN, WIDTH_MAX, SPEED_MAX, HUE_MAX,
  };
})();
