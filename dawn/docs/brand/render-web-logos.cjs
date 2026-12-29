// Makes the small logos the web app shows, from the full-size ones in web/public.
// Usage (from the project root): node docs/brand/render-web-logos.cjs
// Rerun it whenever a full-size logo changes.
const path = require("path");
const root = process.argv[2] || path.resolve(__dirname, "../..");
const puppeteer = require(path.join(root, "api/node_modules/puppeteer"));

// The app shows the logo up to 120px wide, so this stays sharp on 3x screens.
const WIDTH = 360;
const logos = [
  { from: "dawn-logo-transparent.png", to: "dawn-logo-on-dark.webp" },
  { from: "dawn-logo-light.png", to: "dawn-logo-on-light.webp" }
];

(async () => {
  const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
  const page = await browser.newPage();
  for (const logo of logos) {
    const image = require("fs").readFileSync(path.join(root, "web/public", logo.from)).toString("base64");
    await page.setContent(`<style>*{margin:0}img{display:block;width:${WIDTH}px}</style><img src="data:image/png;base64,${image}">`, { waitUntil: "load" });
    const out = path.join(root, "web/src/assets", logo.to);
    const height = await page.$eval("img", (element) => Math.round(element.getBoundingClientRect().height));
    await page.setViewport({ width: WIDTH, height, deviceScaleFactor: 1 });
    await page.screenshot({ path: out, type: "webp", quality: 90, omitBackground: true });
    console.log(`wrote ${logo.to} (${WIDTH}x${height}, ${require("fs").statSync(out).size} bytes)`);
  }
  await browser.close();
})();
