import { layoutForTemplate } from "@/components/template-gallery";
import { findSectionPreset } from "@/lib/section-presets";
import { getTemplateDef, type TemplateKey } from "@/lib/template-registry";
import { DEFAULT_BUILDER_LAYOUT, type BuilderContent, type BuilderLayout } from "@/lib/types";

/**
 * Example resumes for the Examples page. Every person, employer and result is invented.
 * Licenses and the bodies that issue them are real. Never save this content into a user's resume. Copy the structure
 * only: template, section order, section titles and skill headings.
 */
export type ExampleField = "office" | "sales" | "tech" | "creative" | "care" | "trades" | "first-job";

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
type Project = [name: string, role: string, date: string, bullets: string[]];
type SectionEntry = [title: string, subtitle: string, start: string | null, end: string | null, bullets: string[]];
type Input = {
  name: string; headline: string; city: string; phone: string; summary: string; jobs: Job[];
  education: [degree: string, institution: string, year: string][]; skills: [category: string, items: string[]][];
  certifications?: [name: string, issuer: string][];
  languages?: BuilderContent["languages"];
  projects?: Project[];
  awards?: [title: string, issuer: string, date: string][];
  /** Sections with a title of their own, such as Volunteering. */
  sections?: [title: string, entries: SectionEntry[]][];
};

// Also used in the section order, as `custom:example-section-0`.
const sectionId = (index: number) => `example-section-${index}`;

