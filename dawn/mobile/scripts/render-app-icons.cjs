// Renders the mobile app icon, Android adaptive icon layers, splash image, and web favicon from the dawn D mark.
// Usage (from dawn/mobile): node scripts/render-app-icons.cjs
// Uses the API's Puppeteer and the same logo crop as docs/brand/render-assets.cjs.
const path = require("path");
const fs = require("fs");
const os = require("os");

const root = path.resolve(__dirname, "../..");
const puppeteer = require(path.join(root, "api/node_modules/puppeteer"));
const out = path.join(__dirname, "../assets");
const url = (p) => "file:///" + p.replace(/\\/g, "/");
const logo = url(path.join(root, "web/public/dawn-logo-transparent.png"));

// Colors (see docs/brand/BRAND.md)
const C = { night: "#0B1220", navy: "#0F172A" };

const base = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;background:transparent;overflow:hidden}
.sky{position:absolute;inset:0;background:
  radial-gradient(120% 90% at 50% 125%, rgba(0,240,212,.28) 0%, rgba(0,188,232,.10) 38%, rgba(11,18,32,0) 65%),
  linear-gradient(180deg, ${C.night} 0%, ${C.navy} 100%)}
.center{position:absolute;inset:0;display:grid;place-items:center}
.mark{width:var(--w);aspect-ratio:550/378;background:url("${logo}") no-repeat;background-size:322.2% auto;background-position:2.45% 52%}
.mono{filter:brightness(0) invert(1)}
`;
const mark = (w, extra = "") => `<div class="center"><div class="mark ${extra}" style="--w:${w}px"></div></div>`;

// Android adaptive icons crop to a circle of about two-thirds of the canvas, so the foreground mark stays inside it.
const assets = [
  { name: "icon.png", size: 1024, html: `<div class="sky"></div>${mark(560)}` },
  { name: "android-icon-background.png", size: 1024, html: `<div class="sky"></div>` },
  { name: "android-icon-foreground.png", size: 1024, transparent: true, html: mark(480) },
  { name: "android-icon-monochrome.png", size: 1024, transparent: true, html: mark(480, "mono") },
  { name: "splash-icon.png", size: 1024, transparent: true, html: mark(1000) },
  { name: "favicon.png", size: 48, html: `<div class="sky"></div>${mark(34)}` }
];

function chromePath() {
  const candidates = [process.env.CHROME_PATH, safeExecutablePath(), "C:/Program Files/Google/Chrome/Application/chrome.exe"];
  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

function safeExecutablePath() {
  try {
    return puppeteer.executablePath();
  } catch {
    return undefined;
  }
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: chromePath(), args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage();
  const tmp = path.join(os.tmpdir(), "dawn-app-icon-render.html");
  for (const asset of assets) {
    fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>${base}</style></head><body>${asset.html}</body></html>`);
    await page.setViewport({ width: asset.size, height: asset.size, deviceScaleFactor: 1 });
    await page.goto(url(tmp), { waitUntil: "networkidle0" });
    await page.screenshot({ path: path.join(out, asset.name), omitBackground: Boolean(asset.transparent) });
    console.log("wrote", asset.name);
  }
  await browser.close();
})();
