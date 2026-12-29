import { useRef, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/form-error";
import { StageSection, TextButton } from "@/components/builder-stage-layout";
import { api, ApiError } from "@/lib/api";
import { builderPhotoQueryKey, PHOTO_ACCEPT, PhotoFileError, preparePhotoFile, useBuilderPhoto } from "@/lib/resume-photo";
import { getTemplateDef, photoTemplateNames } from "@/lib/template-registry";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof PhotoFileError || error instanceof ApiError ? error.message : fallback;
}

/** The optional profile photo on the Heading step. Only templates marked "Photo" show it. */
export function BuilderPhotoCard({ resumeId, templateKey }: { resumeId: string; templateKey: string }) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const photo = useBuilderPhoto(resumeId);
  const template = getTemplateDef(templateKey);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const prepared = await preparePhotoFile(file);
      await api.uploadBuilderPhoto(resumeId, prepared);
      return prepared;
    },
    onMutate: () => { remove.reset(); },
    onSuccess: (prepared) => queryClient.setQueryData(builderPhotoQueryKey(resumeId), prepared)
  });

  const remove = useMutation({
    mutationFn: () => api.deleteBuilderPhoto(resumeId),
    onMutate: () => { upload.reset(); },
    onSuccess: () => queryClient.setQueryData(builderPhotoQueryKey(resumeId), null)
  });
  const error = upload.error ? errorMessage(upload.error, "The photo couldn't be uploaded. Try again.") : remove.error ? errorMessage(remove.error, "The photo couldn't be removed. Try again.") : undefined;

  const onFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the input so choosing the same file again still fires a change.
    event.target.value = "";
    if (file) upload.mutate(file);
  };

  const busy = upload.isPending || remove.isPending;
  const photoTemplates = photoTemplateNames().join(", ");

  return (
    <StageSection title="Profile photo" description={`Optional. Shown by the templates marked Photo: ${photoTemplates}.`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
          {photo.url
            ? <img src={photo.url} alt="Your profile photo" className="h-full w-full object-cover" />
            : photo.isLoading ? <span className="text-sm text-muted-foreground">Loading...</span> : <UserRound className="h-9 w-9 text-muted-foreground" aria-hidden="true" />}
        </div>
        <input ref={inputRef} id="builder-photo-input" type="file" accept={PHOTO_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFileChosen} />
        <Button type="button" variant="outline" className="text-base" aria-describedby={error ? "builder-photo-error" : undefined} disabled={busy} onClick={() => inputRef.current?.click()}>{upload.isPending ? "Uploading..." : photo.hasPhoto ? "Replace photo" : "Upload photo"}</Button>
        {photo.hasPhoto && <TextButton disabled={busy} onClick={() => remove.mutate()}>{remove.isPending ? "Removing..." : "Remove"}</TextButton>}
      </div>
      <FormError plain id="builder-photo-error" className="mb-3">{error}</FormError>
      {photo.isError && !error && <p className="mb-3 text-danger" role="alert">Your photo couldn't be loaded. Reload the page to try again.</p>}
      {photo.hasPhoto && !template.supportsPhoto && <p className="mb-3 text-warning">Your current template, {template.name}, doesn't show a photo. Pick one marked Photo on the Finish page.</p>}
      <p className="max-w-[60ch] text-muted-foreground">Photos are common in much of Europe, Asia and the Middle East, and usually left off in the US, UK, Canada and Australia. Use a JPEG, PNG or WebP. It's cropped to a square, and hidden details such as where it was taken are removed.</p>
    </StageSection>
  );
}
