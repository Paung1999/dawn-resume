import { layoutForTemplate, TemplateThumbnail, thumbnailContentFor } from "@/components/template-gallery";
import { getTemplateDef, type TemplateKey } from "@/lib/template-registry";
import { DEFAULT_BUILDER_LAYOUT } from "@/lib/types";

/** The picture of one template. In a file of its own, because drawing a resume needs every template and resume font. */
export default function LandingTemplate({ templateKey }: { templateKey: TemplateKey }) {
  const template = getTemplateDef(templateKey);
  return <TemplateThumbnail content={thumbnailContentFor(undefined, template)} layout={layoutForTemplate(DEFAULT_BUILDER_LAYOUT, template)} />;
}
