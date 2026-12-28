export type TextPart = { text: string; place?: number };

/** Splits the resume text into lines, and each line into plain and marked parts. `place` is a position in `places`. */
export function splitByPlaces(text: string, places: Array<{ start: number; end: number }>, highlighted: Set<number>): TextPart[][] {
  const marks = places
    .map((place, position) => ({ ...place, position }))
    .filter(({ position }) => highlighted.has(position))
    .sort((left, right) => left.start - right.start);
  let offset = 0;
  return text.split("\n").map((line) => {
    const start = offset;
    const end = start + line.length;
    offset = end + 1;
    const parts: TextPart[] = [];
    let at = start;
    for (const mark of marks) {
      if (mark.start < at || mark.end > end) continue;
      if (mark.start > at) parts.push({ text: text.slice(at, mark.start) });
      parts.push({ text: text.slice(mark.start, mark.end), place: mark.position });
      at = mark.end;
    }
    if (at < end) parts.push({ text: text.slice(at, end) });
    return parts;
  });
}
