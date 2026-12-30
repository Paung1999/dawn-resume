// Builds docs/brand/dawn-brand-guide.pdf from BRAND.md with Puppeteer and installed Chrome.
// Usage (from the project root): node docs/brand/render-pdf.cjs
// Rerun after editing BRAND.md. Run render-assets.cjs first if you changed the images.
const path = require("path");
const fs = require("fs");
const os = require("os");
const here = __dirname;
const root = path.resolve(here, "../..");
const puppeteer = require(path.join(root, "api/node_modules/puppeteer"));

const fileUrl = (p) => "file:///" + p.replace(/\\/g, "/");
const logo = fileUrl(path.join(root, "web/public/dawn-logo-transparent.png"));
const fontDir = path.join(root, "web/node_modules/@fontsource/inter/files");
const archivo = fileUrl(path.join(root, "web/node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2"));
const fontFaces = `@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;src:url("${archivo}")}\n` + [400, 500, 600, 700, 800]
  .map((w) => `@font-face{font-family:Inter;font-weight:${w};src:url("${fileUrl(path.join(fontDir, `inter-latin-${w}-normal.woff2`))}")}`)
  .join("\n");

// ---------- Minimal Markdown for the subset BRAND.md uses ----------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s);
  // Color swatches written as placeholder images
  s = s.replace(/!\[\]\(https:\/\/placehold\.co\/\d+x\d+\/([0-9A-Fa-f]{6})\/[^)]*\)/g, (_, hex) => `<span class="swatch" style="background:#${hex}"></span>`);
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => `<img alt="${alt}" src="${/^https?:/.test(src) ? src : fileUrl(path.join(here, src))}">`);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => (/^https?:/.test(href) ? `<a href="${href}">${label}</a>` : `<span class="ref">${label}</span>`));
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}

function markdown(md) {
  const lines = md.replace(/\r/g, "").split("\n");
  const out = [];
  let i = 0;
  const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const body = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) body.push(lines[i]);
      i++;
      out.push(`<pre class="lang-${lang}"><code>${esc(body.join("\n"))}</code></pre>`);
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^---+$/.test(line.trim())) { i++; continue; } // section breaks are handled by page layout
    if (line.trim().startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(lines[i++]);
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body
        .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
      continue;
    }
    if (line.startsWith(">")) {
      const body = [];
      while (i < lines.length && lines[i].startsWith(">")) body.push(lines[i++].replace(/^>\s?/, ""));
      out.push(`<blockquote>${markdown(body.join("\n"))}</blockquote>`);
      continue;
    }
    if (/^(\s*[-*]|\s*\d+\.)\s/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && /^(\s*[-*]|\s*\d+\.)\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s/, ""));
      const task = items.every((t) => t.startsWith("[ ]"));
      const lis = items.map((t) => (task ? `<li><span class="box"></span>${inline(t.slice(4))}</li>` : `<li>${inline(t)}</li>`)).join("");
      out.push(ordered ? `<ol>${lis}</ol>` : `<ul${task ? ' class="tasks"' : ""}>${lis}</ul>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#|```|\||>|\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) para.push(lines[i++]);
    out.push(`<p>${inline(para.join(" "))}</p>`);
  }
  return out.join("\n");
}

