import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";
import { EducationEditor } from "@/components/resume-editors/education-editor";
import { ExperienceEditor } from "@/components/resume-editors/experience-editor";
import { HeadingEditor } from "@/components/resume-editors/heading-editor";
import { SkillsEditor } from "@/components/resume-editors/skills-editor";
import { SummaryEditor } from "@/components/resume-editors/summary-editor";
import { AppText, Card, ErrorState, LoadingState, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { confirmAction } from "@/lib/confirm";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import {
  cleanEducation, cleanExperience, cleanSkills, headingErrors, isResumeSection, RESUME_SECTIONS, skillDrafts, type ResumeSection, type SkillGroupDraft
} from "@/lib/resume-edit";
import type { BuilderContent, BuilderResume } from "@/lib/types";

/** The whole resume while one section is edited. Skills are edited as text, so they have their own draft. */
type Draft = Pick<BuilderContent, "contact" | "summary" | "experience" | "education"> & { skills: SkillGroupDraft[] };

function draftOf(content: BuilderContent): Draft {
  return { contact: content.contact, summary: content.summary, experience: content.experience, education: content.education, skills: skillDrafts(content.skills) };
}

/** Only the edited section is sent, so saving never touches the rest of the resume. */
function patchOf(section: ResumeSection, draft: Draft): Partial<BuilderContent> {
  if (section === "heading") return { contact: draft.contact };
  if (section === "summary") return { summary: draft.summary.trim() };
  if (section === "experience") return { experience: cleanExperience(draft.experience) };
  if (section === "education") return { education: cleanEducation(draft.education) };
  return { skills: cleanSkills(draft.skills) };
}

export default function EditSectionScreen() {
  const { resumeId, section } = useLocalSearchParams<{ resumeId: string; section: string }>();
  // Start from the server's latest copy, not the one saved on the phone, so an edit made on the web isn't missed.
  const resume = useQuery({ queryKey: queryKeys.builderResume(resumeId), queryFn: () => dawnApi.getBuilderResume(resumeId), refetchOnMount: "always" });
  const label = RESUME_SECTIONS.find((item) => item.key === section)?.label;

  return (
    <>
      <Stack.Screen options={{ title: label ?? "Edit" }} />
      {!isResumeSection(section) ? <Screen><ErrorState message="This section can't be edited here." /></Screen>
        : resume.data && resume.isFetchedAfterMount ? <SectionForm key={section} resume={resume.data} section={section} />
          : resume.isFetching || resume.isPending ? <Screen><LoadingState message="Loading this section..." /></Screen>
            : <Screen><ErrorState message="This resume could not be loaded." onRetry={() => void resume.refetch()} /></Screen>}
    </>
  );
}

function SectionForm({ resume, section }: { resume: BuilderResume; section: ResumeSection }) {
  const queryClient = useQueryClient();
  const [start, setStart] = useState(resume);
  const [draft, setDraft] = useState(() => draftOf(resume.content));
  const [done, setDone] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const patch = patchOf(section, draft);
  const changed = JSON.stringify(patch) !== JSON.stringify(patchOf(section, draftOf(start.content)));
  const errors = section === "heading" ? headingErrors(draft.contact) : [];

  function store(updated: BuilderResume) {
    queryClient.setQueryData(queryKeys.builderResume(updated.id), updated);
    void queryClient.invalidateQueries({ queryKey: queryKeys.builderResumes });
  }

  const save = useMutation({
    mutationFn: ({ overwrite }: { overwrite: boolean }) =>
      dawnApi.updateBuilderResume(resume.id, { content: patch, ...(overwrite ? {} : { expectedUpdatedAt: start.updatedAt }) }),
    onSuccess: (updated) => {
      store(updated);
      setDone(true);
    }
  });
  const reload = useMutation({
    mutationFn: () => dawnApi.getBuilderResume(resume.id),
    onSuccess: (latest) => {
      store(latest);
      setStart(latest);
      setDraft(draftOf(latest.content));
      save.reset();
    }
  });

  // Leave only after the "unsaved changes" guard has been switched off.
  useEffect(() => {
    if (done) router.back();
  }, [done]);
  usePreventRemove(changed && !done && !leaving, ({ repeat }) => {
    void confirmAction("Leave without saving?", "Your changes to this section will be lost.", "Leave").then((leave) => {
      if (!leave) return;
      setLeaving(true);
      repeat();
    });
  });

  const conflict = save.error instanceof ApiError && save.error.code === "RESUME_EDIT_CONFLICT";

  return (
    <Screen>
      {section === "heading" ? <HeadingEditor value={draft.contact} onChange={(contact) => setDraft((current) => ({ ...current, contact }))} />
        : section === "summary" ? <SummaryEditor value={draft.summary} onChange={(summary) => setDraft((current) => ({ ...current, summary }))} />
          : section === "experience" ? <ExperienceEditor value={draft.experience} onChange={(experience) => setDraft((current) => ({ ...current, experience }))} />
            : section === "education" ? <EducationEditor value={draft.education} onChange={(education) => setDraft((current) => ({ ...current, education }))} />
              : <SkillsEditor value={draft.skills} onChange={(skills) => setDraft((current) => ({ ...current, skills }))} />}

      {conflict ? (
        <Card tone="warning">
          <AppText variant="subheading">This resume was changed somewhere else</AppText>
          <AppText variant="small">Keep your version of this section, or load the latest one and lose the changes you just made. Other sections stay as they are either way.</AppText>
          <Button label="Keep my version" loading={save.isPending} onPress={() => save.mutate({ overwrite: true })} />
          <Button label="Load the latest" variant="secondary" loading={reload.isPending} onPress={() => reload.mutate()} />
        </Card>
      ) : save.error ? (
        <Notice tone="danger" icon="alert-triangle">{save.error instanceof ApiError ? save.error.message : "Could not save this section."}</Notice>
      ) : null}
      {reload.error ? <Notice tone="danger">Could not load the latest version. Check your connection.</Notice> : null}

      {conflict ? null : (
        <Button label="Save" loading={save.isPending} disabled={!changed || errors.length > 0} onPress={() => save.mutate({ overwrite: false })} />
      )}
    </Screen>
  );
}