function content(id: string, input: Input): BuilderContent {
  return {
    contact: { name: input.name, headline: input.headline, city: input.city, phone: input.phone, email: `${input.name.toLowerCase().replace(/ /g, ".")}@example.com`, links: [] },
    summary: input.summary,
    experience: input.jobs.map(([title, employer, location, startDate, endDate, bullets], i) => ({ id: `ex-${id}-job-${i}`, title, employer, location, startDate, ...(endDate ? { endDate } : { current: true }), bullets })),
    education: input.education.map(([degree, institution, endDate], i) => ({ id: `ex-${id}-edu-${i}`, degree, institution, endDate })),
    skills: input.skills.map(([category, items], i) => ({ id: `ex-${id}-skill-${i}`, category, items })),
    certifications: (input.certifications ?? []).map(([name, issuer], i) => ({ id: `ex-${id}-cert-${i}`, name, issuer })),
    languages: input.languages ?? [],
    projects: (input.projects ?? []).map(([name, role, endDate, bullets], i) => ({ id: `ex-${id}-project-${i}`, name, role, endDate, technologies: [], bullets })),
    awards: (input.awards ?? []).map(([title, issuer, date], i) => ({ id: `ex-${id}-award-${i}`, title, issuer, date })),
    customSections: (input.sections ?? []).map(([title, entries], i) => ({
      id: sectionId(i), title,
      entries: entries.map(([entryTitle, subtitle, start, end, bullets], j) => ({ id: `ex-${id}-section-${i}-${j}`, title: entryTitle, subtitle, startDate: start ?? undefined, endDate: end ?? undefined, bullets }))
    }))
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
    } },
  { key: "project-manager", role: "Project manager", field: "office", level: "8 years", template: "spotlight", content: content("pm", {
    name: "Imani Brooks", headline: "Project Manager", city: "Charlotte, NC", phone: "(704) 555-0134",
    summary: "Project manager with eight years delivering software and office moves for mid-sized companies. Sets a plan people can follow, raises risks early and closes projects on budget.",
    jobs: [
      ["Project Manager", "Stonebridge Logistics", "Charlotte, NC", "2021", null, ["Lead five to seven projects at a time with budgets up to $1.2M.", "Delivered a new warehouse system to nine sites two weeks early by testing it at one site first.", "Cut change requests by 35% with a one-page scope agreement signed before work starts.", "Run a weekly risk review with 12 department heads."]],
      ["Project Coordinator", "Fernway Insurance", "Greensboro, NC", "2018", "2021", ["Tracked tasks and costs for 20 projects a year.", "Coordinated an office move for 140 staff with no lost working days.", "Built a status report that replaced three weekly meetings."]]
    ],
    education: [["B.S., Business Management", "Blue Ridge State University", "2018"]],
    skills: [["Project work", ["Planning", "Budgeting", "Risk management", "Stakeholder updates", "Agile and waterfall"]], ["Tools", ["Jira", "Microsoft Project", "Excel", "Smartsheet"]]],
    certifications: [["Project Management Professional (PMP)", "Project Management Institute"]],
    sections: [["Volunteering", [["Event Lead", "Queen City Food Drive", "2022", "2025", ["Planned a yearly collection run by 80 volunteers."]]]]] }),
    notes: [
      { title: "The size of each project is clear", text: "Budgets, sites and staff show what this person can be trusted with.", phrases: ["budgets up to $1.2M", "nine sites", "140 staff"] },
      { title: "Good results have a cause", text: "Each one names the decision that made it happen.", phrases: ["by testing it at one site first", "with a one-page scope agreement signed before work starts"] },
      { title: "The certificate is written both ways", text: "Employers search for the short name and the full one.", phrases: ["Project Management Professional (PMP)"] },
      { title: "Volunteering shows the same skill", text: "It earns its place because it is project work too.", phrases: ["Planned a yearly collection run by 80 volunteers."] }
    ],
    hints: {
      summary: "Your job, your years of experience and the kind of projects you run. Then how you keep them on track.",
      jobs: [
        ["How many projects you run at once, and their budgets.", "A project you delivered, for whom, and how it compared with the plan.", "Something that kept going wrong, and what you changed.", "Who you keep informed, and how often."],
        ["How many projects you supported, and what you tracked.", "Something you coordinated, and how many people it affected.", "A report or process you improved, and the result."]
      ],
      skills: ["The parts of a project you can run on your own.", "Planning programs you have used at work."]
    } },
  { key: "hr", role: "Human resources specialist", field: "office", level: "6 years", template: "broadsheet", content: content("hr", {
    name: "Claire Fontaine", headline: "Human Resources Specialist", city: "Minneapolis, MN", phone: "(612) 555-0177",
    summary: "Human resources specialist with six years in manufacturing and retail. Hires fairly and quickly, answers staff questions in plain words and keeps records ready for any audit.",
    jobs: [
      ["Human Resources Specialist", "Northlake Packaging", "Minneapolis, MN", "2022", null, ["Support 320 staff across two plants with pay, leave and benefits questions.", "Cut the time to fill a job from 46 days to 29 by agreeing interview dates before posting.", "Rewrote the first-week program, and first-year departures fell from 24% to 15%.", "Completed two state records audits with no findings."]],
      ["Recruiting Coordinator", "Birchwood Outfitters", "St. Paul, MN", "2020", "2022", ["Scheduled 30 interviews a week for 18 stores.", "Hired 150 seasonal staff in six weeks.", "Wrote interview guides that every store manager now uses."]]
    ],
    education: [["B.A., Human Resource Management", "Twin Rivers College", "2020"]],
    skills: [["Human resources", ["Recruiting", "Onboarding", "Benefits", "Employee relations", "Records"]], ["Systems", ["Workday", "BambooHR", "Excel"]]],
    certifications: [["SHRM Certified Professional (SHRM-CP)", "Society for Human Resource Management"]] }),
    notes: [
      { title: "You see how many people it covers", text: "Staff, plants and stores show the size of the job.", phrases: ["320 staff across two plants", "18 stores"] },
      { title: "Hiring is measured", text: "Days to fill a job is a number every HR manager knows.", phrases: ["from 46 days to 29 by agreeing interview dates before posting", "Hired 150 seasonal staff in six weeks"] },
      { title: "It shows what happened after hiring", text: "Keeping people matters as much as finding them.", phrases: ["first-year departures fell from 24% to 15%"] },
      { title: "Careful work has proof", text: "An audit with no findings says more than “organized”.", phrases: ["two state records audits with no findings"] }
    ],
    hints: {
      summary: "Your job, your years of experience and the kind of workplaces you know. Then what staff and managers rely on you for.",
      jobs: [
        ["How many staff you support, and with what.", "How long hiring takes, and what you did to improve it.", "A program or policy you changed, and what happened next.", "Records or audits you are responsible for, and the result."],
        ["How many interviews or applications you handled.", "How many people you helped to hire, and how fast.", "Something you wrote that managers still use."]
      ],
      skills: ["The parts of HR you can handle on your own.", "HR and office systems you have used at work."]
    } },
  { key: "software-engineer", role: "Software engineer", field: "tech", level: "7 years", template: "engineer", content: content("swe", {
    name: "Arjun Mehta", headline: "Software Engineer", city: "Austin, TX", phone: "(512) 555-0148",
    summary: "Software engineer with seven years building payment and booking systems. Designs simple services, watches them in production and helps teammates grow.",
    jobs: [
      ["Senior Software Engineer", "Larkspur Payments", "Austin, TX", "2022", null, ["Designed a payment service that handles 2 million transactions a day with 99.98% uptime.", "Cut average response time from 420 ms to 130 ms by adding a cache and removing slow queries.", "Lead design reviews for a team of eight, and mentor two junior engineers.", "Reduced night-time alerts by 60% by fixing the five most common causes."]],
      ["Software Engineer", "Hillcrest Travel", "Austin, TX", "2019", "2022", ["Built the booking API used by 40 partner sites.", "Moved 12 services to Kubernetes with no planned downtime.", "Raised test coverage from 45% to 82%, and releases went from monthly to weekly."]]
    ],
    education: [["B.S., Computer Science", "Lone Star Technical University", "2019"]],
    skills: [["Languages", ["Go", "TypeScript", "Python", "SQL"]], ["Platform", ["PostgreSQL", "Redis", "Kubernetes", "AWS", "Terraform"]]],
    projects: [["Queuewatch", "Creator, open source", "2024", ["Small tool that warns teams before a message queue fills up. Used by 30 companies."]]],
    sections: [["Talks", [["Small services, quiet nights", "Hill Country Developer Meetup", "2025", null, []]]]] }),
    notes: [
      { title: "Scale is stated plainly", text: "Traffic, partners and uptime show what the systems had to handle.", phrases: ["2 million transactions a day with 99.98% uptime", "40 partner sites"] },
      { title: "The number comes with the method", text: "Another engineer can see what was done, not only that it got faster.", phrases: ["from 420 ms to 130 ms by adding a cache and removing slow queries", "by fixing the five most common causes"] },
      { title: "Senior means helping others", text: "Reviews and mentoring show more than code.", phrases: ["Lead design reviews for a team of eight, and mentor two junior engineers."] },
      { title: "The project has users", text: "One project that people use is worth more than a list of unfinished ones.", phrases: ["Used by 30 companies."] }
    ],
    hints: {
      summary: "Your job, your years of experience and the kind of systems you build. Then how you work with a team.",
      jobs: [
        ["What you designed or built, and how much traffic or how many users it has.", "Something you made faster or cheaper, and how.", "Who you review, mentor or lead.", "A problem in production you fixed for good."],
        ["A feature or service you built, and who used it.", "Something you moved or upgraded, and how it went.", "How you improved testing or releases."]
      ],
      skills: ["Languages you could be interviewed in.", "Databases, cloud and other tools you have run in production."]
    } },
  { key: "data-analyst", role: "Data analyst", field: "tech", level: "4 years", template: "scholar", content: content("dat", {
    name: "Mei Tanaka", headline: "Data Analyst", city: "Seattle, WA", phone: "(206) 555-0119",
    summary: "Data analyst with four years in retail and public transport. Finds the question behind the request, checks the data first and explains results in one clear chart.",
    jobs: [
      ["Data Analyst", "Evergreen Grocers", "Seattle, WA", "2024", null, ["Built a stock forecast for 65 stores that cut wasted fresh food by 12%.", "Replaced 20 weekly spreadsheets with four dashboards used by 90 managers.", "Tested two loyalty offers with 40,000 shoppers, and the winner raised repeat visits by 8%."]],
      ["Junior Data Analyst", "Sound City Transit", "Tacoma, WA", "2022", "2024", ["Cleaned and joined five years of ticket data from three systems.", "Found the 15 stops with the longest delays, and timetable changes cut waiting by 3 minutes.", "Automated a monthly report that used to take two days."]]
    ],
    education: [["B.S., Statistics", "Cascade University", "2022"]],
    skills: [["Analysis", ["SQL", "Python", "A/B testing", "Forecasting", "Data cleaning"]], ["Tools", ["Tableau", "Power BI", "Excel", "dbt"]]],
    projects: [["Bike counts in Seattle", "Personal project", "2025", ["Charted three years of public counter data to show how rain changes cycling."]]] }),
    notes: [
      { title: "The analysis changed something", text: "Less waste and shorter waits show that people acted on the numbers.", phrases: ["cut wasted fresh food by 12%", "timetable changes cut waiting by 3 minutes"] },
      { title: "It says who used the work", text: "A dashboard matters when managers open it.", phrases: ["four dashboards used by 90 managers"] },
      { title: "The messy part is included", text: "Cleaning and joining data is most of the job, and employers know it.", phrases: ["Cleaned and joined five years of ticket data from three systems."] },
      { title: "The project uses public data", text: "It can be shown to anyone, without sharing an employer’s numbers.", phrases: ["three years of public counter data"] }
    ],
    hints: {
      summary: "Your job, your years of experience and the kind of data you know. Then how you help people decide.",
      jobs: [
        ["What you predicted or measured, and what changed because of it.", "Reports or dashboards you built, and who uses them.", "A test you ran, how big it was, and what you learned."],
        ["Data you cleaned or combined, and where it came from.", "Something you found, and what people did about it.", "A report you made faster, and the time it saved."]
      ],
      skills: ["Methods and languages you can explain step by step.", "Reporting and data tools you have used on real work."]
    } },
  { key: "marketing", role: "Marketing specialist", field: "creative", level: "5 years", template: "marker", content: content("mkt", {
    name: "Sofia Almeida", headline: "Marketing Specialist", city: "Miami, FL", phone: "(305) 555-0186",
    summary: "Marketing specialist with five years promoting hotels and food brands. Writes clear campaigns, tests them on a small budget and spends more only on what works.",
    jobs: [
      ["Marketing Specialist", "Palmera Hotels", "Miami, FL", "2023", null, ["Plan campaigns for six hotels with a yearly budget of $420,000.", "Raised direct bookings by 27% with a rewritten email series for past guests.", "Cut the cost of each booking from $38 to $24 by pausing ads that did not sell.", "Manage two freelance writers and a photographer."]],
      ["Marketing Assistant", "Citrus & Sage Foods", "Orlando, FL", "2021", "2023", ["Wrote and scheduled 20 social posts a week for three brands.", "Grew the newsletter from 4,000 to 19,000 readers in 18 months.", "Organized tastings in 25 stores, and sales in those stores rose 14%."]]
    ],
    education: [["B.A., Marketing", "Biscayne State College", "2021"]],
    skills: [["Marketing", ["Email campaigns", "Paid ads", "Copywriting", "SEO", "Event promotion"]], ["Tools", ["Google Analytics", "Mailchimp", "Meta Ads", "Canva"]]],
    awards: [["Best Email Campaign", "Sunshine Marketing Awards", "2025"]] }),
    notes: [
      { title: "Results reach the business", text: "Bookings and sales count for more than likes.", phrases: ["Raised direct bookings by 27%", "sales in those stores rose 14%"] },
      { title: "The budget is on the page", text: "It shows how much money this person has been trusted with.", phrases: ["a yearly budget of $420,000"] },
      { title: "It shows what was stopped", text: "Knowing what to pause is a skill, and it saved money.", phrases: ["from $38 to $24 by pausing ads that did not sell"] },
      { title: "The award backs up a claim", text: "It is for email, the same work the first job describes.", phrases: ["a rewritten email series for past guests", "Best Email Campaign"] }
    ],
    hints: {
      summary: "Your job, your years of experience and what you have promoted. Then how you decide what works.",
      jobs: [
        ["What you promote, and the budget you manage.", "A campaign you ran, and what it did for sales or bookings.", "Something you stopped or changed, and the money it saved.", "Who you manage or brief."],
        ["What you wrote or posted, how often, and for whom.", "An audience you grew, from how many to how many.", "An event or offer you organized, and the result."]
      ],
      skills: ["The kinds of marketing you can run on your own.", "Ad, email and reporting tools you have used at work."]
    } },
  { key: "graphic-designer", role: "Graphic designer", field: "creative", level: "6 years", template: "salon",
    sectionOrder: ["summary", "experience", "projects", "skills", "education", "awards"], content: content("des", {
    name: "Leo Castellan", headline: "Graphic Designer", city: "Portland, OR", phone: "(503) 555-0152",
    summary: "Graphic designer with six years in packaging and brand identity. Starts from what the customer needs to read first, and delivers files printers can use without questions.",
    jobs: [
      ["Graphic Designer", "Fieldnote Studio", "Portland, OR", "2022", null, ["Design packaging and brand systems for 15 clients a year.", "Redesigned a tea range of 24 products, and shop orders grew by 31%.", "Created templates that cut the time for a new label from three days to one.", "Present work to clients and lead their feedback sessions."]],
      ["Junior Designer", "Rosewater Print Co.", "Salem, OR", "2020", "2022", ["Prepared 60 print files a month with fewer than 1% sent back.", "Drew 40 icons for a hospital wayfinding system.", "Retouched product photos for two yearly catalogs."]]
    ],
    education: [["B.F.A., Graphic Design", "Willamette School of Art", "2020"]],
    skills: [["Design", ["Brand identity", "Packaging", "Typography", "Print production"]], ["Software", ["Illustrator", "InDesign", "Photoshop", "Figma"]]],
    projects: [["Type for Small Shops", "Designer", "2024", ["Free set of price tags and signs, downloaded by 2,100 shops."]]],
    awards: [["Packaging Design, Silver", "Cascadia Design Awards", "2024"]] }),
    notes: [
      { title: "The design sold something", text: "Taste is hard to judge on a resume. Orders are not.", phrases: ["shop orders grew by 31%"] },
      { title: "It covers the unglamorous part", text: "Correct print files save money, and studios look for people who care.", phrases: ["60 print files a month with fewer than 1% sent back"] },
      { title: "Projects sit near the top", text: "For design work, what you made comes before where you studied.", phrases: ["Type for Small Shops", "downloaded by 2,100 shops"] },
      { title: "The page itself is calm", text: "A plain layout lets the words do their job. The portfolio can show the rest.", phrases: ["Brand identity", "Typography"] }
    ],
    hints: {
      summary: "Your job, your years of experience and what you design. Then how you work, in one line.",
      jobs: [
        ["What you design, and for how many clients or products.", "A redesign you did, and what changed afterwards.", "Something you made that saved the studio time.", "How you present work and handle feedback."],
        ["Files or pages you prepared, how many, and how accurate they were.", "Something you drew or built, and where it was used.", "Regular work you were trusted with."]
      ],
      skills: ["The kinds of design you can show in a portfolio.", "Design programs you use without help."]
    } },
  { key: "electrician", role: "Electrician", field: "trades", level: "9 years", template: "horizon",
    sectionOrder: ["summary", "certifications", "experience", "skills", "education", "languages"], content: content("ele", {
    name: "Daniel Vargas", headline: "Journeyman Electrician", city: "San Antonio, TX", phone: "(210) 555-0168",
    summary: "Journeyman electrician with nine years in homes, shops and light industry. Works safely, passes inspection the first time and leaves every site clean.",
    jobs: [
      ["Journeyman Electrician", "Mission Electric Services", "San Antonio, TX", "2021", null, ["Wire 30 new homes a year, and 97% pass inspection on the first visit.", "Upgraded lighting in 12 shops, which cut their power bills by about 40%.", "Lead a crew of three and train one apprentice each year.", "Worked five years without a lost-time injury."]],
      ["Apprentice Electrician", "Alamo Building Trades", "San Antonio, TX", "2017", "2021", ["Completed 8,000 hours of supervised work.", "Installed panels, conduit and outlets in 85 apartments.", "Traced and fixed faults on two service calls a day."]]
    ],
    education: [["Electrical Apprenticeship", "South Texas Trades Center", "2021"]],
    skills: [["Electrical", ["Residential wiring", "Panel upgrades", "Conduit bending", "Troubleshooting", "Blueprint reading"]], ["Safety", ["Lockout/tagout", "National Electrical Code"]]],
    certifications: [["Journeyman Electrician License", "Texas Department of Licensing and Regulation"], ["10-Hour Construction Safety", "OSHA Outreach Training Program"]],
    languages: [{ id: "ex-ele-lang-0", language: "Spanish", proficiency: "native" }, { id: "ex-ele-lang-1", language: "English", proficiency: "fluent" }] }),
    notes: [
      { title: "The license comes first", text: "Without it there is no job, so it sits right under the summary.", phrases: ["Journeyman Electrician License", "Texas Department of Licensing and Regulation"] },
      { title: "Quality has a number", text: "Passing inspection the first time saves a contractor money.", phrases: ["97% pass inspection on the first visit"] },
      { title: "Safety is a fact, not a promise", text: "Years without an injury can be checked.", phrases: ["five years without a lost-time injury"] },
      { title: "Training is counted in hours", text: "That is how the trade measures it.", phrases: ["8,000 hours of supervised work"] }
    ],
    hints: {
      summary: "Your trade and license level, your years of experience and the buildings you work in. Then one thing contractors can count on.",
      jobs: [
        ["What you install, how much of it, and how inspections go.", "An upgrade you did, and what the customer saved.", "Who you lead or train.", "Your safety record, if you can show it."],
        ["Hours or years of supervised work.", "What you installed, and in how many homes or sites.", "Repairs or service calls you handled."]
      ],
      skills: ["Work you are licensed and able to do.", "Safety rules and codes you work to."]
    } },
  { key: "warehouse", role: "Warehouse worker", field: "trades", level: "3 years", template: "frame", content: content("war", {
    name: "Kofi Asante", headline: "Warehouse Worker", city: "Louisville, KY", phone: "(502) 555-0141",
    summary: "Warehouse worker with three years in picking, packing and loading. Fast without mistakes, on time for every shift and trained on forklifts.",
    jobs: [
      ["Warehouse Associate", "Riverport Distribution", "Louisville, KY", "2024", null, ["Pick 140 items an hour with 99.7% accuracy. The team target is 120.", "Load up to 14 trucks a shift by forklift and pallet jack.", "Suggested a new shelf order that saved each picker 20 minutes a day.", "Train new staff on scanners and safe lifting."]],
      ["Stock Clerk", "Hometown Hardware", "Louisville, KY", "2023", "2024", ["Unloaded and shelved three deliveries a week.", "Counted 5,000 items each month and reported differences.", "Missed no shifts in 14 months."]]
    ],
    education: [["High School Diploma", "Fern Creek Community High School", "2023"]],
    skills: [["Warehouse", ["Order picking", "Packing", "Forklift", "Inventory counts", "Loading"]], ["Systems", ["RF scanners", "SAP"]]],
    certifications: [["10-Hour General Industry Safety", "OSHA Outreach Training Program"]] }),
    notes: [
      { title: "Speed sits next to accuracy", text: "Fast picking only helps when the orders are right.", phrases: ["140 items an hour with 99.7% accuracy"] },
      { title: "The target gives it meaning", text: "Now anyone can see that 140 is a good number.", phrases: ["The team target is 120."] },
      { title: "Being reliable is shown", text: "A clean attendance record says it better than the word “reliable”.", phrases: ["Missed no shifts in 14 months."] },
      { title: "Machines are named", text: "Employers search for the equipment you can already use.", phrases: ["by forklift and pallet jack", "RF scanners"] }
    ],
    hints: {
      summary: "Your job, your years of experience and the work you know. Then what a shift leader can count on you for.",
      jobs: [
        ["How much you pick, pack or load, and how accurately.", "Machines or vehicles you use.", "An idea of yours that saved time.", "Who you train, and on what."],
        ["Deliveries or stock you handled, and how often.", "Counts or checks you did.", "Your attendance, if it was good."]
      ],
      skills: ["Warehouse tasks you can start on day one.", "Scanners and stock systems you have used."]
    } },
  { key: "chef", role: "Chef", field: "trades", level: "8 years", template: "portrait", content: content("che", {
    name: "Amara Nwosu", headline: "Sous Chef", city: "New Orleans, LA", phone: "(504) 555-0195",
    summary: "Sous chef with eight years in busy restaurants and hotels. Runs a calm kitchen, keeps food costs down and writes menus that use the whole ingredient.",
    jobs: [
      ["Sous Chef", "The Copper Heron", "New Orleans, LA", "2022", null, ["Run a kitchen of 11 that serves 220 dinners on a Saturday.", "Lowered food cost from 34% to 28% with weekly counts and smaller orders.", "Created nine dishes for the current menu, including the two best sellers.", "Kept a health inspection score of 98 or higher for three years."]],
      ["Line Cook", "Magnolia Grand Hotel", "New Orleans, LA", "2018", "2022", ["Worked grill, sauté and cold stations for 150 covers a night.", "Trained eight cooks on station setup and food safety.", "Prepared banquets for up to 400 guests."]]
    ],
    education: [["Associate Degree, Culinary Arts", "Crescent City Culinary Institute", "2018"]],
    skills: [["Kitchen", ["Menu planning", "Food costing", "Ordering", "Team training", "Allergen control"]], ["Cooking", ["Grill", "Sauces", "Pastry basics", "Butchery"]]],
    certifications: [["ServSafe Food Protection Manager", "National Restaurant Association"]],
    awards: [["Best New Menu", "Gulf Table Awards", "2024"]] }),
    notes: [
      { title: "You can picture the kitchen", text: "Team size and dinners a night tell a head chef how busy it was.", phrases: ["a kitchen of 11 that serves 220 dinners on a Saturday", "150 covers a night"] },
      { title: "Food cost is the key number", text: "Owners look for it, and here it goes down.", phrases: ["from 34% to 28% with weekly counts and smaller orders"] },
      { title: "Clean kitchens get checked", text: "An inspection score is proof from someone outside.", phrases: ["a health inspection score of 98 or higher for three years"] },
      { title: "The dishes earned their place", text: "It says that guests chose them, not only that they were created.", phrases: ["including the two best sellers"] }
    ],
    hints: {
      summary: "Your position, your years of experience and the kitchens you know. Then how you run your section or team.",
      jobs: [
        ["How many people you lead, and how many meals you serve.", "Food cost or waste you lowered, and how.", "Dishes or menus you created, and how they sold.", "Inspection results, if they were good."],
        ["Stations you worked, and how many covers a night.", "Who you trained, and on what.", "Events or banquets you cooked for, and their size."]
      ],
      skills: ["Kitchen work you can manage without help.", "Stations and cooking you know well."]
    } },
  { key: "school-leaver", role: "School leaver", field: "first-job", level: "No regular job yet", template: "clarity",
    sectionOrder: ["summary", "education", "custom:example-section-0", "experience", "skills", "awards", "languages", "custom:example-section-1"], content: content("sch", {
    name: "Ruby Nguyen", headline: "Looking for a First Job in Retail", city: "Sacramento, CA", phone: "(916) 555-0122",
    summary: "High school graduate who has helped at a library, looked after neighbors’ children and led a school team. Looking for a first job in a shop, with weekends free.",
    jobs: [
      ["Babysitter", "Two local families", "Sacramento, CA", "2024", null, ["Look after three children aged four to nine, two evenings a week.", "Plan simple meals and homework time."]]
    ],
    education: [["High School Diploma, 3.4 GPA", "Riverbend High School", "2026"]],
    skills: [["People", ["Helping customers", "Listening", "Working in a team"]], ["Practical", ["Handling cash", "Google Docs", "Canva"]]],
    awards: [["Student Service Award", "Riverbend High School", "2026"]],
    languages: [{ id: "ex-sch-lang-0", language: "English", proficiency: "native" }, { id: "ex-sch-lang-1", language: "Vietnamese", proficiency: "conversational" }],
    sections: [
      ["Volunteering", [["Library Helper", "Oak Park Community Library", "2024", "2026", ["Helped about 30 visitors every Saturday to find books and use the computers.", "Sorted and shelved 200 returned books a week."]], ["Cake Sale Lead", "Riverbend High School", "2025", null, ["Raised $640 for new sports equipment with a team of six."]]]],
      ["Interests", [["Volleyball", "Captain of the school team, 2025 to 2026", null, null, []]]]
    ] }),
    notes: [
      { title: "Volunteering does the work of a job", text: "It has a place, dates and numbers, so it reads like experience.", phrases: ["Library Helper", "Helped about 30 visitors every Saturday", "Raised $640"] },
      { title: "Small jobs still count", text: "Families who trust you with their children are a good sign for an employer.", phrases: ["Look after three children aged four to nine, two evenings a week."] },
      { title: "It says when you can work", text: "Shops need weekends covered, so this answers their first question.", phrases: ["with weekends free"] },
      { title: "One interest, with a reason", text: "Being captain shows responsibility. A long list of hobbies would not.", phrases: ["Captain of the school team"] }
    ],
    hints: {
      summary: "What you finished, what you have helped with so far, and the job you want. Say when you can work.",
      titles: ["Small job, such as babysitting or garden work"],
      jobs: [["Who you helped, with what, and how often.", "Something you were trusted to do on your own."]],
      skills: ["What you are good at with people. Think of a time you did it.", "Things you can already use or do."]
    } }
];