// ---------- Assemble ----------
let md = fs.readFileSync(path.join(here, "BRAND.md"), "utf8");
// The title, intro line, and hero image become the cover page.
md = md.replace(/^# .*\n+[^\n]*\n+!\[dawn\]\([^)]*\)\n/, "");
// Each "## n. Section" starts a page.
const sections = md.split(/\n(?=## )/).filter((s) => s.trim().startsWith("## "));

const kit = [
  ["profile-picture-1080.png", "Profile picture"],
  ["link-preview-1200x630.png", "Link preview"],
  ["linkedin-banner-1584x396.png", "LinkedIn banner"],
  ["x-header-1500x500.png", "X header"],
  ["facebook-cover-1640x624.png", "Facebook cover"],
  ["post-feature-1080x1350.png", "Feature post"],
  ["post-tip-1080x1350.png", "Tip post"],
  ["story-1080x1920.png", "Story"],
].map(([f, label]) => ({ src: fileUrl(path.join(here, "assets", f)), label, size: f.match(/(\d+x\d+|\d+)\.png$/)[1] }));
const fig = (k) => `<figure><img src="${k.src}"><figcaption>${k.label} <span>${k.size.includes("x") ? k.size : `${k.size}×${k.size}`}</span></figcaption></figure>`;
const kitPage = `
<section class="page kit">
  <h2>Social media kit: profiles</h2>
  <p>Every file is in <code>docs/brand/assets/</code>, ready to upload.</p>
  <div class="row r1">${fig(kit[0])}${fig(kit[1])}</div>
  <div class="col">${fig(kit[2])}${fig(kit[3])}${fig(kit[4])}</div>
</section>
<section class="page kit">
  <h2>Social media kit: posts</h2>
  <p>Feed posts are 4:5 (Instagram, LinkedIn, Facebook). The story is 9:16 (Stories, Reels and TikTok covers).</p>
  <div class="row r3">${fig(kit[5])}${fig(kit[6])}${fig(kit[7])}</div>
</section>`;

// Visual examples added to the PDF only (the Markdown links to the image files instead).
const logoPanel = `
<div class="panel logo-panel">
  <div><img src="${logo}" style="width:92mm"><span>Full logo</span></div>
  <div><img src="${fileUrl(path.join(here, "assets/profile-picture-1080.png"))}" style="width:30mm;border-radius:50%"><span>D mark, circle crop</span></div>
</div>`;
const stylePanel = `
<div class="panel style-panel">
  <div class="eb">Resume tip</div>
  <div class="hl">Start with what you did, <em>then the result.</em></div>
  <div class="tx">Night background, Cloud headline, gradient on the key words, Mist body text.</div>
  <div class="cards">
    <div class="card"><b>ATS score</b><span>Rounded card on Slate</span></div>
    <div class="card"><b>Tailoring</b><span>14 px corner radius</span></div>
    <span class="pill">Try it free →</span>
  </div>
  <div class="hz"></div>
</div>`;

// The app's look, light and dark side by side.
const appPanel = `
<div class="app-panel">
  ${["light", "dark"].map((mode) => `<div class="${mode}">
    <div class="t">Your resumes</div>
    <div class="box"><b>Apply for Accountant</b><span>75 out of 100</span><div><i class="main">Open job</i><i class="line">Cancel</i></div></div>
    <u>See all</u>
  </div>`).join("")}
</div>`;

const typePanel = `
<div class="panel type-panel">
  <div class="row"><span class="lbl">Headline · ExtraBold 800</span><div class="hl">Build a resume that <em>gets noticed.</em></div></div>
  <div class="row"><span class="lbl">Eyebrow · Bold 700</span><div class="eb">ATS Checker</div></div>
  <div class="row"><span class="lbl">Body · Medium 500</span><div class="tx">Paste the job description. dawn shows what matches, what's missing, and why.</div></div>
  <div class="row"><span class="lbl">Button · Bold 700</span><div><span class="pill">Start building</span></div></div>
  <div class="abc">Aa Bb Cc 0123456789</div>
</div>`;

const body = sections.map((s) => {
  let html = markdown(s);
  if (/^## 2\./.test(s)) html = html.replace("</p>", `</p>${logoPanel}`);
  if (/^## 4\./.test(s)) html += typePanel;
  if (/^## 5\./.test(s)) html = html.replace(/(?=<h3>Social images)/, appPanel).replace(/(?=<h3>Everywhere)/, stylePanel);
  // Parts with a picture and a table start on their own page, so they stay together.
  html = html.replace(/<h3>(?=Dee, the mascot|On social images|Social images)/g, '<h3 class="new-page">');
  html = `<section class="page">${html}</section>`;
  return /^## 8\./.test(s) ? html + kitPage : html;
}).join("\n");

const contents = sections.map((s) => s.match(/^## (.*)$/m)[1]).map((t) => {
  const [, n, name] = t.match(/^(\d+)\.\s*(.*)$/);
  return `<li><span class="n">${n.padStart(2, "0")}</span>${name}</li>`;
}).join("");

const css = `
${fontFaces}
@page{size:A4;margin:22mm 20mm 20mm}
@page:first{margin:0}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:Inter,sans-serif;font-size:10pt;line-height:1.55;color:#1E293B}
.cover{height:297mm;width:210mm;position:relative;overflow:hidden;color:#F1F5F9;page-break-after:always;
  background:radial-gradient(120% 70% at 50% 118%, rgba(0,240,212,.32) 0%, rgba(0,188,232,.12) 40%, rgba(11,18,32,0) 68%),linear-gradient(180deg,#0B1220,#0F172A)}
.cover .in{position:absolute;inset:26mm 22mm 24mm;display:flex;flex-direction:column}
.cover img.logo{width:78mm}
.cover .eyebrow{margin-top:auto;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#5DEAD5;font-size:10pt}
.cover h1{font-size:46pt;font-weight:800;letter-spacing:-.03em;line-height:1.02;margin:5mm 0 6mm}
.cover h1 em,.grad{font-style:normal;background:linear-gradient(90deg,#00F0D4,#00BCE8);-webkit-background-clip:text;color:transparent}
.cover .sub{color:#94A3B8;font-size:13pt;font-weight:500;max-width:130mm}
.cover ol{list-style:none;padding:0;margin:16mm 0 0;columns:2;column-gap:10mm;font-size:10.5pt;color:#CBD5E1}
.cover ol li{padding:2mm 0;border-top:1px solid rgba(148,163,184,.25);break-inside:avoid}
.cover ol .n{color:#5DEAD5;font-weight:700;margin-right:4mm}
.cover .horizon{position:absolute;left:0;right:0;bottom:30mm;height:2px;background:linear-gradient(90deg,transparent,#00F0D4 30%,#00BCE8 70%,transparent);opacity:.6}
.cover .foot{margin-top:18mm;font-size:9pt;color:#64748B}
.page{page-break-before:always}
.page.kit{page-break-before:always}
h2{font-size:24pt;font-weight:800;letter-spacing:-.02em;line-height:1.1;color:#0F172A;margin:0 0 6mm;padding-bottom:4mm;border-bottom:2px solid transparent;
  border-image:linear-gradient(90deg,#00F0D4,#00BCE8,transparent) 1}
h3{font-size:12.5pt;font-weight:700;color:#0F172A;margin:7mm 0 2.5mm;break-after:avoid}
.new-page{break-before:page;margin-top:0}
h4{font-size:11pt;margin:5mm 0 2mm}
p{margin:0 0 3mm}
p:has(+ blockquote){break-after:avoid}
strong{font-weight:700;color:#0F172A}
.ref{color:#137169;font-weight:600}
a{color:#137169;text-decoration:none;font-weight:600}
code{font-family:Consolas,monospace;font-size:8.8pt;background:#F1F5F9;border:1px solid #E2E8F0;border-radius:4px;padding:0 1.2mm}
pre{background:#0F172A;color:#E2E8F0;border-radius:8px;padding:4mm 5mm;margin:0 0 4mm;break-inside:avoid}
pre code{background:none;border:0;padding:0;color:inherit;font-size:9pt}
table{width:100%;border-collapse:collapse;margin:1mm 0 5mm;font-size:9.2pt;break-inside:auto}
tr{break-inside:avoid}
th{text-align:left;font-weight:700;color:#0F172A;background:#F1F5F9;padding:2.2mm 3mm;border-bottom:1.5px solid #CBD5E1}
td{padding:2.2mm 3mm;border-bottom:1px solid #E2E8F0;vertical-align:top}
.swatch{display:inline-block;width:11mm;height:11mm;border-radius:6px;border:1px solid rgba(15,23,42,.12);vertical-align:middle}
ul,ol{margin:0 0 4mm;padding-left:6mm}
li{margin:0 0 1.5mm}
ul.tasks{list-style:none;padding-left:0}
ul.tasks li{display:flex;gap:3mm;align-items:flex-start;padding:2mm 0;border-bottom:1px solid #E2E8F0}
.box{flex:none;width:4mm;height:4mm;margin-top:.6mm;border:1.5px solid #137169;border-radius:3px}
blockquote{margin:0 0 4mm;padding:3.5mm 5mm;background:#F0FDFA;border-left:3px solid #00BCE8;border-radius:0 8px 8px 0;break-inside:avoid;color:#0F172A}
blockquote p:last-child{margin:0}
.kit p{color:#475569}
.kit figure{margin:0;break-inside:avoid}
.kit img{width:100%;display:block;border-radius:6px;box-shadow:0 1px 3px rgba(15,23,42,.25)}
.kit figcaption{font-size:8.5pt;font-weight:600;color:#0F172A;margin-top:1.5mm}
.kit figcaption span{color:#64748B;font-weight:500;margin-left:1.5mm}
.kit .row{display:grid;gap:5mm;margin-bottom:5mm}
.kit .r1{grid-template-columns:1fr 1.9fr;align-items:end}
.kit .r3{grid-template-columns:1fr 1fr .7fr;align-items:end}
.panel{border-radius:10px;margin:2mm 0 6mm;color:#F1F5F9;position:relative;overflow:hidden;break-inside:avoid;
  background:radial-gradient(120% 90% at 50% 130%, rgba(0,240,212,.28), rgba(11,18,32,0) 60%),linear-gradient(180deg,#0B1220,#0F172A)}
.logo-panel{display:flex;align-items:center;justify-content:space-around;padding:9mm 6mm}
.logo-panel>div{display:flex;flex-direction:column;align-items:center;gap:3mm}
.logo-panel span{font-size:8pt;color:#94A3B8;font-weight:600}
.type-panel{padding:9mm 10mm;margin-top:6mm}
.type-panel .row{display:grid;grid-template-columns:38mm 1fr;align-items:center;gap:5mm;padding:4mm 0;border-bottom:1px solid rgba(148,163,184,.18)}
.type-panel .lbl{font-size:8pt;color:#64748B;font-weight:600}
.type-panel .hl{font-size:22pt;font-weight:800;letter-spacing:-.03em;line-height:1.08}
.type-panel .hl em{font-style:normal;background:linear-gradient(90deg,#00F0D4,#00BCE8);-webkit-background-clip:text;color:transparent}
.type-panel .eb{font-size:9pt;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#5DEAD5}
.type-panel .tx{color:#94A3B8;font-size:11pt;font-weight:500}
.type-panel .pill{display:inline-block;border-radius:999px;padding:2.5mm 6mm;font-weight:700;color:#0F172A;background:linear-gradient(90deg,#00F0D4,#00BCE8)}
.type-panel .abc{font-size:30pt;font-weight:800;letter-spacing:-.02em;color:#334155;margin-top:5mm}
.style-panel{padding:10mm 10mm 14mm;margin-top:6mm}
.style-panel .eb{font-size:8.5pt;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#5DEAD5}
.style-panel .hl{font-size:24pt;font-weight:800;letter-spacing:-.03em;line-height:1.08;margin:3mm 0}
.style-panel .hl em{font-style:normal;background:linear-gradient(90deg,#00F0D4,#00BCE8);-webkit-background-clip:text;color:transparent}
.style-panel .tx{color:#94A3B8;font-size:10pt;font-weight:500}
.style-panel .cards{display:flex;gap:4mm;align-items:center;margin-top:7mm}
.style-panel .card{background:#1E293B;border:1px solid #334155;border-radius:14px;padding:4mm 5mm;display:flex;flex-direction:column;gap:1mm}
.style-panel .card b{color:#F1F5F9}
.style-panel .card span{color:#94A3B8;font-size:8.5pt}
.style-panel .pill{margin-left:auto;border-radius:999px;padding:3mm 6mm;font-weight:700;color:#0F172A;background:linear-gradient(90deg,#00F0D4,#00BCE8)}
.style-panel .hz{position:absolute;left:0;right:0;bottom:6mm;height:2px;background:linear-gradient(90deg,transparent,#00F0D4 30%,#00BCE8 70%,transparent);opacity:.6}
.app-panel{display:grid;grid-template-columns:1fr 1fr;margin:3mm 0 6mm;border:1px solid #CBD5E1;font-family:Archivo,sans-serif;break-inside:avoid}
.app-panel>div{padding:7mm}
.app-panel .light{background:#fff;color:#0F172A;--panel:#E9EFF3;--soft:#475569;--main:#137169;--on:#fff;--line:#0F172A;--link:#137169}
.app-panel .dark{background:#0B1220;color:#F1F5F9;--panel:#1E293B;--soft:#94A3B8;--main:#5DEAD5;--on:#0F172A;--line:#64748B;--link:#5DEAD5}
.app-panel .t{font-size:14pt;font-weight:600;font-stretch:106%;padding-bottom:2mm;border-bottom:1px solid currentColor}
.app-panel .box{all:unset;display:block;background:var(--panel);padding:4mm 5mm;margin:4mm 0}
.app-panel b{display:block;font-weight:600}
.app-panel span{color:var(--soft);font-size:9pt}
.app-panel .box div{margin-top:3mm}
.app-panel i{display:inline-block;font-style:normal;font-weight:600;font-size:9pt;border-radius:6px;padding:2mm 4mm;margin-right:2mm;border:1px solid var(--line)}
.app-panel i.main{background:var(--main);border-color:var(--main);color:var(--on)}
.app-panel u{color:var(--link);font-weight:600;font-size:9.5pt;text-underline-offset:3px}
p>img{display:block;width:100%;margin:2mm 0 4mm;break-inside:avoid}
.kit .col{display:grid;grid-template-columns:1fr 1fr;gap:5mm;margin-bottom:5mm}
.kit .col figure:first-child{grid-column:1/3}
`;

const html = `<!doctype html><html><head><meta charset="utf-8"><title>dawn brand identity</title><style>${css}</style></head><body>
<div class="cover"><div class="horizon"></div><div class="in">
  <img class="logo" src="${logo}">
  <div class="eyebrow">Brand identity guide</div>
  <h1>A fresh start for your <em>job search.</em></h1>
  <div class="sub">How dawn looks, sounds, and shows up on social media: logo, color, type, voice, messaging, and a ready-to-post kit.</div>
  <ol>${contents}</ol>
  <div class="foot">Edition ${new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</div>
</div></div>
${body}
</body></html>`;

(async () => {
  const tmp = path.join(os.tmpdir(), "dawn-brand-guide.html");
  fs.writeFileSync(tmp, html);
  const browser = await puppeteer.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    args: ["--allow-file-access-from-files"],
  });
  const page = await browser.newPage();
  await page.goto(fileUrl(tmp), { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);
  const out = path.join(here, "dawn-brand-guide.pdf");
  await page.pdf({
    path: out,
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;font-family:Segoe UI,sans-serif;font-size:7.5pt;color:#94A3B8;padding:0 20mm;display:flex;justify-content:space-between">
      <span>dawn · Brand identity guide</span><span class="pageNumber"></span></div>`,
  });
  await browser.close();
  console.log("wrote", out);
})();
