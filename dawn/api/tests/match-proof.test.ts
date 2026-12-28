import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildMatchProof, MAX_PLACES_PER_TERM, MAX_REQUIREMENT_LENGTH, MAX_REQUIREMENTS } from "../src/services/analysis/proof";
import { runDeterministicScoring } from "../src/services/analysis/scoring";

const resume = [
  "Priya Nair",
  "SUMMARY",
  "Engineer who likes clear systems.",
  "EXPERIENCE",
  "Senior Engineer, Brightwave 2022 - 2024",
  "• Moved settlement jobs to Kafka, cutting reconciliation by 40% for customers",
  "• Shipped scheduling features in TypeScript and HTML5 for customers",
  "SKILLS",
  "TypeScript, Kafka, Postgres"
].join("\n");

const proofOf = (job: string, text = resume) => {
  const proof = buildMatchProof(text, job);
  const linesFor = (term: string) => proof.requirements.flatMap((item) => item.terms).find((item) => item.term === term)!
    .places.map((place) => text.slice(proof.places[place].start, proof.places[place].end));
  return { ...proof, linesFor, statuses: proof.requirements.map((item) => item.status) };
};

describe("match proof", () => {
  it("points to the exact resume lines, with their section and whether they show a number", () => {
    const proof = proofOf("Requirements\n- Kafka\n- TypeScript");

    expect(proof.linesFor("kafka")).toEqual(["Moved settlement jobs to Kafka, cutting reconciliation by 40% for customers", "TypeScript, Kafka, Postgres"]);
    expect(proof.places.map(({ section, hasNumber }) => [section, hasNumber])).toEqual([["experience", true], ["skills", false], ["experience", false]]);
  });

  it("keeps the job's own wording and importance", () => {
    const { requirements } = proofOf("Requirements:\n- Experience with Kafka\nNice to have:\n◾ Terraform");

    expect(requirements).toMatchObject([
      { text: "Experience with Kafka", importance: "required", status: "found" },
      { text: "Terraform", importance: "preferred", status: "missing", terms: [{ term: "terraform", isSkill: true, places: [] }] }
    ]);
  });

  it("finds a skill written another way", () => {
    expect(proofOf("PostgreSQL").linesFor("postgresql")).toEqual(["TypeScript, Kafka, Postgres"]);
  });

  it("finds a two-word skill whose words are apart on one line", () => {
    const proof = proofOf("Requirements\n- Vendor management", "EXPERIENCE\nManagement of every vendor contract in the region");
    expect(proof.statuses).toEqual(["found"]);
  });

  it.each([
    ["Kafka and GraphQL", "partly"],
    ["Python or TypeScript", "found"],
    ["Python, Java, or TypeScript", "found"],
    ["Python and/or TypeScript", "found"],
    ["Message tools such as Kafka and Spark", "found"],
    ["Cloud (e.g. AWS, Azure)", "missing"],
    ["GraphQL and cloud (e.g. AWS, Azure)", "missing"],
    ["Kafka and cloud tools, e.g. AWS or Azure", "partly"],
    ["GraphQL, and Python or TypeScript", "partly"],
    ["GraphQL and languages such as Python or TypeScript", "partly"],
    ["GraphQL, languages such as Python or TypeScript", "partly"],
    ["GraphQL (tools such as Kafka)", "partly"],
    ["Python, tools such as Kafka; also Terraform", "partly"],
    ["UI libraries such as Material UI (MUI), Bootstrap, or similar frameworks", "missing"],
    ["3 years or more of Kafka, GraphQL", "partly"],
    ["Profit and loss reporting", "missing"],
    ["Willingness to learn", "unclear"]
  ])("judges “%s” as %s", (line, status) => {
    expect(proofOf(`Requirements\n- ${line}`).statuses).toEqual([status]);
  });

  it("counts what the job names after “such as”, even when dawn's skill list doesn't have it", () => {
    const text = "SKILLS\nReact, MUI, Redux Toolkit\nGood with frameworks";
    const lines = ["UI libraries such as Material UI (MUI), Bootstrap, or similar frameworks", "State solutions such as Redux Toolkit or Zustand"];
    for (const line of lines) {
      const proof = proofOf(`Requirements\n- ${line}`, text);
      expect(proof.statuses).toEqual(["found"]);
      expect(proof.requirements[0].terms.filter((term) => term.isSkill).every((term) => term.places.length === 1)).toBe(true);
    }
    expect(proofOf("Requirements\n- UI libraries such as Bootstrap, or similar frameworks", text).statuses).toEqual(["missing"]);
  });

  it("doesn't list the other choices as gaps once one is found", () => {
    const [requirement] = proofOf("Requirements\n- GraphQL, and Python or TypeScript").requirements;
    expect(requirement.terms.filter((term) => term.isSkill).map(({ term, places }) => [term, places.length > 0])).toEqual([["graphql", false], ["typescript", true]]);
  });

  it("doesn't place a short line inside the heading above it", () => {
    const text = "EXPERIENCE\nBuilt things\nSKILLS\nSQLite notes\nSQL";
    const proof = proofOf("SQL", text);
    expect(proof.places).toMatchObject([{ start: text.length - 3, end: text.length }]);
  });

  it("limits requirements by importance, text length and places", () => {
    const work = Array.from({ length: 9 }, (_, index) => `• Ran Kafka cluster number ${index + 1} for the platform`);
    const proof = proofOf(
      ["About the role", ...Array.from({ length: 60 }, (_, index) => `Duty${"abcdefghij"[index % 10]}${"klmnop"[Math.floor(index / 10)]} Kafka`), "Requirements", `Kafka ${"long ".repeat(100)}`].join("\n"),
      ["EXPERIENCE", ...work, "SKILLS", "Kafka"].join("\n")
    );

    expect(proof.requirements).toHaveLength(MAX_REQUIREMENTS);
    expect(proof.requirements.at(-1)!.importance).toBe("required");
    expect(proof.requirements.at(-1)!.text.length).toBeLessThanOrEqual(MAX_REQUIREMENT_LENGTH);
    expect(proof.linesFor("kafka")).toHaveLength(MAX_PLACES_PER_TERM);
    expect(proof.linesFor("kafka").at(-1)).toBe("Kafka");
  });

  it("agrees with the score about which terms were found", () => {
    const sample = readFileSync(join(__dirname, "fixtures", "sample-resume.txt"), "utf8");
    const job = "Requirements\n- Excel and SQL\n- IFRS\n- Power BI\n- Python\n- Month-end close";
    const matched = new Set(runDeterministicScoring(sample, job).matchedKeywords);
    const terms = buildMatchProof(sample, job).requirements.flatMap((item) => item.terms);

    expect(terms.length).toBeGreaterThan(4);
    for (const term of terms) expect(term.places.length > 0).toBe(matched.has(term.term));
  });

  it("handles an empty resume or job", () => {
    expect(buildMatchProof("", "Kafka")).toMatchObject({ places: [], requirements: [{ status: "missing" }] });
    expect(buildMatchProof(resume, "")).toEqual({ version: 1, requirements: [], places: [] });
  });
});
