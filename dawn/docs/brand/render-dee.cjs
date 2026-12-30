// Draws all of Dee's poses into docs/brand/assets/dee-poses.svg, from the app's own component.
// Usage (from the project root): node docs/brand/render-dee.cjs
// Rerun after editing web/src/components/dee.tsx.
const path = require("path");
const fs = require("fs");
const web = path.resolve(__dirname, "../../web");
const esbuild = require(path.join(web, "node_modules/esbuild"));

const POSES = ["hello", "goodbye", "reading", "found", "missing", "edit", "crow", "sleep"];
const [WIDTH, HEIGHT, LABEL, GAP, COLUMNS] = [225, 210, 44, 40, 4];

const sheet = `
  import { renderToStaticMarkup } from "react-dom/server";
  import { Dee } from "@/components/dee";
  // Drawn together, so every pose gets its own ids for its gradient.
  export default renderToStaticMarkup(<>{${JSON.stringify(POSES)}.map((pose) => <Dee key={pose} pose={pose} />)}</>);`;
const { outputFiles } = esbuild.buildSync({
  stdin: { contents: sheet, resolveDir: web, loader: "tsx" },
  bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", alias: { "@": path.join(web, "src") }, logLevel: "error"
});
const built = { exports: {} };
new Function("module", "exports", "require", outputFiles[0].text)(built, built.exports, require);

const drawings = built.exports.default.match(/<svg[\s\S]*?<\/svg>/g);
const place = (drawing, index) => {
  const x = GAP + (index % COLUMNS) * (WIDTH + GAP);
  const y = GAP + Math.floor(index / COLUMNS) * (HEIGHT + LABEL + GAP);
  const name = POSES[index][0].toUpperCase() + POSES[index].slice(1);
  // The sleeping Z's get their color from the app's stylesheet, which isn't here.
  const dee = drawing.replace(/<svg /, `<svg x="${x}" y="${y}" width="${WIDTH}" height="${HEIGHT}" `).replace(/class="stroke-cyan-700[^"]*"/, 'stroke="#0e7490"').replace(/ (class|aria-hidden|data-pose)="[^"]*"/g, "");
  return `${dee}\n<text x="${x + WIDTH / 2}" y="${y + HEIGHT + 32}">${name}</text>`;
};
const width = GAP + COLUMNS * (WIDTH + GAP);
const height = GAP + (POSES.length / COLUMNS) * (HEIGHT + LABEL + GAP);
const out = path.join(__dirname, "assets/dee-poses.svg");
fs.writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="600" text-anchor="middle" fill="#0F172A">
<rect width="${width}" height="${height}" fill="#E9EFF3"/>
${drawings.map(place).join("\n")}
</svg>
`);
console.log("wrote", out);
