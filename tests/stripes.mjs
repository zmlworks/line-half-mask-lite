// 縞（45 度固定・横に流れる・向きは重ねを始めるたびに無作為）の確認。
// 画素の並びを直接読んで、式どおりの縞であることを確かめる。
// 使い方: node tests/stripes.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE) candidates.push(process.env.PLAYWRIGHT_MODULE);
  candidates.push("playwright", "/workspace/ff-tools/node_modules/playwright/index.js");
  let last;
  for (const c of candidates) {
    try { return require(c); } catch (err) { last = err; }
  }
  throw last || new Error("playwright not found");
}
const { firefox } = loadPlaywright();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const srcDir = path.join(root, "src");
const stripesJs = fs.readFileSync(path.join(srcDir, "stripes.js"), "utf8");
const contentJs = stripesJs + "\n" + fs.readFileSync(path.join(srcDir, "content.js"), "utf8");
const sampleUrl = pathToFileURL(path.join(__dirname, "sample.html")).href;

let failed = 0, total = 0;
function check(name, cond, info) {
  total += 1;
  const pass = !!cond;
  if (!pass) failed += 1;
  console.log(`${pass ? "OK  " : "FAIL"}  ${name}${info === undefined ? "" : "  " + JSON.stringify(info).slice(0, 500)}`);
}

const browser = await firefox.launch();
async function openPage(dpr = 1) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 640 }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.goto(sampleUrl);
  await page.addScriptTag({ content: contentJs });
  return page;
}
const A = "window.__lineHalfMaskLite";

// ---------- 設定 ----------
{
  const page = await openPage();
  const cfg = await page.evaluate(() => {
    const S = globalThis.LineHalfMaskStripes;
    return { d: S.defaults(), lo: S.normalize({ speed: -5, width: 0, hueRate: -1, color: 7 }), hi: S.normalize({ speed: 9999, width: 9999, hueRate: 9999 }), junk: S.normalize({ speed: "x", width: NaN }) };
  });
  check("defaults: width 5 px, speed 2 px/s, white-black", cfg.d.width === 5 && cfg.d.speed === 2 && cfg.d.color === 0, cfg.d);
  check("the default speed is slower than the old enhance default (3 device px/s normal = 4.2 px/s sideways)", cfg.d.speed < 3 * Math.SQRT2, cfg.d);
  check("settings have no direction, rotation or pivot fields", Object.keys(cfg.d).sort().join() === "color,hueRate,speed,width", cfg.d);
  check("out-of-range values are clamped", cfg.lo.speed === 0 && cfg.lo.width === 1 && cfg.lo.hueRate === 0 && cfg.lo.color === 0 && cfg.hi.speed === 60 && cfg.hi.width === 40 && cfg.hi.hueRate === 36 && cfg.junk.speed === 2 && cfg.junk.width === 5, { lo: cfg.lo, hi: cfg.hi, junk: cfg.junk });
  check("the old Java-port module is gone", !fs.existsSync(path.join(srcDir, "enhance.js")) && !/rotate|wander|rotSpeed|pivot/i.test(stripesJs + fs.readFileSync(path.join(srcDir, "content.js"), "utf8")));
  await page.close();
}

// ---------- 向きは始めるたびに無作為 ----------
{
  const page = await openPage();
  const seen = await page.evaluate((A) => {
    const a = window.__lineHalfMaskLite;
    a.setFill("stripes");
    const dirs = { start: [], sel: [], rect: [] };
    for (let i = 0; i < 30; i++) { a.start(); dirs.start.push(a.stripeInfo().dir); a.stop(); }
    for (let i = 0; i < 30; i++) {
      const r = document.createRange(); r.selectNodeContents(document.getElementById("p-ja"));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      a.overlaySelection({ fill: "stripes" }); dirs.sel.push(a.stripeInfo().dir); a.endSelection();
    }
    for (let i = 0; i < 30; i++) { a.startRect({ left: 100, top: 100, width: 200, height: 100 }); dirs.rect.push(a.stripeInfo().dir); a.endSelection(); }
    return dirs;
  }, A);
  const both = (l) => l.includes(1) && l.includes(-1);
  check("every start (page-wide) picks left or right at random (both seen in 30 starts)", both(seen.start), seen.start.join(""));
  check("every selection overlay picks the direction again", both(seen.sel), seen.sel.join(""));
  check("every rectangle training picks the direction again", both(seen.rect), seen.rect.join(""));
  await page.close();
}

