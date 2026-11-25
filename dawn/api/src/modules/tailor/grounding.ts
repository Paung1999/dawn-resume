/**
 * Checks an AI rewording of a resume bullet before dawn shows it. The rewording must use the job's
 * keyword and must not add facts: no numbers, and no capitalized names (tools, employers, clients)
 * that are not already in the original bullet or the keyword itself.
 */

const MAX_BULLET_LENGTH = 1200;

function sameText(left: string, right: string) {
  const squash = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return squash(left) === squash(right);
}

function numbersIn(value: string) {
  return value.match(/\d+(?:[.,]\d+)*/g) ?? [];
}

/** Returns the cleaned-up rewording when it passes every check, otherwise null. */
export function groundBulletRewrite(original: string, rewritten: string | null | undefined, keyword: string): string | null {
  const text = rewritten?.replace(/\s+/g, " ").trim();
  if (!text || text.length > MAX_BULLET_LENGTH || sameText(text, original)) return null;

  const lowerText = text.toLowerCase();
  const lowerKeyword = keyword.toLowerCase().trim();
  if (!lowerKeyword || !lowerText.includes(lowerKeyword)) return null;

  // Every number must already be in the original ("40", "3.5", "2,000").
  const originalNumbers = new Set(numbersIn(original));
  if (numbersIn(text).some((number) => !originalNumbers.has(number))) return null;
  // A new percent or currency sign would turn a duty into an unbacked result.
  if ((text.match(/[%$€£]/g) ?? []).some((symbol) => !original.includes(symbol))) return null;

  // Capitalized words after the first must come from the original bullet or the keyword.
  const lowerOriginal = original.toLowerCase();
  // Trim surrounding punctuation but keep inner dots and symbols ("Node.js", "C#").
  const words = text.split(/\s+/).slice(1).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, ""));
  for (const word of words) {
    if (!/^\p{Lu}/u.test(word)) continue;
    const lowerWord = word.toLowerCase();
    if (!lowerOriginal.includes(lowerWord) && !lowerKeyword.includes(lowerWord)) return null;
  }
  return text;
}
