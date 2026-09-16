import type { ComponentType, ReactNode } from "react";
import { formatRange, toDocumentView } from "@/lib/resume-document";
import { cn } from "@/lib/utils";

function PreviewSection({
  title,
  accent,
  children
}: {
  title: string;
  accent?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="resume-section">
      <h2 className={cn("resume-section-title", accent && "resume-section-title-accent")}>{title}</h2>
      {children}
    </section>
  );
}

function StandardResumePreview({ content, templateKey }: { content: Record<string, unknown>; templateKey: string }) {
  const view = toDocumentView(content);
  const modern = templateKey === "modern";
  const editorial = templateKey === "editorial";
  return (
    <article
      id="resume-preview"
      className={cn(
        "resume-paper",
        modern && "resume-paper-modern",
        editorial && "resume-paper-editorial"
      )}
    >
      <header className="resume-header">
        {view.headerName ? <h1 className="resume-name">{view.headerName}</h1> : null}
        {view.headerHeadline ? <p className={cn("resume-headline", modern && "resume-headline-accent")}>{view.headerHeadline}</p> : null}
        {view.contactLine ? <p className="resume-contact">{view.contactLine}</p> : null}
      </header>
      {view.summary ? <PreviewSection title="Profile" accent={modern}><p>{view.summary}</p></PreviewSection> : null}
      {view.experience.length > 0 ? (
        <PreviewSection title="Experience" accent={modern}>
          <div className="resume-stack">
            {view.experience.map((item, index) => (
              <div key={`${item.title}-${item.company}-${index}`}>
                <div className="resume-entry">
                  <div>
                    {item.title ? <h3 className="resume-entry-title">{item.title}</h3> : null}
                    {[item.company, item.location].filter(Boolean).length ? (
                      <p className="resume-entry-meta">{[item.company, item.location].filter(Boolean).join(" · ")}</p>
                    ) : null}
                  </div>
                  {formatRange(item.startDate, item.endDate, item.current) ? (
                    <span className="resume-dates">{formatRange(item.startDate, item.endDate, item.current)}</span>
                  ) : null}
                </div>
                {item.bullets.length > 0 ? (
                  <ul className="resume-bullets">
                    {item.bullets.map((bullet, bulletIndex) => <li key={bullet + bulletIndex}>{bullet}</li>)}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </PreviewSection>
      ) : null}
      {view.education.length > 0 ? (
        <PreviewSection title="Education" accent={modern}>
          <div className="resume-stack">
            {view.education.map((item, index) => (
              <div key={`${item.school}-${item.degree}-${index}`} className="resume-entry">
                <div>
                  {item.degree ? <h3 className="resume-entry-title">{item.degree}</h3> : null}
                  {[item.school, item.location].filter(Boolean).length ? (
                    <p>{[item.school, item.location].filter(Boolean).join(" · ")}</p>
                  ) : null}
                  {item.details ? <p className="resume-entry-meta">{item.details}</p> : null}
                </div>
                {formatRange(item.startDate, item.endDate) ? (
                  <span className="resume-dates">{formatRange(item.startDate, item.endDate)}</span>
                ) : null}
              </div>
            ))}
          </div>
        </PreviewSection>
      ) : null}
      {view.skillGroups.length > 0 ? (
        <PreviewSection title="Skills" accent={modern}>
              <div className="resume-skill-groups">
                {view.skillGroups.map((group, index) => (
                  <div className="resume-skill-row" key={`${group.category}-${index}`}>
                    {group.category ? <span className="resume-skill-label">{group.category}</span> : null}
                    <span className="resume-skill-items">{group.items.join(" · ")}</span>
                  </div>
                ))}
          </div>
        </PreviewSection>
      ) : null}
      {view.projects.length > 0 ? (
        <PreviewSection title="Projects" accent={modern}>
          <div className="resume-stack">
            {view.projects.map((project, index) => (
              <div key={`${project.name}-${index}`}>
                {project.name || project.link ? (
                  <h3 className="resume-entry-title">
                    {project.name}
                    {project.link ? <span className="resume-link">{project.link}</span> : null}
                  </h3>
                ) : null}
                {project.description ? <p>{project.description}</p> : null}
                {project.bullets.length > 0 ? (
                  <ul className="resume-bullets">
                    {project.bullets.map((bullet, bulletIndex) => <li key={bullet + bulletIndex}>{bullet}</li>)}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </PreviewSection>
      ) : null}
      {view.certifications.length > 0 ? (
        <PreviewSection title="Certifications" accent={modern}>
          <ul className="resume-bullets">{view.certifications.map((item) => <li key={item}>{item}</li>)}</ul>
        </PreviewSection>
      ) : null}
      {view.awards.length > 0 ? (
        <PreviewSection title="Awards" accent={modern}>
          <ul className="resume-bullets">{view.awards.map((item) => <li key={item}>{item}</li>)}</ul>
        </PreviewSection>
      ) : null}
      {view.languages.length > 0 ? (
        <PreviewSection title="Languages" accent={modern}>
          <p>{view.languages.join(" · ")}</p>
        </PreviewSection>
      ) : null}
    </article>
  );
}

type ResumePreviewProps = { content: Record<string, unknown> };

function TwoColumnResumePreview({ content }: ResumePreviewProps) {
  const view = toDocumentView(content);
  return (
    <article id="resume-preview" className="resume-paper resume-paper-two-column">
      <header className="resume-header">
        {view.headerName ? <h1 className="resume-name">{view.headerName}</h1> : null}
        {view.headerHeadline ? <p className="resume-headline">{view.headerHeadline}</p> : null}
        {view.contactLine ? <p className="resume-contact">{view.contactLine}</p> : null}
      </header>
      <div className="resume-two-column-grid">
        <main className="resume-two-column-main">
          {view.summary ? <PreviewSection title="Profile"><p>{view.summary}</p></PreviewSection> : null}
          {view.experience.length > 0 ? (
            <PreviewSection title="Experience">
              <div className="resume-stack">
                {view.experience.map((item, index) => (
                  <div key={`${item.title}-${item.company}-${index}`}>
                    <div className="resume-entry">
                      <div>
                        {item.title ? <h3 className="resume-entry-title">{item.title}</h3> : null}
                        {[item.company, item.location].filter(Boolean).length ? <p className="resume-entry-meta">{[item.company, item.location].filter(Boolean).join(" · ")}</p> : null}
                      </div>
                      {formatRange(item.startDate, item.endDate, item.current) ? <span className="resume-dates">{formatRange(item.startDate, item.endDate, item.current)}</span> : null}
                    </div>
                    {item.bullets.length > 0 ? <ul className="resume-bullets">{item.bullets.map((bullet, bulletIndex) => <li key={bullet + bulletIndex}>{bullet}</li>)}</ul> : null}
                  </div>
                ))}
              </div>
            </PreviewSection>
          ) : null}
          {view.education.length > 0 ? (
            <PreviewSection title="Education">
              <div className="resume-stack">
                {view.education.map((item, index) => (
                  <div key={`${item.school}-${item.degree}-${index}`} className="resume-entry">
                    <div>
                      {item.degree ? <h3 className="resume-entry-title">{item.degree}</h3> : null}
                      {[item.school, item.location].filter(Boolean).length ? <p>{[item.school, item.location].filter(Boolean).join(" · ")}</p> : null}
                      {item.details ? <p className="resume-entry-meta">{item.details}</p> : null}
                    </div>
                    {formatRange(item.startDate, item.endDate) ? <span className="resume-dates">{formatRange(item.startDate, item.endDate)}</span> : null}
                  </div>
                ))}
              </div>
            </PreviewSection>
          ) : null}
          {view.projects.length > 0 ? (
            <PreviewSection title="Projects">
              <div className="resume-stack">
                {view.projects.map((project, index) => (
                  <div key={`${project.name}-${index}`}>
                    {project.name || project.link ? <h3 className="resume-entry-title">{project.name}{project.link ? <span className="resume-link">{project.link}</span> : null}</h3> : null}
                    {project.description ? <p>{project.description}</p> : null}
                    {project.bullets.length > 0 ? <ul className="resume-bullets">{project.bullets.map((bullet, bulletIndex) => <li key={bullet + bulletIndex}>{bullet}</li>)}</ul> : null}
                  </div>
                ))}
              </div>
            </PreviewSection>
          ) : null}
        </main>
        <aside className="resume-two-column-sidebar">
          {view.skillGroups.length > 0 ? (
            <PreviewSection title="Skills">
              <div className="resume-skill-groups">
                {view.skillGroups.map((group, index) => <div className="resume-skill-row" key={`${group.category}-${index}`}>{group.category ? <span className="resume-skill-label">{group.category}</span> : null}<span className="resume-skill-items">{group.items.join(" · ")}</span></div>)}
              </div>
            </PreviewSection>
          ) : null}
          {view.certifications.length > 0 ? <PreviewSection title="Certifications"><ul className="resume-bullets">{view.certifications.map((item) => <li key={item}>{item}</li>)}</ul></PreviewSection> : null}
          {view.languages.length > 0 ? <PreviewSection title="Languages"><p>{view.languages.join(" · ")}</p></PreviewSection> : null}
          {view.awards.length > 0 ? <PreviewSection title="Awards"><ul className="resume-bullets">{view.awards.map((item) => <li key={item}>{item}</li>)}</ul></PreviewSection> : null}
        </aside>
      </div>
    </article>
  );
}

export const resumePreviewRegistry: Record<string, ComponentType<ResumePreviewProps>> = {
  classic: (props) => <StandardResumePreview {...props} templateKey="classic" />,
  modern: (props) => <StandardResumePreview {...props} templateKey="modern" />,
  editorial: (props) => <StandardResumePreview {...props} templateKey="editorial" />,
  "two-column": TwoColumnResumePreview
};

export function BuilderResumePreview({ content, templateKey }: { content: Record<string, unknown>; templateKey: string }) {
  const Preview = resumePreviewRegistry[templateKey] ?? resumePreviewRegistry.classic;
  return <Preview content={content} />;
}
