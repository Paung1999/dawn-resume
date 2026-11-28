/**
 * Puts the text of a PDF page in reading order.
 *
 * pdf-parse returns text in the order the file draws it. Resumes made in design tools often draw
 * section headings first and the name last, so that order can put the name and email under Skills.
 * This module reorders the text by where it sits on the page:
 *
 * 1. The page is cut into blocks (recursive XY-cut): at the widest horizontal gap between rows, or
 *    at a wide vertical gutter between two columns, which are then read one after the other.
 * 2. Text in each block is grouped into lines, sorted left to right.
 * 3. Lines that only wrapped because they reached the right margin are joined again, so a bullet or
 *    a paragraph that spans two lines becomes one line, like it is in a DOCX file.
 */

export type PdfTextItem = {
  text: string;
  /** Left edge and baseline, in PDF points (y grows upward). */
  x: number;
  y: number;
  width: number;
  /** Font size in points. */
  size: number;
  font: string;
};

/** A column of text. `margin` is where its lines wrap; Infinity when that is unknown. */
type Column = { left: number; right: number; margin: number };

type Line = {
  items: PdfTextItem[];
  y: number;
  column: Column;
};

/** A gutter narrower than this is spacing inside a line or between a label and its value. */
const MIN_COLUMN_GAP = 12;
/** Each side of a column split needs this many rows; a short label table beside its values has fewer. */
const MIN_COLUMN_ROWS = 6;

const right = (item: PdfTextItem) => item.x + item.width;
/** Approximate glyph box: descenders below the baseline, capitals above it. */
const bottom = (item: PdfTextItem) => item.y - item.size * 0.2;
const top = (item: PdfTextItem) => item.y + item.size * 0.8;

/** Groups items by baseline into rows. Used to measure the two sides of a gutter. */
function rowsOf(items: PdfTextItem[]) {
  const rows: Array<{ y: number; size: number }> = [];
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    if (!rows.some((row) => Math.abs(row.y - item.y) <= Math.min(row.size, item.size) * 0.3)) rows.push({ y: item.y, size: item.size });
  }
  return rows;
}

/**
 * Two sides of a gutter are a table rather than two columns when nearly every row on the side with
 * fewer rows shares its baseline with a row on the other side: dates next to job titles, labels
 * next to values ("Frontend  React, Vite"), or a grid of skills. Those are read row by row. The
 * lines of a sidebar only line up with the main column now and then.
 */
function isTable(left: PdfTextItem[], rightSide: PdfTextItem[]) {
  const [few, many] = rowsOf(left).length <= rowsOf(rightSide).length ? [rowsOf(left), rowsOf(rightSide)] : [rowsOf(rightSide), rowsOf(left)];
  const sameBaseline = few.filter((row) => many.some((other) => Math.abs(other.y - row.y) <= Math.min(row.size, other.size) * 0.15)).length / few.length;
  return sameBaseline >= 0.8;
}

/** Splits a block into a left and a right column at a wide gutter, when it holds two columns. */
function splitColumns(items: PdfTextItem[]): [PdfTextItem[], PdfTextItem[]] | null {
  const spans = [...items].sort((a, b) => a.x - b.x);
  const gaps: Array<{ start: number; end: number }> = [];
  let reach = right(spans[0]);
  for (const item of spans.slice(1)) {
    if (item.x > reach) gaps.push({ start: reach, end: item.x });
    reach = Math.max(reach, right(item));
  }
  for (const gap of gaps.filter((candidate) => candidate.end - candidate.start >= MIN_COLUMN_GAP).sort((a, b) => (b.end - b.start) - (a.end - a.start))) {
    const left = items.filter((item) => right(item) <= gap.start);
    const rightSide = items.filter((item) => item.x >= gap.end);
    if (rowsOf(left).length < MIN_COLUMN_ROWS || rowsOf(rightSide).length < MIN_COLUMN_ROWS) continue;
    if (isTable(left, rightSide)) continue;
    return [left, rightSide];
  }
  return null;
}

