/** The development web build has no native web view, so it shows the print page in a frame. */
export function ResumeWebView({ url }: { url: string; onRetry: () => void }) {
  return <iframe title="Resume preview" src={url} style={{ flex: 1, border: 0, background: "#ffffff" }} />;
}
