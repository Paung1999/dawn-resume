import { layoutForTemplate } from "@/components/template-gallery";
import { getTemplateDef, type TemplateKey } from "@/lib/template-registry";
import { DEFAULT_BUILDER_LAYOUT, type BuilderContent, type BuilderLayout } from "@/lib/types";

/**
 * Example resumes for the Examples page. Every person, employer and result is invented.
 * Licenses and the bodies that issue them are real. Never save this content into a user's resume. Copy the structure
 * only: template, section order and skill headings.
 */
export type ExampleField = "office" | "sales" | "tech" | "care" | "first-job";

/** One reason the resume works, and the exact words on it that show why. */
export type ExampleNote = { title: string; text: string; phrases: string[] };

/** What to write in each empty place. Shown as guidance only, and never part of a resume. */
export type ExampleHints = {
  summary: string;
  /** What kind of work each job is, when it is not simply a job title. */
  titles?: string[];
  /** One list for each job, in order. */
  jobs: string[][];
  /** One for each skill heading, in order. */
  skills: string[];
};

export type ExampleResume = {
  key: string;
  role: string;
  field: ExampleField;
  /** Years of experience, such as "6 years", or a sentence when there are none. */
  level: string;
  template: TemplateKey;
  /** Only when it differs from the usual order. */
  sectionOrder?: string[];
  content: BuilderContent;
  notes: ExampleNote[];
  hints: ExampleHints;
};

type Job = [title: string, employer: string, location: string, start: string, end: string | null, bullets: string[]];
type Input = {
  name: string; headline: string; city: string; phone: string; summary: string; jobs: Job[];
  education: [degree: string, institution: string, year: string][]; skills: [category: string, items: string[]][];
  certifications?: [name: string, issuer: string][];
  languages?: BuilderContent["languages"];
};

function content(id: string, input: Input): BuilderContent {
  return {
    contact: { name: input.name, headline: input.headline, city: input.city, phone: input.phone, email: `${input.name.toLowerCase().replace(/ /g, ".")}@example.com`, links: [] },
    summary: input.summary,
    experience: input.jobs.map(([title, employer, location, startDate, endDate, bullets], i) => ({ id: `ex-${id}-job-${i}`, title, employer, location, startDate, ...(endDate ? { endDate } : { current: true }), bullets })),
    education: input.education.map(([degree, institution, endDate], i) => ({ id: `ex-${id}-edu-${i}`, degree, institution, endDate })),
    skills: input.skills.map(([category, items], i) => ({ id: `ex-${id}-skill-${i}`, category, items })),
    certifications: (input.certifications ?? []).map(([name, issuer], i) => ({ id: `ex-${id}-cert-${i}`, name, issuer })),
    languages: input.languages ?? [], projects: [], awards: [], customSections: []
  };
}

