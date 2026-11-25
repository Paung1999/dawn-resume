import type { AiKeywordBullets } from "../../services/ai/types";
import type { ResumeContent } from "../resumeBuilder/schema";
import { groundBulletRewrite } from "./grounding";

export type TailorKeyword = { term: string; importance: "required" | "general" | "preferred" };

export type BulletSuggestion = {
  keyword: string;
  experienceId: string;
  bulletIndex: number;
  original: string;
  text: string;
};

const MAX_KEYWORDS = 30;
const MAX_AI_KEYWORDS = 15;
const MAX_AI_BULLETS = 40;
const MAX_SUGGESTIONS_PER_KEYWORD = 3;

type AnalysisKeywords = {
  aiMetadataJson: unknown;
  matchedKeywordsJson: unknown;
  missingKeywordsJson: unknown;
};

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/**
 * The keywords a tailored copy could add, required ones first. Uses the importance saved by scoring
 * v2 and the AI's missing list; leaves out anything the check found or the resume's skills already list.
 */
export function missingKeywordsFor(analysis: AnalysisKeywords, content: ResumeContent): TailorKeyword[] {
  const matched = new Set(stringList(analysis.matchedKeywordsJson).map((term) => term.toLowerCase()));
  const listedSkills = new Set(content.skills.flatMap((group) => group.items).map((item) => item.toLowerCase()));
  const importance = new Map<string, TailorKeyword["importance"]>();
  const ordered: TailorKeyword[] = [];
  const seen = new Set<string>();

  const metadata = analysis.aiMetadataJson as { keywordImportance?: unknown } | null;
  const saved = Array.isArray(metadata?.keywordImportance) ? metadata!.keywordImportance as Array<Record<string, unknown>> : [];
  for (const entry of saved) {
    if (typeof entry.term !== "string") continue;
    const level = entry.importance === "required" || entry.importance === "preferred" ? entry.importance : "general";
    importance.set(entry.term.toLowerCase(), level);
    if (entry.matched === false) ordered.push({ term: entry.term, importance: level });
  }
  for (const term of stringList(analysis.missingKeywordsJson)) {
    ordered.push({ term, importance: importance.get(term.toLowerCase()) ?? "general" });
  }

  const rank = { required: 0, general: 1, preferred: 2 };
  return ordered
    .filter((keyword) => {
      const key = keyword.term.toLowerCase();
      if (seen.has(key) || matched.has(key) || listedSkills.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((left, right) => rank[left.importance] - rank[right.importance])
    .slice(0, MAX_KEYWORDS);
}

/** The bullets the AI may reword, each with a reference back to its job and position. */
export function bulletsFor(content: ResumeContent) {
  return content.experience
    .flatMap((entry) => (entry.bullets ?? []).map((text, index) => ({ ref: `${entry.id}:${index}`, experienceId: entry.id, bulletIndex: index, text })))
    .filter((bullet) => bullet.text.trim())
    .slice(0, MAX_AI_BULLETS);
}

export function aiKeywordsFor(keywords: TailorKeyword[]) {
  return keywords.slice(0, MAX_AI_KEYWORDS).map((keyword) => keyword.term);
}

/** Keeps only AI rewordings that point at a real bullet, use a requested keyword, and pass grounding. */
export function groundBulletSuggestions(ai: AiKeywordBullets, keywords: string[], bullets: ReturnType<typeof bulletsFor>): BulletSuggestion[] {
  const byRef = new Map(bullets.map((bullet) => [bullet.ref, bullet]));
  const requested = new Map(keywords.map((keyword) => [keyword.toLowerCase(), keyword]));
  const perKeyword = new Map<string, number>();
  const seen = new Set<string>();
  const suggestions: BulletSuggestion[] = [];

  for (const suggestion of ai.suggestions) {
    const bullet = suggestion.ref ? byRef.get(suggestion.ref) : undefined;
    const keyword = suggestion.keyword ? requested.get(suggestion.keyword.toLowerCase()) : undefined;
    if (!bullet || !keyword) continue;
    const key = `${bullet.ref}|${keyword.toLowerCase()}`;
    if (seen.has(key) || (perKeyword.get(keyword) ?? 0) >= MAX_SUGGESTIONS_PER_KEYWORD) continue;
    const text = groundBulletRewrite(bullet.text, suggestion.text, keyword);
    if (!text) continue;
    seen.add(key);
    perKeyword.set(keyword, (perKeyword.get(keyword) ?? 0) + 1);
    suggestions.push({ keyword, experienceId: bullet.experienceId, bulletIndex: bullet.bulletIndex, original: bullet.text, text });
  }
  return suggestions;
}
