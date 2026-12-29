import { useState } from "react";
import { X } from "lucide-react";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isPopulated, emailError, phoneError, urlError } from "@/components/builder-stage-rules";
import { Field, FieldGrid, StageIntro, StageSection, type UpdateContent } from "@/components/builder-stage-layout";
import { BuilderPhotoCard } from "@/components/builder-photo-card";

type ContactLink = { label: string; url: string };
const LINK_ROW = "grid gap-4 border-b border-border py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]";

/** `resumeId` and `templateKey` turn on the profile photo; without them (as in isolated tests) it is left out. */
export function HeadingStage({ content, updateContent, language, resumeId, templateKey }: { content: BuilderContent; updateContent: UpdateContent; language: BuilderLayout["spellcheckLanguage"]; resumeId?: string; templateKey?: string }) {
  const { contact } = content;
  const updateContact = (patch: Partial<BuilderContent["contact"]>) => updateContent((current) => ({ ...current, contact: { ...current.contact, ...patch } }));
  const updateLinks = (change: (links: ContactLink[]) => ContactLink[]) => updateContent((current) => ({ ...current, contact: { ...current.contact, links: change(current.contact.links ?? []) } }));
  const nameError = !isPopulated(contact.name) ? "Full name is required." : undefined;
  const headlineError = !isPopulated(contact.headline) ? "Professional headline is required." : undefined;
  const country = contact.country ?? contact.location ?? "";
  const countryError = !isPopulated(country) ? "Country or region is required." : undefined;
  const emailFieldError = emailError(contact.email, true);
  const phoneFieldError = phoneError(contact.phone, true);
  const [newLink, setNewLink] = useState<ContactLink>({ label: "", url: "" });
  const [linkError, setLinkError] = useState<{ field: "label" | "url"; message: string } | undefined>();
  const editNewLink = (patch: Partial<ContactLink>) => { setNewLink((current) => ({ ...current, ...patch })); setLinkError(undefined); };

  const addLink = () => {
    const link = { label: newLink.label.trim(), url: newLink.url.trim() };
    const field = link.label ? "url" : "label";
    const message = link.label ? urlError(link.url, true) : "Add a label for the link.";
    if (message) {
      setLinkError({ field, message });
      document.getElementById(`builder-new-link-${field}`)?.focus();
      return;
    }
    updateLinks((links) => [...links, link]);
    editNewLink({ label: "", url: "" });
  };

  return (
    <StageIntro title="Heading" description="Who you are and how to reach you. This goes at the top of the page.">
      <div className="border-y border-b-border border-t-foreground py-[1.375rem]">
        <FieldGrid>
          <Field id="builder-name-field" label="Full name" required error={nameError}><Input id="builder-name-field" value={contact.name} onChange={(event) => updateContact({ name: event.target.value })} autoComplete="name" /></Field>
          <Field id="builder-headline" label="Professional headline" required error={headlineError}><Input id="builder-headline" value={contact.headline ?? ""} onChange={(event) => updateContact({ headline: event.target.value })} placeholder="Product designer" spellCheck lang={language} /></Field>
          <Field id="builder-email" label="Email address" required error={emailFieldError}><Input id="builder-email" type="email" value={contact.email ?? ""} onChange={(event) => updateContact({ email: event.target.value })} placeholder="you@example.com" autoComplete="email" /></Field>
          <Field id="builder-phone" label="Phone" required error={phoneFieldError}><Input id="builder-phone" type="tel" value={contact.phone ?? ""} onChange={(event) => updateContact({ phone: event.target.value })} placeholder="+1 555 0100" autoComplete="tel" /></Field>
          <Field id="builder-country" label="Country or region" required error={countryError}><Input id="builder-country" value={country} onChange={(event) => updateContact({ country: event.target.value })} autoComplete="country-name" /></Field>
          <Field id="builder-city" label="City"><Input id="builder-city" value={contact.city ?? ""} onChange={(event) => updateContact({ city: event.target.value })} autoComplete="address-level2" /></Field>
          <Field id="builder-postcode" label="Postcode"><Input id="builder-postcode" value={contact.postcode ?? ""} onChange={(event) => updateContact({ postcode: event.target.value })} autoComplete="postal-code" /></Field>
        </FieldGrid>
      </div>

      <StageSection title="Links" description="Your LinkedIn profile, portfolio or code, if you have one.">
        {(contact.links ?? []).map((link, index) => {
          const error = urlError(link.url, true);
          const edit = (patch: Partial<ContactLink>) => updateLinks((links) => links.map((item, position) => position === index ? { ...item, ...patch } : item));
          return (
            <div key={index} className={LINK_ROW}>
              <Field id={`builder-link-label-${index}`} label="Label"><Input id={`builder-link-label-${index}`} value={link.label} onChange={(event) => edit({ label: event.target.value })} /></Field>
              <Field id={`builder-link-url-${index}`} label="URL" error={error}><Input id={`builder-link-url-${index}`} type="url" value={link.url} onChange={(event) => edit({ url: event.target.value })} /></Field>
              <Button type="button" size="icon" variant="ghost" className="h-11 w-11 text-muted-foreground sm:mt-[1.6875rem]" aria-label={`Remove ${link.label || `link ${index + 1}`}`} onClick={() => { updateLinks((links) => links.filter((_, position) => position !== index)); document.getElementById("builder-new-link-label")?.focus(); }}><X className="h-5 w-5" /></Button>
            </div>
          );
        })}
        <div className={LINK_ROW}>
          <Field id="builder-new-link-label" label="Label" error={linkError?.field === "label" ? linkError.message : undefined}><Input id="builder-new-link-label" value={newLink.label} onChange={(event) => editNewLink({ label: event.target.value })} placeholder="LinkedIn" /></Field>
          <Field id="builder-new-link-url" label="URL" error={linkError?.field === "url" ? linkError.message : undefined}><Input id="builder-new-link-url" type="url" value={newLink.url} onChange={(event) => editNewLink({ url: event.target.value })} placeholder="https://linkedin.com/in/you" /></Field>
          <Button type="button" variant="outline" className="justify-self-start text-base sm:mt-[1.6875rem]" onClick={addLink}>Add link</Button>
        </div>
      </StageSection>
      {resumeId && templateKey && <BuilderPhotoCard resumeId={resumeId} templateKey={templateKey} />}
    </StageIntro>
  );
}