export const exampleResumes: ExampleResume[] = [
  { key: "accountant", role: "Accountant", field: "office", level: "6 years", template: "ledger_finance", content: content("acc", {
    name: "Elena Petrov", headline: "Accountant", city: "Denver, CO", phone: "(303) 555-0116",
    summary: "Accountant with six years in wholesale and property management. Runs a clean month-end close, keeps auditors' questions short and explains the numbers to managers who don't work in finance.",
    jobs: [
      ["Accountant", "Alder Wholesale Supply", "Denver, CO", "2022", null, ["Close the books for three companies each month, and cut the close from nine days to five.", "Reconcile 14 bank and card accounts with a combined volume of $6M a month.", "Prepared the schedules for two annual audits that finished with no adjustments.", "Trained two junior staff to handle payables without daily review."]],
      ["Junior Accountant", "Juniper Property Group", "Boulder, CO", "2019", "2022", ["Processed 400 supplier invoices a month and resolved payment queries within two days.", "Built an Excel tracker that recovered $38,000 in unpaid tenant charges.", "Filed monthly sales tax returns for 11 properties, all on time."]]
    ],
    education: [["B.S., Accounting", "Front Range State University", "2019"]],
    skills: [["Accounting", ["Month-end close", "Reconciliation", "Accounts payable", "Sales tax", "Audit support"]], ["Software", ["QuickBooks", "NetSuite", "Excel", "Power Query"]]],
    certifications: [["Certified Public Accountant (CPA)", "Colorado State Board of Accountancy"]] }),
    notes: [
      { title: "Lines end in a result", text: "Not just “closed the books”, but how much faster it got.", phrases: ["cut the close from nine days to five", "finished with no adjustments", "recovered $38,000 in unpaid tenant charges"] },
      { title: "You can see the size of the work", text: "Counts and amounts let employers compare the workload with their own.", phrases: ["14 bank and card accounts with a combined volume of $6M a month", "400 supplier invoices a month", "11 properties"] },
      { title: "The first line answers “who is this?”", text: "Job, years and industry, before anything else.", phrases: ["Accountant with six years in wholesale and property management."] },
      { title: "Skills use the words in job posts", text: "Plain task and software names, which people and software both look for.", phrases: ["Month-end close, Reconciliation, Accounts payable, Sales tax, Audit support", "QuickBooks, NetSuite, Excel, Power Query"] }
    ],
    hints: {
      summary: "Your job, your years of experience and the kind of companies you know. Then one thing you do well.",
      jobs: [
        ["Which books you close, how often, and how fast.", "How many accounts you reconcile, and their size.", "A problem you fixed, and the time or money it saved.", "Who you trained or helped, and what they can do now."],
        ["How many invoices or payments you handled.", "A tool or process you improved, and the result."]
      ],
      skills: ["The tasks you can do without help.", "Only programs you have used at work or in training."]
    } },
  { key: "sales", role: "Sales representative", field: "sales", level: "5 years", template: "bold_header", content: content("sal", {
    name: "Marcus Webb", headline: "Sales Representative", city: "Atlanta, GA", phone: "(404) 555-0163",
    summary: "Sales representative with five years selling equipment and services to small businesses. Builds a steady pipeline, follows up when he says he will and keeps the customers he wins.",
    jobs: [
      ["Sales Representative", "Peachline Office Systems", "Atlanta, GA", "2022", null, ["Sold $1.1M of printers and service contracts in 2025, 118% of target.", "Opened 46 new accounts in two years through calls, visits and referrals.", "Raised contract renewals from 71% to 86% by calling customers 60 days before expiry.", "Coached three new hires, and all three reached target within six months."]],
      ["Inside Sales Associate", "Corebridge Tools", "Macon, GA", "2020", "2022", ["Made 50 calls a day and booked 12 product demos a week.", "Won $240,000 in first-year orders from inactive accounts.", "Improved the call script, which lifted demo bookings by 20%."]]
    ],
    education: [["B.A., Communication", "Piedmont Valley College", "2020"]],
    skills: [["Sales", ["Prospecting", "Negotiation", "Account management", "Product demos", "Forecasting"]], ["Tools", ["Salesforce", "HubSpot", "Excel"]]] }),
    notes: [
      { title: "Results come with the target", text: "A sales figure means more when you can see what was expected.", phrases: ["118% of target", "all three reached target within six months"] },
      { title: "It says how, not only how much", text: "Each result comes with the work that led to it.", phrases: ["through calls, visits and referrals", "by calling customers 60 days before expiry"] },
      { title: "The daily effort is there too", text: "Calls and demos show the routine behind the sales.", phrases: ["50 calls a day", "12 product demos a week"] },
      { title: "The first line says what and to whom", text: "Years, product and type of customer, before anything else.", phrases: ["Sales representative with five years selling equipment and services to small businesses."] }
    ],
    hints: {
      summary: "Your job, your years in sales, what you sell and who buys it. Then one thing customers can count on you for.",
      jobs: [
        ["What you sold in a year, and how that compared with your target.", "How many new customers you won, and how you found them.", "What you did to keep customers, and what changed.", "Who you coached or helped, and how they did."],
        ["How many calls, visits or demos you did in a day or week.", "Quiet or lost customers you brought back, and what they ordered.", "Something you improved, and the result."]
      ],
      skills: ["The parts of selling you can do on your own.", "Sales and office programs you have used at work."]
    } },
  { key: "customer-service", role: "Customer service agent", field: "sales", level: "4 years", template: "modern_left_date", content: content("csr", {
    name: "Aisha Karim", headline: "Customer Service Agent", city: "Tampa, FL", phone: "(813) 555-0129",
    summary: "Customer service agent with four years on phone, chat and email. Calm with upset customers, quick to find the real problem and careful to write notes the next person can use.",
    jobs: [
      ["Customer Service Agent", "Bluecrest Home Delivery", "Tampa, FL", "2023", null, ["Answer 60 calls and chats a day with a 94% satisfaction score.", "Resolve 8 in 10 problems on the first contact, up from 6 in 10 in 2023.", "Wrote 25 help articles that reduced repeat delivery questions by 30%.", "Trained nine new agents on refunds and difficult calls."]],
      ["Retail Associate", "Harborview Department Store", "Tampa, FL", "2021", "2023", ["Served about 90 customers a shift and handled returns up to $500.", "Balanced the till at closing with no errors for 11 months.", "Organized the click-and-collect desk, which cut waiting time from 12 minutes to 5."]]
    ],
    education: [["Associate Degree, Business", "Gulf Coast Community College", "2021"]],
    skills: [["Service", ["Complaint handling", "Refunds", "Phone and chat support", "Training"]], ["Tools", ["Zendesk", "Shopify", "Excel"]]],
    languages: [{ id: "ex-csr-lang-0", language: "English", proficiency: "fluent" }, { id: "ex-csr-lang-1", language: "Arabic", proficiency: "native" }] }),
    notes: [
      { title: "Speed and quality sit together", text: "A busy day means more next to how happy the customers were.", phrases: ["60 calls and chats a day with a 94% satisfaction score"] },
      { title: "Before and after", text: "Two numbers show the change without any big words.", phrases: ["8 in 10 problems on the first contact, up from 6 in 10 in 2023", "cut waiting time from 12 minutes to 5"] },
      { title: "Trusted with money", text: "Returns and a correct till show that managers could rely on this person.", phrases: ["handled returns up to $500", "Balanced the till at closing with no errors for 11 months"] },
      { title: "Languages have their own section", text: "A second language helps in service work, so it is easy to find.", phrases: ["English (Fluent)", "Arabic (Native)"] }
    ],
    hints: {
      summary: "Your job, your years of experience and how you help customers: by phone, chat, email or in person. Then one thing you do well.",
      jobs: [
        ["How many customers you help in a day, and how happy they are.", "How many problems you solve the first time.", "Something you wrote or changed that saved people time.", "Who you trained, and on what."],
        ["How many customers you served, and what you did for them.", "Money or stock you were trusted with, and how accurate you were.", "Something you organized better, and the result."]
      ],
      skills: ["The kinds of requests you can handle on your own.", "Help desk, shop or office programs you have used."]
    } },
  { key: "teacher", role: "Primary school teacher", field: "care", level: "7 years", template: "clarity", content: content("tea", {
    name: "Hannah Lindqvist", headline: "Primary School Teacher", city: "Madison, WI", phone: "(608) 555-0145",
    summary: "Primary teacher with seven years in mixed-ability classrooms. Plans lessons every child can start, checks progress weekly and keeps parents informed before small problems grow.",
    jobs: [
      ["Grade 3 Teacher", "Maple Hollow Elementary", "Madison, WI", "2021", null, ["Teach 26 pupils, and raised the share reading at grade level from 58% to 81% in one year.", "Designed a phonics catch-up group now used by four other classes.", "Lead weekly planning for a team of three teachers.", "Hold termly meetings with every family, with 96% attendance."]],
      ["Grade 1 Teacher", "Lakeside Community School", "Milwaukee, WI", "2018", "2021", ["Taught reading, maths and science to classes of up to 24 pupils.", "Created 40 hands-on maths lessons that the school shared across the district.", "Supported five pupils with individual learning plans."]]
    ],
    education: [["B.S.Ed., Elementary Education", "Wisconsin Lakes University", "2018"]],
    skills: [["Teaching", ["Lesson planning", "Phonics", "Classroom management", "Assessment", "Individual learning plans"]], ["Tools", ["Google Classroom", "Seesaw"]]],
    certifications: [["Elementary Teaching License, K to 9", "Wisconsin Department of Public Instruction"]] }),
    notes: [
      { title: "Progress is measured", text: "Where the class started, where it ended and how long it took, in one line.", phrases: ["raised the share reading at grade level from 58% to 81% in one year"] },
      { title: "Grades and class sizes are clear", text: "A principal can see which classrooms this teacher knows.", phrases: ["Grade 3 Teacher", "26 pupils", "Grade 1 Teacher", "classes of up to 24 pupils"] },
      { title: "The work reached other classrooms", text: "Colleagues chose to use it, which says more than “creative”.", phrases: ["now used by four other classes", "that the school shared across the district"] },
      { title: "The license is easy to check", text: "Its full name, the grades it covers and who issued it.", phrases: ["Elementary Teaching License, K to 9", "Wisconsin Department of Public Instruction"] }
    ],
    hints: {
      summary: "Your job, your years of teaching and the kind of classrooms you know. Then how you help children learn.",
      jobs: [
        ["How many pupils you teach, and how far they came in a year.", "Something you designed that other classes now use.", "Planning or meetings you lead, and for how many teachers.", "How you keep families informed, and how many take part."],
        ["Which subjects you taught, and the class sizes.", "Lessons or materials you made, and who used them.", "How you supported pupils who needed extra help. Leave out their names."]
      ],
      skills: ["What you can do in a classroom without help.", "Classroom programs you have used with pupils."]
    } },
  { key: "nurse", role: "Registered nurse", field: "care", level: "5 years", template: "classic", content: content("nur", {
    name: "Grace Mbeki", headline: "Registered Nurse", city: "Columbus, OH", phone: "(614) 555-0181",
    summary: "Registered nurse with five years on busy medical and surgical wards. Spots changes early, communicates clearly at handover and helps new nurses settle in.",
    jobs: [
      ["Registered Nurse, Medical-Surgical", "Fairmont General Hospital", "Columbus, OH", "2022", null, ["Care for five to six patients a shift on a 32-bed ward.", "Led a bedside handover trial that cut missed medication notes by 40%.", "Act as charge nurse twice a week for a team of seven.", "Mentored six graduate nurses through their first 12 weeks."]],
      ["Registered Nurse", "Oak Terrace Care Center", "Dayton, OH", "2020", "2022", ["Managed medication for 28 residents each shift.", "Reduced resident falls by 25% with a new evening check routine.", "Updated care plans with doctors and families every month."]]
    ],
    education: [["B.S., Nursing", "Ohio Meadows University", "2020"]],
    skills: [["Clinical", ["Patient assessment", "Medication administration", "Wound care", "IV therapy", "Discharge planning"]], ["Systems", ["Epic", "Electronic health records"]]],
    certifications: [["Registered Nurse License", "Ohio Board of Nursing"], ["Basic Life Support (BLS)", "American Heart Association"]] }),
    notes: [
      { title: "The patient load is clear", text: "Patients, beds and shifts tell a nurse manager how busy the work was.", phrases: ["five to six patients a shift on a 32-bed ward", "28 residents each shift"] },
      { title: "Safer care, in numbers", text: "Fewer falls and missed notes say more than “good with patients”.", phrases: ["cut missed medication notes by 40%", "Reduced resident falls by 25%"] },
      { title: "More than bedside work", text: "Leading a shift and helping new nurses show that the team trusts this person.", phrases: ["Act as charge nurse twice a week for a team of seven", "Mentored six graduate nurses through their first 12 weeks"] },
      { title: "Licenses are listed in full", text: "The name and who issued it, so an employer can check quickly.", phrases: ["Registered Nurse License", "Ohio Board of Nursing", "Basic Life Support (BLS)", "American Heart Association"] }
    ],
    hints: {
      summary: "Your job, your years of nursing and the wards or care homes you know. Then one thing your team relies on you for.",
      jobs: [
        ["How many patients you care for in a shift, and on what kind of ward.", "A change you led or helped with, and how it made care safer.", "How often you lead a shift, and how many people are on the team.", "Who you mentored, and for how long."],
        ["What you managed for patients or residents, and for how many.", "A problem you helped reduce, and by how much.", "Who you planned care with, and how often. Never name a patient."]
      ],
      skills: ["Care you are trained to give on your own.", "Record systems you have used at work."]
    } },
  { key: "admin", role: "Administrative assistant", field: "office", level: "5 years", template: "executive", content: content("adm", {
    name: "Rosa Delgado", headline: "Administrative Assistant", city: "Phoenix, AZ", phone: "(602) 555-0107",
    summary: "Administrative assistant with five years supporting directors and busy offices. Keeps calendars, travel and paperwork in order so that other people can do their jobs.",
    jobs: [
      ["Administrative Assistant", "Saguaro Engineering Partners", "Phoenix, AZ", "2022", null, ["Manage calendars and travel for four directors across three time zones.", "Moved 1,200 paper files to a shared drive, which cut search time from minutes to seconds.", "Negotiated a new supply contract that saves $9,000 a year.", "Organize monthly meetings for 60 staff, including minutes and follow-up."]],
      ["Receptionist", "Desert Bloom Dental", "Mesa, AZ", "2020", "2022", ["Welcomed 45 patients a day and booked appointments for five dentists.", "Reduced missed appointments by 18% with reminder messages.", "Processed payments and insurance forms with 99% accuracy."]]
    ],
    education: [["Certificate, Office Administration", "Salt River Community College", "2020"]],
    skills: [["Office", ["Calendar management", "Travel booking", "Minutes", "Filing", "Purchasing"]], ["Software", ["Microsoft Office", "Google Workspace", "Excel", "Slack"]]] }),
    notes: [
      { title: "You see who depends on the work", text: "The number of directors, staff and dentists shows the size of the job.", phrases: ["four directors across three time zones", "60 staff", "five dentists"] },
      { title: "Everyday tasks have a result", text: "Time and money saved show why the work mattered.", phrases: ["cut search time from minutes to seconds", "saves $9,000 a year", "Reduced missed appointments by 18%"] },
      { title: "Accuracy is shown, not claimed", text: "Anyone can write “detail-oriented”. A number gives an employer something to ask about.", phrases: ["with 99% accuracy"] },
      { title: "Skills name real tasks", text: "“Travel booking” and “Minutes” say more than “organized”.", phrases: ["Calendar management, Travel booking, Minutes, Filing, Purchasing", "Microsoft Office, Google Workspace, Excel, Slack"] }
    ],
    hints: {
      summary: "Your job, your years of experience and who you support. Then what runs better because of you.",
      jobs: [
        ["Whose calendars or travel you manage, and for how many people.", "Something you organized or moved, and the time it saved.", "A supplier, cost or contract you improved, and by how much.", "Meetings or events you arrange, how often, and for how many people."],
        ["How many visitors or calls you handled in a day.", "A front desk problem you reduced, and how.", "Payments, forms or records you processed, and how accurately."]
      ],
      skills: ["Office tasks you could take over on day one.", "Only programs you have used at work or in training."]
    } },
  { key: "junior-developer", role: "Junior web developer", field: "tech", level: "1 year", template: "timeline", content: content("dev", {
    name: "Tomas Reyes", headline: "Junior Web Developer", city: "San Diego, CA", phone: "(619) 555-0172",
    summary: "Junior web developer with one year of paid work and a habit of finishing small projects. Writes readable React and TypeScript, asks early when stuck and tests what he ships.",
    jobs: [
      ["Junior Web Developer", "Tidepool Studio", "San Diego, CA", "2025", null, ["Built 14 React pages for a booking site used by 3,000 people a month.", "Reduced the home page load time from 4.1 s to 1.6 s by resizing images and splitting code.", "Added 60 automated tests and fixed nine bugs they found.", "Review pull requests with two senior developers every week."]],
      ["Web Development Intern", "Cedar Nonprofit Network", "San Diego, CA", "2024", "2025", ["Developed an accessible donation form that raised completed donations by 22%.", "Updated 30 pages to work well on phones.", "Documented the release steps so that volunteers could publish changes."]]
    ],
    education: [["B.S., Computer Science", "Pacific Mesa University", "2025"]],
    skills: [["Languages", ["JavaScript", "TypeScript", "HTML", "CSS", "SQL"]], ["Tools", ["React", "Node.js", "Git", "Figma", "PostgreSQL"]]] }),
    notes: [
      { title: "The work had real users", text: "People used these pages, so they are more than practice projects.", phrases: ["a booking site used by 3,000 people a month", "raised completed donations by 22%"] },
      { title: "The number comes with the method", text: "The times show the change. The method shows the skill.", phrases: ["from 4.1 s to 1.6 s by resizing images and splitting code"] },
      { title: "Good habits show early", text: "Tests, reviews and written steps tell a team what working together will be like.", phrases: ["Added 60 automated tests", "Review pull requests with two senior developers every week", "Documented the release steps"] },
      { title: "Skills match the work above", text: "React and TypeScript are in the summary as well as the list, so the list is easier to believe.", phrases: ["readable React and TypeScript", "14 React pages", "JavaScript, TypeScript, HTML, CSS, SQL", "React, Node.js, Git, Figma, PostgreSQL"] }
    ],
    hints: {
      summary: "The job you want, your paid work or training so far, and what you build with. Then one habit a team would value.",
      jobs: [
        ["What you built, what you used, and how many people use it.", "Something you made faster or easier, and how you did it.", "How you test your work, and what the tests found.", "How you work with other developers."],
        ["A feature you added, and what changed for the people using it.", "Pages or parts you improved, and for whom.", "Something you wrote down so that others could do it too."]
      ],
      skills: ["Languages you have written working code in.", "Tools you could explain in an interview."]
    } },
  { key: "graduate", role: "Business graduate", field: "first-job", level: "No full-time work yet", template: "compact_onepage",
    sectionOrder: ["summary", "education", "experience", "skills"], content: content("gra", {
    name: "Noah Okoro", headline: "Business Graduate", city: "Raleigh, NC", phone: "(919) 555-0158",
    summary: "Business graduate with part-time work, a student leadership role and a final project for a real client. Looking for a first full-time role in operations or marketing.",
    jobs: [
      ["Shift Leader, part-time", "Corner Kettle Coffee", "Raleigh, NC", "2023", null, ["Lead a team of four on weekend shifts with about 250 orders.", "Trained seven new staff on tills, food safety and closing.", "Reduced milk waste by 15% by changing the weekly order."]],
      ["Treasurer, Student Business Society", "Carolina Pines University", "Raleigh, NC", "2024", "2026", ["Managed a $6,500 yearly budget and reported spending each month.", "Organized a careers evening with 12 employers and 180 students."]],
      ["Final-year project for a local bakery", "Carolina Pines University", "Raleigh, NC", "2025", "2026", ["Surveyed 140 customers and presented three pricing options to the owner.", "Developed a loyalty card plan that the bakery launched in March 2026."]]
    ],
    education: [["B.S., Business Administration, 3.6 GPA", "Carolina Pines University", "2026"]],
    skills: [["Business", ["Budgeting", "Market research", "Event planning", "Presentations"]], ["Tools", ["Excel", "PowerPoint", "Canva", "Google Analytics"]]] }),
    notes: [
      { title: "Education comes before work", text: "With no full-time job yet, the degree is the strongest fact, so it comes right after the summary.", phrases: ["B.S., Business Administration, 3.6 GPA"] },
      { title: "Part-time work counts", text: "Leading a shift, training people and cutting waste are useful in any job.", phrases: ["Lead a team of four on weekend shifts", "Trained seven new staff", "Reduced milk waste by 15%"] },
      { title: "University work reads like a job", text: "A role, a number and a result, the same as paid work.", phrases: ["Managed a $6,500 yearly budget", "12 employers and 180 students", "that the bakery launched in March 2026"] },
      { title: "It says what comes next", text: "The summary names the kind of role, so nobody has to guess.", phrases: ["Looking for a first full-time role in operations or marketing."] }
    ],
    hints: {
      summary: "What you studied, the work or projects you have done, and the kind of first job you want.",
      titles: ["Part-time or summer job", "Role in a club or society", "Final-year or volunteer project"],
      jobs: [
        ["How many people you worked with, and how busy it was.", "Who you trained or helped, and with what.", "Something you improved, and the result."],
        ["Money, members or events you looked after, and how many.", "Something you organized, and how many people came."],
        ["What you found out or made, and who it was for.", "What happened with your work afterwards."]
      ],
      skills: ["Things you practiced in your degree, a job or a project.", "Only programs you have used yourself."]
    } }
];