// canvas の画素を、式で作った縞と照らし合わせる。
async function pixelReport(page) {
  return page.evaluate(() => {
    const a = window.__lineHalfMaskLite;
    const info = a.stripeInfo();
    const c = document.getElementById("line-half-mask-lite-root");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const { n, off, hue } = info.drawn;
    const S = globalThis.LineHalfMaskStripes;
    const col = (u) => [u & 255, (u >> 8) & 255, (u >> 16) & 255];
    const [c0, c1] = (hue < 0 ? [S.BLACK, S.WHITE] : S.hueColors(hue)).map(col);
    let painted = 0, wrong = 0, other = 0;
    const colors = new Set();
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (!d[i + 3]) continue;
        painted++;
        colors.add(d[i] + "," + d[i + 1] + "," + d[i + 2] + "," + d[i + 3]);
        const want = ((((x - off + y) % n) + n) % n) < n / 2 ? c0 : c1;
        if (d[i] !== want[0] || d[i + 1] !== want[1] || d[i + 2] !== want[2] || d[i + 3] !== 255) wrong++;
      }
    }
    // 一行の中の周期（左端からの色の変わり目）
    let runs = [];
    for (let y = 0; y < c.height && !runs.length; y++) {
      let start = -1, prev = null;
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (!d[i + 3]) { prev = null; continue; }
        const k = d[i] + "," + d[i + 1] + "," + d[i + 2];
        if (k !== prev) { if (start >= 0) runs.push(x - start); start = x; prev = k; }
      }
    }
    return { painted, wrong, colors: colors.size, n, off, hue, width: c.width, runs: runs.slice(1, 6), rects: info.rects.length };
  });
}

// ---------- 画素の並び（45 度・デバイス画素・二色だけ）と、CSS ピクセルでの幅 ----------
for (const dpr of [1, 1.5, 2]) {
  const page = await openPage(dpr);
  await page.evaluate(() => { const a = window.__lineHalfMaskLite; a.setFill("stripes"); a.setStripes({ speed: 0, width: 5 }); a.start(); a.pause(true); });
  await page.waitForTimeout(80);
  const r = await pixelReport(page);
  const periodCss = r.n / dpr;
  check(`dpr ${dpr}: every painted pixel equals the 45° two-colour formula (x - off + y) mod n`, r.painted > 20000 && r.wrong === 0 && r.colors === 2, r);
  check(`dpr ${dpr}: horizontal stripe width is 5·√2 CSS px (period ${periodCss.toFixed(2)} ≈ 14.14)`, Math.abs(periodCss - 10 * Math.SQRT2) <= 1 / dpr + 0.01 && r.runs.slice(0, 3).every((x) => x === r.n / 2 || x < r.n / 2), { n: r.n, runs: r.runs });
  await page.close();
}

// ---------- 幅の設定 ----------
{
  const page = await openPage();
  await page.evaluate(() => { const a = window.__lineHalfMaskLite; a.setFill("stripes"); a.setStripes({ speed: 0, width: 1 }); a.start(); a.pause(true); });
  const w1 = await pixelReport(page);
  await page.evaluate(() => window.__lineHalfMaskLite.setStripes({ speed: 0, width: 20 }));
  const w20 = await pixelReport(page);
  check("width setting: 1 px and 20 px give periods 2 and 2·round(20√2)=56, still exact", w1.n === 2 && w20.n === 56 && w1.wrong === 0 && w20.wrong === 0, { w1: w1.n, w20: w20.n });
  await page.close();
}

