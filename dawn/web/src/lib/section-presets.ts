/**
 * Ready-made sections for the More sections step. Each is saved as an ordinary section of the user's own, so the title can
 * be changed. The entry texts say what to write in the empty fields, and are never saved.
 */
export type SectionPreset = { title: string; description: string; entryTitle: string; entrySubtitle: string };

export const sectionPresets: SectionPreset[] = [
  { title: "Volunteering", description: "Unpaid work, with your part in it.", entryTitle: "Your role", entrySubtitle: "Organization" },
  { title: "Courses", description: "Training that fits the job, finished or under way.", entryTitle: "Course name", entrySubtitle: "Who ran it" },
  { title: "Publications", description: "Articles, papers or books with your name on them.", entryTitle: "Title of the piece", entrySubtitle: "Where it was published" },
  { title: "Talks", description: "Events where you spoke or taught.", entryTitle: "Title of the talk", entrySubtitle: "Event" },
  { title: "Memberships", description: "Professional groups you belong to.", entryTitle: "Your role, such as Member", entrySubtitle: "Name of the group" },
  { title: "Interests", description: "One or two that say something about how you work.", entryTitle: "Interest", entrySubtitle: "What you do or have achieved" },
  { title: "References", description: "Ask each person before you add them.", entryTitle: "Their name", entrySubtitle: "Their job and how to reach them" }
];

/** The ready-made section with this title, if the user hasn't renamed it. */
export function findSectionPreset(title: string) {
  const wanted = title.trim().toLowerCase();
  return sectionPresets.find((preset) => preset.title.toLowerCase() === wanted);
}
