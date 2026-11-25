// Word lists for job-match scoring (scoring v2). Keep entries lowercase.
// Aliases are applied after hyphens become spaces, so write "month end close", not "month-end close".

/** Canonical term → spellings that mean the same thing. The canonical term is what users see. */
export const TERM_ALIASES: Record<string, string[]> = {
  javascript: ["js", "ecmascript"],
  typescript: ["ts"],
  "node.js": ["nodejs", "node js", "node"],
  react: ["reactjs", "react.js"],
  vue: ["vuejs", "vue.js"],
  angular: ["angularjs"],
  postgresql: ["postgres", "psql"],
  kubernetes: ["k8s"],
  aws: ["amazon web services"],
  gcp: ["google cloud platform", "google cloud"],
  azure: ["microsoft azure"],
  "ci/cd": ["cicd", "ci cd"],
  "c#": ["csharp", "c sharp"],
  "machine learning": ["ml"],
  "artificial intelligence": ["ai"],
  "natural language processing": ["nlp"],
  "rest api": ["restful api", "restful apis", "rest apis"],
  excel: ["microsoft excel", "ms excel"],
  "microsoft office": ["ms office"],
  "power bi": ["powerbi"],
  ux: ["user experience"],
  ui: ["user interface"],
  seo: ["search engine optimization", "search engine optimisation"],
  crm: ["customer relationship management"],
  erp: ["enterprise resource planning"],
  ecommerce: ["e commerce"],
  "full stack": ["fullstack"],
  "front end": ["frontend"],
  "back end": ["backend"],
  "unit testing": ["unit tests", "unit test"],
  "test automation": ["automated testing", "automated tests", "automation testing"],
  "accounts payable": ["a/p"],
  "accounts receivable": ["a/r"],
  "general ledger": ["g/l"],
  "profit and loss": ["p&l", "p and l", "pnl"],
  "month end close": ["month end closing"],
  cpa: ["certified public accountant"],
  acca: ["association of chartered certified accountants"],
  gaap: ["generally accepted accounting principles", "us gaap"],
  ifrs: ["international financial reporting standards"],
  kpi: ["key performance indicator", "key performance indicators"]
};

/** Multi-word skills that should be matched as one keyword instead of separate words. */
export const KNOWN_PHRASES = [
  "machine learning", "deep learning", "artificial intelligence", "natural language processing",
  "computer vision", "data analysis", "data analytics", "data visualization", "data science",
  "data engineering", "data modeling", "business intelligence", "power bi", "google analytics",
  "project management", "product management", "program management", "stakeholder management",
  "change management", "risk management", "vendor management", "account management",
  "supply chain", "customer service", "customer success", "unit testing", "test automation",
  "system design", "api design", "rest api", "version control", "cloud computing",
  "computer science", "react native", "spring boot", "ruby on rails", "user research",
  "ux design", "ui design", "product design", "financial reporting", "financial analysis",
  "financial modeling", "financial statements", "general ledger", "accounts payable",
  "accounts receivable", "bank reconciliation", "month end close", "profit and loss",
  "cash flow", "variance analysis", "cost accounting", "management accounting",
  "tax compliance", "tax preparation", "internal audit", "external audit", "internal controls",
  "payroll processing", "microsoft office", "pivot tables", "attention to detail",
  "problem solving", "critical thinking", "time management", "cross functional",
  "public speaking", "content marketing", "digital marketing", "email marketing",
  "social media", "lead generation", "sales pipeline", "continuous integration",
  "full stack", "front end", "back end", "web applications", "web development",
  "mobile development", "software development", "software engineering"
];

/** Single-word skills, used to judge whether a keyword is a skill (for the skills-evidence score). */
export const KNOWN_SKILLS = [
  "javascript", "typescript", "python", "java", "c#", "c++", "golang", "rust", "ruby", "php",
  "swift", "kotlin", "scala", "sql", "nosql", "postgresql", "mysql", "mongodb", "redis",
  "graphql", "react", "angular", "vue", "node.js", "express", "django", "flask", "spring",
  "docker", "kubernetes", "terraform", "aws", "azure", "gcp", "linux", "git", "jenkins",
  "ci/cd", "figma", "sketch", "tableau", "looker", "excel", "sap", "oracle", "quickbooks",
  "xero", "netsuite", "salesforce", "hubspot", "jira", "confluence", "seo", "crm", "erp",
  "gaap", "ifrs", "cpa", "acca", "tax", "audit", "auditing", "payroll", "budgeting",
  "forecasting", "reconciliation", "reconciliations", "bookkeeping", "vlookup", "pandas",
  "numpy", "tensorflow", "pytorch", "spark", "hadoop", "airflow", "snowflake", "dbt",
  "kafka", "html", "css", "sass", "tailwind", "webpack", "jest", "cypress", "playwright",
  "selenium", "agile", "scrum", "kanban", "ux", "ui", "kpi", "ecommerce"
];