/** Splits a block at the widest horizontal gap between its rows; null when no gap is left. */
function splitRows(items: PdfTextItem[]): [PdfTextItem[], PdfTextItem[]] | null {
  const sorted = [...items].sort((a, b) => top(b) - top(a));
  let reach = bottom(sorted[0]);
  let widest: { at: number; size: number } | null = null;
  for (const item of sorted.slice(1)) {
    const gap = reach - top(item);
    if (gap > 0.5 && (!widest || gap > widest.size)) widest = { at: (reach + top(item)) / 2, size: gap };
    reach = Math.min(reach, bottom(item));
  }
  if (!widest) return null;
  const cut = widest.at;
  return [items.filter((item) => bottom(item) >= cut), items.filter((item) => bottom(item) < cut)];
}

function columnOf(items: PdfTextItem[]): Column {
  const column = { left: Math.min(...items.map((item) => item.x)), right: Math.max(...items.map(right)) };
  return { ...column, margin: column.right };
}

function collides(a: PdfTextItem, b: PdfTextItem) {
  const overlap = Math.min(right(a), right(b)) - Math.max(a.x, b.x);
  return overlap > Math.min(1, a.width, b.width);
}

/**
 * Groups the items of a block with no gaps left into lines. An item joins the line with the nearest
 * baseline when it is close enough and does not overlap that line's text, so a label set a little
 * lower than the value beside it still stays on the value's line.
 */
function buildLines(items: PdfTextItem[], column: Column): Line[] {
  const lines: Line[] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    let best: Line | null = null;
    for (const line of lines) {
      const distance = Math.abs(line.y - item.y);
      const reach = Math.max(item.size, ...line.items.map((other) => other.size)) * 0.8;
      if (distance > reach || line.items.some((other) => collides(other, item))) continue;
      if (!best || distance < Math.abs(best.y - item.y)) best = line;
    }
    if (best) best.items.push(item);
    else lines.push({ items: [item], y: item.y, column });
  }
  for (const line of lines) line.items.sort((a, b) => a.x - b.x);
  return lines.sort((a, b) => b.y - a.y);
}

function cut(items: PdfTextItem[], column: Column, out: Line[]) {
  if (!items.length) return;
  const columns = splitColumns(items);
  if (columns) {
    for (const side of columns) cut(side, columnOf(side), out);
    return;
  }
  const rows = splitRows(items);
  if (rows) {
    for (const part of rows) cut(part, column, out);
    return;
  }
  out.push(...buildLines(items, column));
}

/** A gap wider than this inside a line separates parts of it, like a label and its value. */
const isWideGap = (gap: number, size: number) => gap > size * 2;

const BULLET_CHARS = "•▪●◦■□►‣∙·➢➤❖◆♦✓✔";
const BULLET_START = new RegExp(`^\\s*(?:[${BULLET_CHARS}*]|[-–—]\\s)`);
const BULLET_PREFIX = new RegExp(`^\\s*[${BULLET_CHARS}*–—-]\\s*`);

/**
 * Where the text parts of a line start: its first item, any item after a wide gap, and the text
 * after a leading bullet, where the bullet's wrapped lines line up.
 */
function segmentStarts(line: Line) {
  const starts = line.items.filter((item, index) => index === 0 || isWideGap(item.x - right(line.items[index - 1]), item.size)).map((item) => item.x);
  const [first, second] = line.items;
  const bullet = first.text.match(BULLET_PREFIX)?.[0];
  if (bullet && BULLET_START.test(first.text)) {
    if (bullet.length < first.text.length) starts.push(first.x + first.width * (bullet.length / first.text.length));
    else if (second) starts.push(second.x);
  }
  return starts.sort((a, b) => a - b);
}

function lineText(line: Line) {
  let text = "";
  line.items.forEach((item, index) => {
    if (index > 0) {
      const gap = item.x - right(line.items[index - 1]);
      // Three spaces mark a wide gap so later readers can still tell the parts apart.
      if (isWideGap(gap, item.size)) text = text.trimEnd() + "   ";
      else if (gap > item.size * 0.15 && !text.endsWith(" ")) text += " ";
    }
    text += item.text;
  });
  return text.trim();
}

