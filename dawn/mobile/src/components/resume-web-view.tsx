import { useState } from "react";
import { StyleSheet, View } from "react-native";
import WebView from "react-native-webview";
import { ErrorState, LoadingState } from "./ui";

/** A4 at 96 dpi: the page is laid out at its real width, then zoomed out to fit the phone. */
const PAGE_WIDTH = 794;

/**
 * Fits the page to the screen, then reports when the resume is drawn (or that the page said the link is invalid).
 * The page is the web app's own print page, so it looks exactly like the PDF.
 */
const FIT_AND_REPORT = `(function () {
  var viewport = document.querySelector('meta[name="viewport"]');
  if (viewport) viewport.setAttribute("content", "width=${PAGE_WIDTH}, minimum-scale=0.2, maximum-scale=4, user-scalable=yes");
  document.documentElement.style.background = document.body.style.background = "#ffffff";
  var started = Date.now();
  var timer = setInterval(function () {
    var ready = document.querySelector('[data-resume-print-ready="true"]');
    var failed = document.querySelector(".resume-print-error") || Date.now() - started > 30000;
    if (!ready && !failed) return;
    clearInterval(timer);
    window.ReactNativeWebView.postMessage(ready ? "ready" : "failed");
  }, 150);
})(); true;`;

export function ResumeWebView({ url, onRetry }: { url: string; onRetry: () => void }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const origin = new URL(url).origin;

  if (status === "failed") {
    return <View style={styles.message}><ErrorState message="The preview could not be opened. Check your connection and try again." onRetry={onRetry} /></View>;
  }
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <WebView
        source={{ uri: url }}
        accessibilityLabel="Resume preview"
        injectedJavaScript={FIT_AND_REPORT}
        onMessage={(event) => setStatus(event.nativeEvent.data === "ready" ? "ready" : "failed")}
        onError={() => setStatus("failed")}
        onHttpError={(event) => {
          if (event.nativeEvent.url.startsWith(`${origin}/print/`)) setStatus("failed");
        }}
        // Only the print page itself may open here. Links inside the resume do nothing in the preview.
        onShouldStartLoadWithRequest={(request) => request.url.startsWith(`${origin}/print/resume/`)}
        // Without this, Android opens links that ask for a new window in the browser, skipping the rule above.
        setSupportMultipleWindows={false}
        // Leaves no copy of the resume in the browser's cache.
        incognito
        cacheEnabled={false}
        setBuiltInZoomControls
        setDisplayZoomControls={false}
        // The phone's text size setting must not change the resume's layout.
        textZoom={100}
      />
      {status === "loading" ? <View style={styles.cover}><LoadingState message="Preparing your preview..." /></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  message: { flex: 1, padding: 16 },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: "#FFFFFF", justifyContent: "center" }
});