/** Keywords shorter than three characters that are still meaningful. */
export const SHORT_TERMS = new Set(["c#", "c++", "ux", "ui", "qa", "hr", "bi", "r&d"]);

/** Words that carry no job-specific meaning on their own. */
export const STOP_WORDS = new Set([
  "a", "about", "above", "across", "after", "again", "all", "also", "am", "an", "and", "any",
  "are", "as", "at", "be", "because", "been", "being", "best", "both", "but", "by", "can",
  "could", "day", "do", "does", "each", "either", "etc", "e.g", "i.e", "every", "for", "from",
  "get", "had", "has", "have", "help", "helping", "her", "here", "his", "how", "if", "in",
  "including", "into", "is", "it", "its", "just", "like", "make", "many", "may", "more",
  "most", "much", "must", "need", "needs", "new", "no", "not", "of", "on", "one", "only",
  "or", "other", "others", "our", "out", "over", "own", "per", "plus", "same", "should",
  "so", "some", "such", "than", "that", "the", "their", "them", "then", "there", "these",
  "they", "this", "those", "through", "to", "too", "under", "until", "up", "upon", "us",
  "use", "used", "using", "very", "via", "want", "was", "way", "we", "well", "were", "what",
  "when", "where", "whether", "which", "while", "who", "whom", "why", "will", "with",
  "within", "without", "would", "you", "your", "yours",
  // Job-posting filler
  "ability", "able", "applicant", "applicants", "apply", "candidate", "candidates",
  "company", "demonstrated", "desired", "desirable", "effective", "effectively", "excellent",
  "experience", "experienced", "familiarity", "familiar", "good", "great", "highly", "ideal",
  "ideally", "include", "includes", "job", "join", "knowledge", "looking", "minimum",
  "opportunity", "position", "preferred", "proficiency", "proficient", "proven", "related",
  "relevant", "required", "requirement", "requirements", "responsibilities", "responsible",
  "role", "seeking", "skill", "skills", "solid", "strong", "successful", "understanding",
  "work", "working", "year", "years", "bonus", "nice", "least", "equivalent", "etc",
  "ensure", "ensuring", "various", "multiple", "key", "level", "high", "environment",
  "team", "teams", "based", "e", "g", "i",
  // Generic verbs and descriptors that appear in almost every posting
  "build", "building", "builds", "ship", "shipping", "write", "writing", "partner", "partnering",
  "collaborate", "collaborating", "facing", "fast", "growing", "paced", "feature", "features",
  "exciting", "passionate", "dynamic", "world", "class",
  // Duty verbs that describe how work is done, not what the job requires
  "lead", "leading", "manage", "managing", "prepare", "preparing", "support", "supporting",
  "maintain", "maintaining", "assist", "assisting", "perform", "performing", "provide", "providing",
  "handle", "handling", "oversee", "overseeing", "qualification", "qualifications"
]);

/** Verbs that open a strong achievement statement. Past-tense "-ed" verbs are also accepted. */
export const ACTION_VERBS = new Set([
  "built", "created", "designed", "developed", "delivered", "drove", "implemented", "improved",
  "increased", "reduced", "launched", "led", "managed", "optimized", "automated", "coordinated",
  "migrated", "resolved", "shipped", "streamlined", "achieved", "analyzed", "architected",
  "established", "executed", "generated", "grew", "headed", "initiated", "introduced",
  "mentored", "negotiated", "oversaw", "owned", "prepared", "produced", "reconciled",
  "redesigned", "restructured", "saved", "scaled", "secured", "simplified", "spearheaded",
  "trained", "won", "wrote", "cut", "ran", "set", "taught", "audited", "forecasted",
  "build", "create", "design", "develop", "deliver", "drive", "implement", "improve",
  "increase", "reduce", "launch", "lead", "manage", "optimize", "automate", "coordinate",
  "prepare", "reconcile", "analyze", "own", "mentor"
]);

/** Openings that describe duties instead of results. */
export const WEAK_OPENINGS = /^(responsible for|duties (included|include)|tasks (included|include)|worked on|helped|assisted|involved in|participated in|in charge of|tasked with)\b/;