const fontKey = (item: PdfTextItem) => `${item.font}|${item.size.toFixed(1)}`;

/**
 * The tightest spacing between consecutive lines of each font: the spacing of wrapped lines.
 * Paragraphs and bullets are usually set further apart than that.
 */
function lineSpacingByFont(lines: Line[]) {
  const spacing = new Map<string, number>();
  lines.slice(1).forEach((line, index) => {
    const above = lines[index];
    const last = above.items[above.items.length - 1];
    const first = line.items[0];
    const distance = above.y - line.y;
    if (above.column !== line.column || fontKey(last) !== fontKey(first) || distance <= 0) return;
    spacing.set(fontKey(first), Math.min(spacing.get(fontKey(first)) ?? Infinity, distance));
  });
  return spacing;
}

/**
 * True when line `b` continues line `a`: same font, the font's usual line spacing, starting where
 * `a`'s text starts, and `a` only ended because `b`'s first word would not fit before the margin.
 */
function continues(a: Line, b: Line, spacingByFont: Map<string, number>) {
  if (a.column !== b.column) return false;
  const last = a.items[a.items.length - 1];
  const first = b.items[0];
  if (fontKey(last) !== fontKey(first)) return false;
  if (BULLET_START.test(first.text)) return false;
  const spacing = a.y - b.y;
  const usual = spacingByFont.get(fontKey(first)) ?? spacing;
  if (spacing <= 0 || spacing > usual * 1.15 + 0.5 || spacing > first.size * 2.5) return false;
  if (!segmentStarts(a).some((start) => first.x >= start - 2 && first.x <= start + first.size * 1.5)) return false;

  // A short last part after a wide gap is a right-aligned date or location, not wrapped text.
  const starts = segmentStarts(a);
  const lastPart = right(last) - starts[starts.length - 1];
  if (starts.length > 1 && lastPart < (a.column.right - a.column.left) * 0.35) return false;

  const word = first.text.match(/^\S+/)?.[0] ?? "";
  const wordWidth = first.text.length ? first.width * (word.length / first.text.length) : 0;
  return right(last) + first.size * 0.25 + wordWidth > a.column.margin - 1;
}

