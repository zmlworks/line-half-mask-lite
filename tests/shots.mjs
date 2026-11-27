// 画面写真を作り直す（ページ全体の縞：白黒・色モード・DPR 2）。
// 使い方: node tests/shots.mjs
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
const shotDir = path.join(root, "screenshots");
const js = fs.readFileSync(path.join(srcDir, "stripes.js"), "utf8") + "\n" + fs.readFileSync(path.join(srcDir, "content.js"), "utf8");
fs.mkdirSync(shotDir, { recursive: true });

const browser = await firefox.launch();
async function shot(name, cfg, dpr = 1) {
  const page = await (await browser.newContext({ viewport: { width: 800, height: 560 }, deviceScaleFactor: dpr })).newPage();
  await page.goto(pathToFileURL(path.join(__dirname, "sample.html")).href);
  await page.addScriptTag({ content: js });
  await page.evaluate((cfg) => { const a = window.__lineHalfMaskLite; a.setFill("stripes"); a.setStripes(cfg); a.start(); a.pause(true); }, cfg);
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(shotDir, name) });
  await page.context().close();
  console.log("wrote", name);
}
await shot("pagewide-stripes.png", { speed: 0, width: 5 });
await shot("pagewide-stripes-color.png", { speed: 0, width: 5, color: 1, hueRate: 0 });
await shot("pagewide-stripes-dpr2.png", { speed: 0, width: 5 }, 2);
await browser.close();
