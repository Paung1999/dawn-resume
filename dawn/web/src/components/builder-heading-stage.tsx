import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { isPopulated, emailError, phoneError, urlError } from "@/components/builder-stage-rules";
import { Field, StageIntro } from "@/components/builder-stage-layout";
import { BuilderPhotoCard } from "@/components/builder-photo-card";

/** `resumeId` and `templateKey` turn on the profile photo card; without them (as in isolated tests) it is left out. */
export function HeadingStage({ content, updateContent, errors, language, resumeId, templateKey }: { content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[]; language: BuilderLayout["spellcheckLanguage"]; resumeId?: string; templateKey?: string }) {
  const updateContact = (field: "name" | "headline" | "country" | "city" | "postcode" | "phone" | "email", value: string) => updateContent((current) => ({ ...current, contact: { ...current.contact, [field]: value } }));
  const nameError = !isPopulated(content.contact.name) ? "Full name is required." : undefined;
  const headlineError = !isPopulated(content.contact.headline) ? "Professional headline is required." : undefined;
  const countryValue = content.contact.country ?? content.contact.location ?? "";
  const countryError = !isPopulated(countryValue) ? "Country or region is required." : undefined;
  const emailFieldError = emailError(content.contact.email, true);
  const phoneFieldError = phoneError(content.contact.phone, true);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | undefined>();

  const addLink = () => {
    const label = linkLabel.trim();
    const url = linkUrl.trim();
    const error = !label ? "Add a label for the link." : urlError(url, true);
    if (error) {
      setLinkError(error);
      return;
    }
    updateContent((current) => ({ ...current, contact: { ...current.contact, links: [...(current.contact.links ?? []), { label, url }] } }));
    setLinkLabel("");
    setLinkUrl("");
    setLinkError(undefined);
  };

  return <StageIntro eyebrow="Step 1 of 7" title="How should employers reach you?" description="Add the contact details and professional context you want at the top of your resume." tip="Use a professional email address and a headline that accurately describes the work you want next." errors={errors}><div className="space-y-7"><Card><CardHeader><CardTitle className="text-base">Contact details</CardTitle><CardDescription>Fields marked with an asterisk are required to continue.</CardDescription></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2"><Field id="builder-name-field" label="Full name" required valid={!nameError} error={nameError}><Input id="builder-name-field" value={content.contact.name} onChange={(event) => updateContact("name", event.target.value)} placeholder="Your full name" autoComplete="name" aria-invalid={Boolean(nameError)} /></Field><Field id="builder-headline" label="Professional headline" required error={headlineError} valid={!headlineError}><Input id="builder-headline" value={content.contact.headline ?? ""} onChange={(event) => updateContact("headline", event.target.value)} placeholder="Product designer" aria-invalid={Boolean(headlineError)} spellCheck lang={language} /></Field><Field id="builder-country" label="Country or region" required error={countryError} valid={!countryError}><Input id="builder-country" value={countryValue} onChange={(event) => updateContact("country", event.target.value)} placeholder="Country or region" autoComplete="country-name" aria-invalid={Boolean(countryError)} /></Field><Field id="builder-city" label="City"><Input id="builder-city" value={content.contact.city ?? ""} onChange={(event) => updateContact("city", event.target.value)} placeholder="City" autoComplete="address-level2" /></Field><Field id="builder-postcode" label="Postcode" hint="Optional — leave this blank if it is not useful in your region."><Input id="builder-postcode" value={content.contact.postcode ?? ""} onChange={(event) => updateContact("postcode", event.target.value)} placeholder="Postcode" autoComplete="postal-code" /></Field><Field id="builder-phone" label="Phone" required error={phoneFieldError} valid={!phoneFieldError}><Input id="builder-phone" type="tel" value={content.contact.phone ?? ""} onChange={(event) => updateContact("phone", event.target.value)} placeholder="+1 555 0100" autoComplete="tel" aria-invalid={Boolean(phoneFieldError)} /></Field><Field id="builder-email" label="Email address" required error={emailFieldError} valid={!emailFieldError}><Input id="builder-email" type="email" value={content.contact.email ?? ""} onChange={(event) => updateContact("email", event.target.value)} placeholder="you@example.com" autoComplete="email" aria-invalid={Boolean(emailFieldError)} /></Field></CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">Links</CardTitle><CardDescription>Optional — add a portfolio, LinkedIn profile, or another professional link.</CardDescription></CardHeader><CardContent className="space-y-4">{(content.contact.links ?? []).map((link, index) => { const error = urlError(link.url); return <div key={`${link.label}-${index}`} className="rounded-xl border border-border p-4"><div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr_auto]"><Field id={`builder-link-label-${index}`} label="Label"><Input id={`builder-link-label-${index}`} value={link.label} onChange={(event) => updateContent((current) => ({ ...current, contact: { ...current.contact, links: current.contact.links?.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item) } }))} placeholder="LinkedIn" /></Field><Field id={`builder-link-url-${index}`} label="URL" error={error} valid={!error}><Input id={`builder-link-url-${index}`} type="url" value={link.url} onChange={(event) => updateContent((current) => ({ ...current, contact: { ...current.contact, links: current.contact.links?.map((item, itemIndex) => itemIndex === index ? { ...item, url: event.target.value } : item) } }))} placeholder="https://linkedin.com/in/you" aria-invalid={Boolean(error)} /></Field><Button type="button" size="icon" variant="ghost" className="mt-7" aria-label={`Remove ${link.label || `link ${index + 1}`}`} onClick={() => updateContent((current) => ({ ...current, contact: { ...current.contact, links: current.contact.links?.filter((_, itemIndex) => itemIndex !== index) } }))}><Trash2 className="h-4 w-4 text-danger" /></Button></div></div>; })}<div className="grid gap-4 rounded-xl border border-dashed border-input p-4 sm:grid-cols-[0.8fr_1.2fr_auto]"><Field id="builder-new-link-label" label="Label"><Input id="builder-new-link-label" value={linkLabel} onChange={(event) => { setLinkLabel(event.target.value); setLinkError(undefined); }} placeholder="Portfolio" /></Field><Field id="builder-new-link-url" label="URL" error={linkError}><Input id="builder-new-link-url" type="url" value={linkUrl} onChange={(event) => { setLinkUrl(event.target.value); setLinkError(undefined); }} placeholder="https://example.com" /></Field><Button type="button" variant="outline" className="mt-7" onClick={addLink}><Plus className="h-4 w-4" /> Add link</Button></div></CardContent></Card>{resumeId && templateKey && <BuilderPhotoCard resumeId={resumeId} templateKey={templateKey} />}</div></StageIntro>;
}