export const exampleFields: Array<{ key: ExampleField; label: string }> = [
  { key: "office", label: "Office and finance" },
  { key: "sales", label: "Sales and service" },
  { key: "tech", label: "Tech" },
  { key: "care", label: "Health and education" },
  { key: "first-job", label: "First job" }
];

export function findExample(key: string | undefined) {
  return exampleResumes.find((example) => example.key === key);
}

/** "6 years of experience", or the level as it is when there are no years. */
export function experienceLabel({ level }: ExampleResume) {
  return /^\d+ years?$/.test(level) ? `${level} of experience` : level;
}

export function exampleLayout({ template, sectionOrder }: ExampleResume): BuilderLayout {
  const layout = layoutForTemplate(DEFAULT_BUILDER_LAYOUT, getTemplateDef(template));
  return sectionOrder ? { ...layout, sectionOrder } : layout;
}

const jobId = (index: number) => `example-job-${index}`;
const skillsId = (index: number) => `example-skills-${index}`;

/**
 * A new resume with the example's structure. Everything is built from blank entries, and only the template, section
 * order and skill headings are taken from the example, so none of its story can end up in someone's resume.
 */
export function resumeFromExample(example: ExampleResume): { name: string; content: Partial<BuilderContent>; layout: Partial<BuilderLayout> } {
  const { content, hints } = example;
  const { templateKey, typographyKey, sectionOrder } = exampleLayout(example);
  return {
    name: `${example.role} resume`,
    content: {
      experience: content.experience.map((_, index) => ({ id: jobId(index), bullets: (hints.jobs[index] ?? []).map(() => "") })),
      education: [{ id: "example-education" }],
      skills: content.skills.map((group, index) => ({ id: skillsId(index), category: group.category, items: [] })),
      certifications: content.certifications.length ? [{ id: "example-certification", name: "", issuer: "" }] : [],
      languages: content.languages.length ? [{ id: "example-language", language: "", proficiency: "basic" }] : []
    },
    layout: { templateKey, typographyKey, sectionOrder, atsSafe: getTemplateDef(example.template).atsSafe, exampleKey: example.key }
  };
}

