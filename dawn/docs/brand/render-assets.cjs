// Renders the dawn social media kit to PNG with Puppeteer.
// Usage (from the project root): node docs/brand/render-assets.cjs
// Edit the text in the assets list below, then rerun to regenerate docs/brand/assets.
const path = require("path");
const fs = require("fs");
const root = process.argv[2] || path.resolve(__dirname, "../..");
const puppeteer = require(path.join(root, "api/node_modules/puppeteer"));

const out = path.join(root, "docs/brand/assets");
fs.mkdirSync(out, { recursive: true });
const url = (p) => "file:///" + p.replace(/\\/g, "/");
const logo = url(path.join(root, "web/public/dawn-logo-transparent.png"));
const fontDir = path.join(root, "web/node_modules/@fontsource/inter/files");
const font = (w) => `@font-face{font-family:Inter;font-weight:${w};src:url("${url(path.join(fontDir, `inter-latin-${w}-normal.woff2`))}")}`;

// Colors (see BRAND.md)
const C = {
  night: "#0B1220", navy: "#0F172A", slate: "#1E293B",
  mint: "#00F0D4", cyan: "#00BCE8", glow: "#5CF4FF", teal: "#5DEAD5", deep: "#137169",
  cloud: "#F1F5F9", mist: "#94A3B8",
};

const base = `
${[400, 500, 700, 800, 900].map(font).join("\n")}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%}
body{font-family:Inter,sans-serif;color:${C.cloud};background:${C.night};overflow:hidden;position:relative;-webkit-font-smoothing:antialiased}
.sky{position:absolute;inset:0;background:
  radial-gradient(120% 90% at 50% 125%, rgba(0,240,212,.28) 0%, rgba(0,188,232,.10) 38%, rgba(11,18,32,0) 65%),
  linear-gradient(180deg, ${C.night} 0%, ${C.navy} 100%)}
.horizon{position:absolute;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,${C.mint} 30%,${C.cyan} 70%,transparent);opacity:.55}
.full{width:var(--w)}
.mark{width:var(--w);aspect-ratio:550/378;background:url("${logo}") no-repeat;background-size:322.2% auto;background-position:2.45% 52%}
.eyebrow{font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:${C.teal}}
.hl{font-weight:800;letter-spacing:-.03em;line-height:1.05}
.hl em{font-style:normal;background:linear-gradient(90deg,${C.mint},${C.cyan});-webkit-background-clip:text;color:transparent}
.body{color:${C.mist};font-weight:500;line-height:1.4}
.pill{display:inline-block;border-radius:999px;font-weight:700;background:linear-gradient(90deg,${C.mint},${C.cyan});color:${C.navy}}
`;

const logoImg = (w) => `<img class="full" style="--w:${w}px" src="${logo}">`;
const mark = (w) => `<div class="mark" style="--w:${w}px"></div>`;

const assets = [
  // Profile picture: works in a circle crop
  { name: "profile-picture-1080.png", w: 1080, h: 1080, html: `
    <div class="sky"></div>
    <div style="position:absolute;inset:0;display:grid;place-items:center">${mark(600)}</div>` },

  { name: "linkedin-banner-1584x396.png", w: 1584, h: 396, html: `
    <div class="sky"></div><div class="horizon" style="bottom:70px"></div>
    <div style="position:absolute;right:110px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-end;gap:18px;text-align:right">
      ${logoImg(400)}
      <div class="hl" style="font-size:40px">Build a resume that <em>gets noticed.</em></div>
      <div class="body" style="font-size:22px">Resume Builder · ATS Checker · Tailoring · Application Tracker</div>
    </div>` },

  { name: "x-header-1500x500.png", w: 1500, h: 500, html: `
    <div class="sky"></div><div class="horizon" style="bottom:90px"></div>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px;padding-top:40px">
      ${logoImg(460)}
      <div class="hl" style="font-size:44px;text-align:center">A fresh start for your <em>job search.</em></div>
    </div>` },

  { name: "facebook-cover-1640x624.png", w: 1640, h: 624, html: `
    <div class="sky"></div><div class="horizon" style="bottom:110px"></div>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:26px">
      ${logoImg(520)}
      <div class="hl" style="font-size:52px;text-align:center">Build a resume that <em>gets noticed.</em></div>
      <div class="body" style="font-size:26px">Build · Check · Tailor · Track</div>
    </div>` },

  { name: "link-preview-1200x630.png", w: 1200, h: 630, html: `
    <div class="sky"></div><div class="horizon" style="bottom:120px"></div>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:30px">
      ${logoImg(520)}
      <div class="hl" style="font-size:46px;text-align:center">Build a resume that <em>gets noticed.</em></div>
    </div>` },

  // Instagram / LinkedIn feed post: feature announcement
  { name: "post-feature-1080x1350.png", w: 1080, h: 1350, html: `
    <div class="sky"></div><div class="horizon" style="bottom:300px"></div>
    <div style="position:absolute;inset:96px;display:flex;flex-direction:column">
      ${logoImg(260)}
      <div style="margin-top:auto;margin-bottom:auto">
        <div class="eyebrow" style="font-size:26px;margin-bottom:28px">ATS Checker</div>
        <div class="hl" style="font-size:96px">Know your score <em>before you apply.</em></div>
        <div class="body" style="font-size:34px;margin-top:36px;max-width:820px">Paste the job description. dawn shows what matches, what's missing, and why.</div>
      </div>
      <div><span class="pill" style="font-size:30px;padding:22px 42px">Try it free →</span></div>
    </div>` },

  // Tip post
  { name: "post-tip-1080x1350.png", w: 1080, h: 1350, html: `
    <div class="sky"></div>
    <div style="position:absolute;inset:96px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;align-items:center">${mark(120)}<div class="eyebrow" style="font-size:26px">Resume tip #01</div></div>
      <div style="margin:auto 0">
        <div class="hl" style="font-size:84px">Start every bullet with <em>what you did,</em> then the result.</div>
        <div style="margin-top:56px;border-left:6px solid ${C.mint};padding:8px 0 8px 36px">
          <div class="body" style="font-size:32px;text-decoration:line-through;opacity:.7">Responsible for monthly reports.</div>
          <div style="font-size:34px;font-weight:600;margin-top:20px;line-height:1.35">Built monthly sales reports that cut close time by 2&nbsp;days.</div>
        </div>
      </div>
      <div class="body" style="font-size:28px">Save this for your next update · <span style="color:${C.teal}">dawn</span></div>
    </div>` },

  // Story
  { name: "story-1080x1920.png", w: 1080, h: 1920, html: `
    <div class="sky"></div><div class="horizon" style="bottom:520px"></div>
    <div style="position:absolute;inset:160px 96px 260px;display:flex;flex-direction:column;align-items:center;text-align:center">
      ${logoImg(520)}
      <div style="margin:auto 0">
        <div class="hl" style="font-size:104px">New day.<br><em>New resume.</em></div>
        <div class="body" style="font-size:38px;margin-top:44px">Build, check, and tailor your resume<br>in one place.</div>
      </div>
      <span class="pill" style="font-size:36px;padding:26px 56px">Start building</span>
    </div>` },
];

(async () => {
  const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage();
  const tmp = path.join(require("os").tmpdir(), "dawn-brand-render.html");
  for (const a of assets) {
    fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>${base}</style></head><body>${a.html}</body></html>`);
    await page.setViewport({ width: a.w, height: a.h, deviceScaleFactor: 1 });
    await page.goto(url(tmp), { waitUntil: "networkidle0" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, a.name) });
    console.log("wrote", a.name);
  }
  await browser.close();
})();