/** Joins wrapped lines so each paragraph or bullet is one line. */
function reflow(lines: Line[]) {
  const spacingByFont = lineSpacingByFont(lines);
  const texts: string[] = [];
  let previous: Line | null = null;
  for (const line of lines) {
    const text = lineText(line);
    if (!text) continue;
    // A finished sentence followed by a capital is kept apart: two bullets set as close as wrapped
    // lines look the same on the page, and joining them would make one bullet out of two.
    const startsNewSentence = /[.!?]["')\]]?$/.test(texts[texts.length - 1] ?? "") && /^\p{Lu}/u.test(text);
    if (previous && !startsNewSentence && continues(previous, line, spacingByFont)) {
      const joined = texts[texts.length - 1];
      // "out-of-" + "stock" was one word split at its hyphen.
      texts[texts.length - 1] = /\p{L}-$/u.test(joined) && /^\p{Ll}/u.test(text) ? joined + text : `${joined} ${text}`;
    } else {
      texts.push(text);
    }
    previous = line;
  }
  return texts;
}

// Word and other tools often draw list bullets with Symbol or Wingdings glyphs from Unicode's
// private use area; turn the common ones into "•" so the bullet is recognised.
const PRIVATE_USE_BULLETS = /[]/g;

/**
 * Design templates spread out the letters of names and headings: "K y a w   Z a y". When the wider
 * gaps between words are kept, the letters can be joined back into words: "Kyaw Zay".
 */
function joinSpacedLetters(text: string) {
  const tokens = text.split(/\s+/);
  if (tokens.length < 4 || !tokens.every((token) => /^\p{L}$/u.test(token)) || !/\S\s{2,}\S/.test(text)) return text;
  return text.split(/\s{2,}/).map((word) => word.replace(/\s+/g, "")).join(" ");
}

/**
 * The right margin of single-column text. The widest line can be a table that runs past the margin,
 * and a page with only short lines (the end of a resume) has none that reaches it, so the margin is
 * taken as the mirror of the left margin unless several lines clearly run further right.
 */
function rightMargin(lines: Line[], column: Column, page?: { left: number; right: number }) {
  if (!page) return column.right;
  const mirrored = page.left + page.right - column.left;
  if (mirrored <= column.left) return column.right;
  const beyond = lines.filter((line) => line.column === column && right(line.items[line.items.length - 1]) > mirrored + 2);
  return beyond.length >= 3 ? Math.max(...beyond.map((line) => right(line.items[line.items.length - 1]))) : mirrored;
}

/**
 * The right margin of a column found beside another. Its widest line always looks full, so its
 * right edge only counts as a margin when at least two lines reach it; otherwise nothing is joined.
 */
function sideColumnMargin(lines: Line[], column: Column) {
  const reach = column.right - (column.right - column.left) * 0.03;
  const full = lines.filter((line) => line.column === column && right(line.items[line.items.length - 1]) >= reach).length;
  return full >= 2 ? column.right : Infinity;
}

/**
 * Orders a page's text items for reading and returns the page text, one line per paragraph.
 * `page` is the page's horizontal extent, used to find the right margin.
 */
export function layoutPageText(items: PdfTextItem[], page?: { left: number; right: number }) {
  const usable = items
    .filter((item) => item.text.trim() && Number.isFinite(item.x) && Number.isFinite(item.y) && item.size > 0)
    .map((item) => {
      // Spaces around the text would hide where it starts and ends, so drop them and move its edges.
      const lead = item.text.length - item.text.trimStart().length;
      const trail = item.text.length - item.text.trimEnd().length;
      const space = item.size * 0.25;
      return {
        ...item,
        x: item.x + lead * space,
        width: Math.max(0, item.width - (lead + trail) * space),
        text: joinSpacedLetters(item.text.trim()).replace(PRIVATE_USE_BULLETS, "•").replace(/\s+/g, " ")
      };
    });
  if (!usable.length) return "";
  const lines: Line[] = [];
  const pageColumn = columnOf(usable);
  cut(usable, pageColumn, lines);
  pageColumn.margin = rightMargin(lines, pageColumn, page);
  for (const column of new Set(lines.map((line) => line.column))) {
    if (column !== pageColumn) column.margin = sideColumnMargin(lines, column);
  }
  return reflow(lines).join("\n");
}

type PdfJsTextItem = { str: string; transform: number[]; width: number; fontName?: string };
type PdfJsPage = {
  view?: number[];
  getTextContent: (options: Record<string, boolean>) => Promise<{ items: PdfJsTextItem[] }>;
};

/** Text in the order the PDF draws it: what pdf-parse returns by default. */
function streamOrderText(items: PdfJsTextItem[]) {
  let text = "";
  let lastY: number | undefined;
  for (const item of items) {
    text += lastY === undefined || lastY === item.transform[5] ? item.str : `\n${item.str}`;
    lastY = item.transform[5];
  }
  return text;
}

/** pdf-parse `pagerender` callback that returns each page's text in reading order. */
export async function renderPageInReadingOrder(page: PdfJsPage) {
  const content = await page.getTextContent({ normalizeWhitespace: false, disableCombineTextItems: false });
  const [left, , right] = page.view ?? [];
  const extent = Number.isFinite(left) && Number.isFinite(right) && right > left ? { left, right } : undefined;
  try {
    return layoutPageText(content.items.map((item) => ({
      text: item.str,
      x: item.transform[4],
      y: item.transform[5],
      width: item.width,
      size: Math.hypot(item.transform[2], item.transform[3]) || Math.abs(item.transform[0]) || 10,
      font: item.fontName ?? ""
    })), extent);
  } catch {
    // An unusual page should never stop the upload; fall back to the order the file draws it.
    return streamOrderText(content.items);
  }
}