/** What the Builder shows in empty fields. Entries are matched by id, so hints stay with their entry when it moves. */
export type BuilderHints = { summary: string; titles: Record<string, string>; jobs: Record<string, string[]>; skills: Record<string, string> };

export function builderHints(exampleKey: string | undefined): BuilderHints | undefined {
  const hints = findExample(exampleKey)?.hints;
  return hints && {
    summary: hints.summary,
    titles: Object.fromEntries((hints.titles ?? []).map((title, index) => [jobId(index), title])),
    jobs: Object.fromEntries(hints.jobs.map((lines, index) => [jobId(index), lines])),
    skills: Object.fromEntries(hints.skills.map((hint, index) => [skillsId(index), hint]))
  };
}

/** The hints laid out as a resume, so the example page can show the starting page. For display only: never save it. */
export function startingPageContent({ content: example, hints }: ExampleResume): BuilderContent {
  return {
    contact: { name: "Your name", headline: "The job title you want", city: "City", phone: "Phone", email: "Email", links: [] },
    summary: hints.summary,
    experience: hints.jobs.map((bullets, index) => ({ id: `hint-job-${index}`, title: hints.titles?.[index] ?? (index ? "Earlier job title" : "Job title"), employer: "Employer", location: "City", startDate: "Start", endDate: "End", bullets })),
    education: [{ id: "hint-education", degree: "Degree or certificate", institution: "School or university", endDate: "Year" }],
    skills: example.skills.map((group, index) => ({ id: `hint-skills-${index}`, category: group.category, items: [hints.skills[index] ?? ""] })),
    certifications: example.certifications.length ? [{ id: "hint-certification", name: "Certificate name", issuer: "Who issued it" }] : [],
    languages: example.languages.length ? [{ id: "hint-language", language: "Language", proficiency: "basic" }] : [],
    projects: [], awards: [], customSections: []
  };
}
