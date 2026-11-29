import type { BuilderContent } from "@/lib/types";

/**
 * Fictional resumes for gallery thumbnails. They are only rendered in previews and are never saved into a user's resume.
 * Each template points at the sample that suits it, so the gallery doesn't show one person in every card.
 */
export type TemplateSampleKey = "finance" | "design" | "engineering" | "marketing";

const empty = { projects: [], awards: [], customSections: [] } satisfies Partial<BuilderContent>;

export const templateSamples: Record<TemplateSampleKey, BuilderContent> = {
  finance: {
    ...empty,
    contact: { name: "Daniel Okafor", headline: "Finance Director", city: "Chicago, IL", phone: "(312) 555-0148", email: "daniel.okafor@example.com", links: [{ label: "LinkedIn", url: "https://linkedin.com/in/danielokafor" }] },
    summary: "Finance leader with twelve years across logistics, retail and transaction advisory. Builds lean finance teams, faster reporting cycles and the planning discipline that lets leadership make capital decisions with confidence.",
    experience: [
      { id: "sample-fin-1", title: "Finance Director", employer: "Harbor & Lane Logistics", location: "Chicago, IL", startDate: "2021", current: true, bullets: ["Lead a 14-person team across FP&A, accounting and treasury for a $420M freight business.", "Rebuilt the month-end close, reducing it from 11 to 6 working days.", "Partnered with the CEO on a $60M refinancing that lowered annual interest cost by 18%."] },
      { id: "sample-fin-2", title: "Senior Finance Manager", employer: "Northfield Retail Group", location: "Milwaukee, WI", startDate: "2016", endDate: "2021", bullets: ["Owned the annual budget and rolling forecast for a 120-store network.", "Introduced store-level profitability reporting adopted by the executive committee.", "Led the finance integration of two acquisitions within their first year."] },
      { id: "sample-fin-3", title: "Financial Analyst", employer: "Crestmoor Partners", location: "Chicago, IL", startDate: "2012", endDate: "2016", bullets: ["Built valuation models for mid-market transactions in logistics and consumer goods.", "Prepared quarterly board and investor reporting packs."] }
    ],
    education: [
      { id: "sample-fin-edu-1", degree: "MBA, Finance", institution: "Lakeshore School of Business", endDate: "2016" },
      { id: "sample-fin-edu-2", degree: "B.S., Accounting", institution: "University of Westbrook", endDate: "2012" }
    ],
    skills: [
      { id: "sample-fin-skills-1", category: "Finance", items: ["FP&A", "Treasury", "M&A integration", "Board reporting"] },
      { id: "sample-fin-skills-2", category: "Systems", items: ["NetSuite", "Adaptive Planning", "Excel modelling"] }
    ],
    certifications: [{ id: "sample-fin-cert", name: "Certified Public Accountant (CPA)", issuer: "Illinois Board of Examiners" }],
    languages: [{ id: "sample-fin-lang-1", language: "English", proficiency: "native" }, { id: "sample-fin-lang-2", language: "French", proficiency: "professional" }]
  },
  design: {
    ...empty,
    contact: { name: "Maya Rahman", headline: "Senior Product Designer", city: "San Francisco, CA", phone: "(415) 555-0192", email: "maya.rahman@example.com", links: [{ label: "Portfolio", url: "https://mayarahman.design" }] },
    summary: "Product designer with nine years shaping health and logistics products used every day. Turns messy workflows into calm, accessible interfaces and builds the design systems that let small teams ship them quickly.",
    experience: [
      { id: "sample-des-1", title: "Senior Product Designer", employer: "Lumen Health", location: "Remote", startDate: "2021", current: true, bullets: ["Lead design for the patient scheduling app, serving 1.2M monthly users.", "Redesigned appointment booking, raising completion from 61% to 84%.", "Created the design system now used by five product teams."] },
      { id: "sample-des-2", title: "Product Designer", employer: "Parcelpoint", location: "San Francisco, CA", startDate: "2018", endDate: "2021", bullets: ["Designed the courier mobile app from first concept to launch in 14 cities.", "Ran weekly field research with drivers to prioritise the roadmap.", "Cut support tickets about failed deliveries by 35% with clearer status screens."] },
      { id: "sample-des-3", title: "UX Designer", employer: "Studio North", location: "Oakland, CA", startDate: "2015", endDate: "2018", bullets: ["Delivered web and app projects for retail, education and nonprofit clients."] }
    ],
    education: [{ id: "sample-des-edu", degree: "B.F.A., Interaction Design", institution: "Bayview College of Art", endDate: "2015" }],
    skills: [
      { id: "sample-des-skills-1", category: "Design", items: ["Product strategy", "Interaction design", "Design systems", "Prototyping", "User research", "Accessibility"] },
      { id: "sample-des-skills-2", category: "Tools", items: ["Figma", "Framer", "Maze", "Notion"] }
    ],
    certifications: [],
    languages: [{ id: "sample-des-lang-1", language: "English", proficiency: "native" }, { id: "sample-des-lang-2", language: "Bengali", proficiency: "fluent" }, { id: "sample-des-lang-3", language: "Spanish", proficiency: "basic" }]
  },
  engineering: {
    ...empty,
    contact: { name: "Priya Nair", headline: "Senior Software Engineer", city: "Seattle, WA", phone: "(206) 555-0137", email: "priya.nair@example.com", links: [{ label: "GitHub", url: "https://github.com/priyanair" }] },
    summary: "Backend engineer with eight years building payment and analytics systems that stay fast under load. Comfortable owning a service end to end, from design review and on-call to mentoring the people who will maintain it next.",
    experience: [
      { id: "sample-eng-1", title: "Senior Software Engineer", employer: "Brightwave Payments", location: "Seattle, WA", startDate: "2022", current: true, bullets: ["Lead a team of five building the card authorisation service, handling 40k requests per second.", "Moved settlement jobs to event streaming, cutting reconciliation from hours to minutes.", "Mentor four engineers and run the team's weekly design review."] },
      { id: "sample-eng-2", title: "Software Engineer II", employer: "Tidewater Analytics", location: "Portland, OR", startDate: "2019", endDate: "2022", bullets: ["Built the query planner behind the customer-facing analytics API.", "Reduced p95 dashboard load time from 3.2 s to 900 ms.", "Introduced contract testing across 12 internal services."] },
      { id: "sample-eng-3", title: "Software Engineer", employer: "Kestrel Labs", location: "Seattle, WA", startDate: "2017", endDate: "2019", bullets: ["Shipped features for a B2B scheduling product in TypeScript and Go."] }
    ],
    education: [{ id: "sample-eng-edu", degree: "B.Tech., Computer Science", institution: "Riverside Institute of Technology", endDate: "2017" }],
    skills: [
      { id: "sample-eng-skills-1", category: "Languages", items: ["Go", "TypeScript", "Python", "SQL"] },
      { id: "sample-eng-skills-2", category: "Infrastructure", items: ["Kubernetes", "Kafka", "PostgreSQL", "AWS"] },
      { id: "sample-eng-skills-3", category: "Practices", items: ["System design", "Observability", "Code review"] }
    ],
    certifications: [],
    languages: []
  },
  marketing: {
    ...empty,
    contact: { name: "Carlos Mendes", headline: "Growth Marketing Manager", city: "Austin, TX", phone: "(512) 555-0174", email: "carlos.mendes@example.com", links: [{ label: "LinkedIn", url: "https://linkedin.com/in/carlosmendes" }] },
    summary: "Growth marketer who pairs creative campaigns with careful measurement. Seven years scaling B2B SaaS acquisition through lifecycle email, paid search and referral programs.",
    experience: [
      { id: "sample-mkt-1", title: "Growth Marketing Manager", employer: "Fieldnote", location: "Austin, TX", startDate: "2021", current: true, bullets: ["Own acquisition strategy and a $1.8M annual budget across paid, lifecycle and partner channels.", "Launched an onboarding email sequence that lifted trial-to-paid conversion by 22%.", "Built the attribution model used in quarterly planning with sales."] },
      { id: "sample-mkt-2", title: "Senior Marketing Specialist", employer: "Copperleaf Commerce", location: "Austin, TX", startDate: "2018", endDate: "2021", bullets: ["Ran paid search and paid social for three product lines.", "Redesigned the referral program, which became the second-largest lead source.", "Set up weekly A/B testing for landing pages and email."] },
      { id: "sample-mkt-3", title: "Marketing Coordinator", employer: "Brightside Media", location: "Dallas, TX", startDate: "2016", endDate: "2018", bullets: ["Coordinated content calendars and event marketing for agency clients."] }
    ],
    education: [{ id: "sample-mkt-edu", degree: "B.B.A., Marketing", institution: "Hill Country University", endDate: "2016" }],
    skills: [{ id: "sample-mkt-skills", category: "", items: ["Lifecycle marketing", "Paid search", "Attribution", "A/B testing", "HubSpot", "SQL", "Copywriting"] }],
    certifications: [{ id: "sample-mkt-cert", name: "Google Ads Search Certification", issuer: "Google" }],
    languages: [{ id: "sample-mkt-lang-1", language: "English", proficiency: "fluent" }, { id: "sample-mkt-lang-2", language: "Portuguese", proficiency: "native" }]
  }
};

/** Whether a resume is one of the fictional samples above rather than the user's own content. */
export function isTemplateSample(content: BuilderContent) {
  return Object.values(templateSamples).includes(content);
}
