# dawn Product Decisions to Confirm

The architecture does not need to change for these decisions. Proposed defaults are included so implementation can continue while the product is refined.

1. **Resume upload formats** — proposed default: PDF, DOCX, and TXT for the first release. Should DOC/DOCX, images, or other formats also be accepted?
2. **Job-specific scoring** — proposed default: require a job description for the full ATS score, while also offering a standalone resume health check. Should the first version require a job description?
3. **Builder export formats** — proposed default: PDF, DOCX, and plain text. Are these the required formats, or should HTML/Markdown also be included?
4. **Template direction** — proposed default: two modern templates plus an ATS-safe mode. Do you want a specific visual style, such as minimalist, editorial, or bold/creative?
5. **Imported resume conversion** — decided: uploads and Builder resumes stay separate. "Edit in Builder" shows what dawn read on a review page, and a new Builder resume is created only after the user confirms. The upload is never changed.
6. **AI rewriting** — proposed default: recommendations first; AI rewrites require user review and confirmation. Should rewrite suggestions be part of the first web release?
7. **Upload limits and privacy** — proposed default: configure file size/page limits and retain originals until the user deletes them. What maximum file size and retention behavior do you want?
