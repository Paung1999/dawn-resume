# Proposal: proof in the match report

Status: Approved and built on 28 December 2026. `docs/features/ats-checker.md` describes the result.

Two things changed while building: names after "such as" count as skills even when dawn doesn't know them, and proof takes up to about 10 KB per check, not 5 KB.
Date: 27 December 2026
Design: `07-match-report`

## What this is for

The new match report lists each job requirement as found or missing. Choosing one highlights the resume lines that prove it. The API saves which keywords matched, but not which job line they came from or where they appear in the resume.

## Recommendation

Save the proof when a check runs, in one new optional column on `Analysis` called `proofJson`. Use dawn's own matching rules, not the AI. The scorer already compares keywords with resume lines, so this keeps information it now throws away. Scores don't change.

## Data shape

```ts
type MatchProof = {
  version: 1;
  /** One entry per line of the job post that names something to look for. */
  requirements: Array<{
    text: string;                                      // copied from the job post
    importance: "required" | "general" | "preferred";
    status: "found" | "partly" | "missing" | "unclear";
    terms: Array<{
      term: string;                                    // "kafka"
      isSkill: boolean;
      places: number[];                                // positions in the list below; empty when not found
    }>;
  }>;
  /** Resume lines used as proof. Each line is stored once, however many terms it proves. */
  places: Array<{
    start: number;                                     // character range in the checked version's text
    end: number;
    section: "summary" | "experience" | "projects" | "skills" | "education"
      | "certifications" | "languages" | "awards" | null;
    hasNumber: boolean;                                // the line includes a result such as "40%"
  }>;
};
```

Example (positions are illustrative):

```json
{
  "version": 1,
  "requirements": [
    {
      "text": "Experience with Kafka",
      "importance": "required",
      "status": "found",
      "terms": [{ "term": "kafka", "isSkill": true, "places": [0, 1] }]
    },
    {
      "text": "GraphQL",
      "importance": "required",
      "status": "missing",
      "terms": [{ "term": "graphql", "isSkill": true, "places": [] }]
    }
  ],
  "places": [
    { "start": 612, "end": 688, "section": "experience", "hasNumber": true },
    { "start": 1490, "end": 1531, "section": "skills", "hasNumber": false }
  ]
}
```

**Why positions, not copied lines.** A checked resume version never changes, so positions stay correct. It also avoids a second copy of personal resume text.

**Why the job line is copied.** A saved job can be edited later. The report should keep showing what was checked.

**Limits.** 40 requirements, 300 characters each, and 5 places per term. Work and project lines come first, and one skills-list line is kept.

## How the status is decided

Only terms dawn knows are skills count, so words like "basic" and "familiarity" can't make a requirement look missing.

| Status | Rule |
| --- | --- |
| Found | Every skill in the line is in the resume. For choices ("Go or TypeScript", "such as Axios"), one is enough |
| Partly found | Some of the skills are in the resume |
| Missing | None of the skills are in the resume |
| Can't tell | The line names no skill dawn knows, such as "Willingness to learn" |

"Can't tell" lines go in their own short list for the person to read. They are left out of "4 of 5 requirements found".

## What I measured

I ran a throwaway version against the 28 finished checks in the local database (10 jobs, mostly uploaded resumes). It only read data.

| Question | Result |
| --- | --- |
| Can each matched keyword be traced to a resume line? | Yes, all 450 |
| Can each resume line be found again by position? | Yes, all 1,308 |
| How are the 84 job lines judged? | 28 found, 10 partly, 17 missing, 29 can't tell |
| How much is stored per check? | About 2 KB, at most 5 KB, in a similar shape |
| How long does scoring plus proof take? | 9 ms at most |

The rule for choices was not part of this test. It should move some "partly" lines to "found".

## Weak points

- **About a third of job lines are "can't tell".** For two of the 10 jobs it is most of them: Electrical Engineer (6 of 7) and Full Stack Web Developer (5 of 7). dawn's skill list is short outside software and accounting. When most lines can't be judged, the page should say so instead of showing a found count.
- **The score and the proof can disagree.** The score is 60% AI, and the proof is rules only. In past AI checks, 137 of 452 matched keywords were not matched by the rules, though all of them do appear in the resume text. The page should explain that the list shows what dawn found by matching words.
- **Many posts have no "Requirements" heading.** Their lines are saved as `general`. The page would list required and general lines together under "Requirements", and preferred ones under "Nice to have".

## Differences from the design

- The design says "Found in the current job". Uploaded resumes don't reliably show which job a line belongs to. The page would say "Found in your work experience, in a line with a number, and in your skills list".
- The highlighted resume is shown as plain text, as in the design. It is not the person's template or original PDF.
- The design has two statuses. This adds "Partly found" and "Can't tell".

## API changes

- `GET /v1/analyses/:analysisId` also returns `proofJson`. It already returns the checked version's text.
- `GET /v1/analyses` leaves it out, to keep the list small.
- One database migration adds an empty, optional column. No existing data changes.
- `matchedKeywordsJson`, `missingKeywordsJson` and `keywordImportance` stay, because tailoring and Overview use them.

**Older checks** have no proof. They keep their keyword lists, with a note to check again to see where each match is. I would not fill them in later, because the job text may have changed since.

## Other ways to do it

| Option | Why not first |
| --- | --- |
| Ask the AI for the proof, quoting resume lines | It could judge "can't tell" lines, but answers vary and every quote must be checked against the resume. The same shape would hold it, so it can be added later |
| Work it out each time the report opens | No migration, but old reports would change whenever the job text or the rules change |
| Put it inside `aiMetadataJson` | No migration, but it isn't AI data and it would be sent with every list of checks |

## If approved

1. Add the column, the proof rules and API tests: choices, synonyms, words split across a line, lines with no known skill, limits, and positions that match the saved text.
2. Build the match report page with tests, including older checks without proof.
3. Run all checks, look at it on desktop and phone in light and dark, commit locally, then stop for review.

## Decisions for you

1. **Storage:** a new `proofJson` column. Recommended: yes.
2. **Lines dawn can't judge:** list them separately and don't count them. Recommended: yes.
3. **Partly found:** show it as its own status. Recommended: yes.
4. **Older checks:** keep the keyword lists and offer a new check. Recommended: yes.
5. **AI proof:** leave it out for now. Recommended: yes.
