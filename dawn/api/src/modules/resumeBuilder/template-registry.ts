// Keep in sync with web/src/lib/template-registry.ts. Keys are saved in resume layouts, so never rename or remove one.
export const builtInTemplateKeys = [
  "classic", "modern", "editorial", "minimal", "signal",
  "atelier", "ledger", "split", "bloom", "timeless",
  "ledger_finance", "modern_left_date", "compact_onepage",
  "executive", "sidebar", "timeline", "bold_header",
  "portrait", "horizon", "studio", "clarity",
  "spotlight", "harbor", "scholar", "engineer",
  "marker", "broadsheet", "salon", "frame"
] as const;
