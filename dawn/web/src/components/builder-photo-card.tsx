import { useRef, useState, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImageUp, Loader2, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";
import { builderPhotoQueryKey, PHOTO_ACCEPT, PhotoFileError, preparePhotoFile, useBuilderPhoto } from "@/lib/resume-photo";
import { getTemplateDef, photoTemplateNames } from "@/lib/template-registry";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof PhotoFileError || error instanceof ApiError ? error.message : fallback;
}

/** Optional profile photo on the Heading step. Only templates marked "Photo" show it. */
export function BuilderPhotoCard({ resumeId, templateKey }: { resumeId: string; templateKey: string }) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const photo = useBuilderPhoto(resumeId);
  const [error, setError] = useState<string>();
  const template = getTemplateDef(templateKey);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const prepared = await preparePhotoFile(file);
      await api.uploadBuilderPhoto(resumeId, prepared);
      return prepared;
    },
    onMutate: () => setError(undefined),
    onSuccess: (prepared) => queryClient.setQueryData(builderPhotoQueryKey(resumeId), prepared),
    onError: (uploadError) => setError(errorMessage(uploadError, "The photo couldn't be uploaded. Try again."))
  });

  const remove = useMutation({
    mutationFn: () => api.deleteBuilderPhoto(resumeId),
    onMutate: () => setError(undefined),
    onSuccess: () => queryClient.setQueryData(builderPhotoQueryKey(resumeId), null),
    onError: (removeError) => setError(errorMessage(removeError, "The photo couldn't be removed. Try again."))
  });

  const onFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the input so choosing the same file again still fires a change.
    event.target.value = "";
    if (file) upload.mutate(file);
  };

  const busy = upload.isPending || remove.isPending;
  const photoTemplates = photoTemplateNames().join(", ");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Profile photo</CardTitle>
        <CardDescription>Optional. Shown by the templates marked Photo: {photoTemplates}.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-muted">
            {photo.url
              ? <img src={photo.url} alt="Your profile photo" className="h-full w-full object-cover" />
              : photo.isLoading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading photo" /> : <UserRound className="h-9 w-9 text-muted-foreground" aria-hidden="true" />}
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={inputRef} id="builder-photo-input" type="file" accept={PHOTO_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFileChosen} />
            <Button type="button" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
              {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}
              {upload.isPending ? "Uploading..." : photo.hasPhoto ? "Replace photo" : "Upload photo"}
            </Button>
            {photo.hasPhoto && (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => remove.mutate()}>
                {remove.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-danger" />}
                {remove.isPending ? "Removing..." : "Remove"}
              </Button>
            )}
          </div>
        </div>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        {photo.isError && !error && <p className="text-sm text-danger" role="alert">Your photo couldn't be loaded. Reload the page to try again.</p>}
        <p className="text-xs leading-5 text-muted-foreground">JPEG, PNG, or WebP. It's cropped to a square and resized before upload, which also removes hidden details such as where it was taken.</p>
        {photo.hasPhoto && !template.supportsPhoto && (
          <p className="text-xs leading-5 text-warning">Your current template, {template.name}, doesn't show a photo. Pick a template marked Photo in Finalize to show it.</p>
        )}
        <p className="rounded-xl bg-surface-muted px-3 py-2 text-xs leading-5 text-muted-foreground">Photos are common on resumes in much of Europe, Asia, and the Middle East. In the US, UK, Canada, and Australia they're usually left off. You can hide the photo in Finalize without deleting it.</p>
      </CardContent>
    </Card>
  );
}
