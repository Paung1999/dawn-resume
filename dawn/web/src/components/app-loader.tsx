/**
 * Full-page loader shown while the session is restored.
 * The D mark is drawn inline (traced from public/dawn-logo-transparent.png) so its speed lines can animate.
 * Animation lives in styles.css under "App loader".
 */
export function AppLoader({ label = "Preparing your workspace" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="app-loader flex min-h-screen flex-col items-center justify-center bg-background">
      <svg viewBox="0 0 580 440" className="h-[73px] w-24" aria-hidden="true">
        <defs>
          <linearGradient id="app-loader-d" x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor="#00f0c8" />
            <stop offset="1" stopColor="#00b4e6" />
          </linearGradient>
          <linearGradient id="app-loader-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#5ef0ff" />
            <stop offset="1" stopColor="#10dfe0" />
          </linearGradient>
        </defs>
        <path
          className="app-loader-mark"
          fill="url(#app-loader-d)"
          d="M122 38H390C490 38 572 120 572 223C572 326 490 408 380 408H196L292 310H340C395 310 440 270 440 218C440 168 400 130 350 130H205Z"
        />
        <path className="app-loader-line" fill="url(#app-loader-line)" d="M136 208L165 174H376L348 208Z" />
        <path className="app-loader-line" fill="url(#app-loader-line)" d="M90 264L120 230H326L298 264Z" />
        <path className="app-loader-line" fill="url(#app-loader-line)" d="M36 328L68 290H274L246 328Z" />
      </svg>
      <p className="mt-5 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