// ---------- 流れ: 向きと速さ、必要なときだけ描き直す ----------
{
  const page = await openPage();
  const r = await page.evaluate(async () => {
    const a = window.__lineHalfMaskLite;
    a.setFill("stripes"); a.setStripes({ speed: 40, width: 5 });
    const out = [];
    for (let trial = 0; trial < 6; trial++) {
      a.start();
      await new Promise((r) => setTimeout(r, 120));
      const s0 = a.stripeInfo(), t0 = performance.now();
      await new Promise((r) => setTimeout(r, 600));
      const s1 = a.stripeInfo(), dt = (performance.now() - t0) / 1000;
      const n = s0.drawn.n;
      let delta = (((s1.drawn.off - s0.drawn.off) % n) + n) % n;
      const want = ((((s0.dir * 40 * dt) % n) + n) % n);
      const err = Math.min(Math.abs(delta - want), n - Math.abs(delta - want));
      out.push({ dir: s0.dir, err: +err.toFixed(1), n });
      a.stop();
    }
    return out;
  });
  check("the stripes flow sideways in the chosen direction at the set speed (offset change matches dir × speed × time)", r.every((x) => x.err <= 3 + 40 * 0.05), r);
}
{
  const page = await openPage();
  const r = await page.evaluate(async () => {
    const a = window.__lineHalfMaskLite;
    a.setFill("stripes"); a.setStripes({ speed: 0, width: 5 }); a.start();
    await new Promise((r) => setTimeout(r, 200));
    const p0 = a.getState().paintCount;
    await new Promise((r) => setTimeout(r, 1000));
    const still = a.getState().paintCount - p0;
    a.setStripes({ speed: 2, width: 5 });
    const q0 = a.getState().paintCount;
    await new Promise((r) => setTimeout(r, 2000));
    const slow = a.getState().paintCount - q0;
    return { still, slow };
  });
  check("speed 0 never repaints; the default 2 px/s repaints only about 2 times a second (one device pixel at a time)", r.still === 0 && r.slow >= 2 && r.slow <= 8, r);
  await page.close();
}

// ---------- 色モード（補色の二色、色相がゆっくり回る） ----------
{
  const page = await openPage();
  await page.evaluate(() => { const a = window.__lineHalfMaskLite; a.setFill("stripes"); a.setStripes({ speed: 0, width: 5, color: 1, hueRate: 36 }); a.start(); });
  await page.waitForTimeout(100);
  const h0 = await page.evaluate(() => window.__lineHalfMaskLite.stripeInfo().drawn.hue);
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__lineHalfMaskLite.pause(true));
  const r = await pixelReport(page);
  const diff = (((r.hue - h0) % 360) + 360) % 360;
  check("colour mode: pixels are exactly the two complementary colours of the current hue", r.painted > 20000 && r.wrong === 0 && r.colors === 2, r);
  check("colour mode: the hue turns at the set rate (36°/s → about 43° in 1.2 s)", diff >= 30 && diff <= 60, { h0, h1: r.hue, diff });
  await page.close();
}

// ---------- 範囲ごとでも模様は画面に固定で一続き（式どおり） ----------
{
  const page = await openPage();
  await page.evaluate(() => {
    const a = window.__lineHalfMaskLite; a.setFill("stripes"); a.setStripes({ speed: 0, width: 5 });
    const r = document.createRange(); r.selectNodeContents(document.getElementById("p-ja"));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    a.overlaySelection({ fill: "stripes" }); a.pause(true);
  });
  const r = await pixelReport(page);
  check("selection overlay: all lines show one continuous screen-fixed pattern (every pixel on the formula)", r.rects >= 3 && r.painted > 5000 && r.wrong === 0, r);
  await page.close();
}

await browser.close();
console.log(`\n${total - failed}/${total} passed`);
process.exit(failed ? 1 : 0);