export const exampleFields: Array<{ key: ExampleField; label: string }> = [
  { key: "office", label: "Office and finance" },
  { key: "sales", label: "Sales and service" },
  { key: "tech", label: "Tech" },
  { key: "creative", label: "Marketing and design" },
  { key: "care", label: "Health and education" },
  { key: "trades", label: "Trades and kitchens" },
  { key: "first-job", label: "First job" }
];

export function findExample(key: string | undefined) {
  return exampleResumes.find((example) => example.key === key);
}

/** "6 years of experience", or the level as it is when there are no years. */
export function experienceLabel({ level }: ExampleResume) {
  return /^\d+ years?$/.test(level) ? `${level} of experience` : level;
}

export function exampleLayout({ template, sectionOrder, content }: ExampleResume): BuilderLayout {
  const layout = layoutForTemplate(DEFAULT_BUILDER_LAYOUT, getTemplateDef(template));
  return { ...layout, sectionOrder: sectionOrder ?? [...layout.sectionOrder, ...content.customSections.map(({ id }) => `custom:${id}`)] };
}

const jobId = (index: number) => `example-job-${index}`;
const skillsId = (index: number) => `example-skills-${index}`;

/**
 * A new resume with the example's structure. Everything is built from blank entries, and only the template, section
 * order, section titles and skill headings are taken from the example, so none of its story can end up in someone's resume.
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
      languages: content.languages.length ? [{ id: "example-language", language: "", proficiency: "basic" }] : [],
      projects: content.projects.length ? [{ id: "example-project", name: "", technologies: [], bullets: [] }] : [],
      awards: content.awards.length ? [{ id: "example-award", title: "" }] : [],
      customSections: content.customSections.map(({ id, title }) => ({ id, title, entries: [{ id: `${id}-entry`, title: "", bullets: [] }] }))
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
    projects: example.projects.length ? [{ id: "hint-project", name: "Project name", role: "Your part in it", endDate: "Year", technologies: [], bullets: ["What you made, who it was for, and what happened."] }] : [],
    awards: example.awards.length ? [{ id: "hint-award", title: "Award name", issuer: "Who gave it", date: "Year" }] : [],
    customSections: example.customSections.map(({ id, title }) => {
      const preset = findSectionPreset(title);
      return { id, title, entries: [{ id: `${id}-hint`, title: preset?.entryTitle ?? "Title", subtitle: preset?.entrySubtitle, bullets: [] }] };
    })
  };
}
