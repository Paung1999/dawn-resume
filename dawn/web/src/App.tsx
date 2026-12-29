import { Suspense } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { usePageTitle } from "@/lib/use-page-title";
import { AppShell } from "@/components/app-shell";
import { BackLink, PAGE_TITLE } from "@/components/page-layout";
import { useAuth } from "@/lib/auth";
import { AuthPage } from "@/pages/auth";
import { AppLoader } from "@/components/app-loader";
import { LoadBoundary } from "@/components/load-boundary";
import { lazyPage } from "@/lib/pages";

// Signing in is the one page loaded with the app itself, because any signed-in address can lead there.
const AnalysisReportPage = lazyPage("/app/analyses/:analysisId", () => import("@/pages/analysis-report"), "AnalysisReportPage");
const CheckPage = lazyPage("/app/check", () => import("@/pages/check"), "CheckPage");
const HistoryRedirect = lazyPage("/app/analyses", () => import("@/pages/check"), "HistoryRedirect");
const ResumeCheckerRedirect = lazyPage("/app/checker", () => import("@/pages/check"), "ResumeCheckerRedirect");
const DashboardPage = lazyPage("/app", () => import("@/pages/dashboard"), "DashboardPage");
const ExamplesPage = lazyPage("/app/examples", () => import("@/pages/examples"), "ExamplesPage");
const ExampleDetailPage = lazyPage("/app/examples/:key", () => import("@/pages/examples"), "ExampleDetailPage");
const JobsPage = lazyPage("/app/jobs", () => import("@/pages/jobs"), "JobsPage");
const LandingPage = lazyPage("/", () => import("@/pages/landing"), "LandingPage");
const ForgotPasswordPage = lazyPage("/forgot-password", () => import("@/pages/password-reset"), "ForgotPasswordPage");
const ResetPasswordPage = lazyPage("/reset-password", () => import("@/pages/password-reset"), "ResetPasswordPage");
const ResumeCheckReportPage = lazyPage("/app/checker/:resumeCheckId", () => import("@/pages/resume-check-report"), "ResumeCheckReportPage");
const SettingsPage = lazyPage("/app/settings", () => import("@/pages/settings"), "SettingsPage");
const ResumeBuilderPage = lazyPage("/app/resumes/:resumeId/build/:stage", () => import("@/pages/resume-builder"), "ResumeBuilderPage");
const ResumeBuilderStartPage = lazyPage("/app/resumes/new", () => import("@/pages/resume-builder-start"), "ResumeBuilderStartPage");
const ResumeImportPage = lazyPage("/app/resumes/import/:sourceResumeId", () => import("@/pages/resume-import"), "ResumeImportPage");
const ResumeTailorPage = lazyPage("/app/analyses/:analysisId/tailor", () => import("@/pages/resume-tailor"), "ResumeTailorPage");
const CoverLetterPage = lazyPage("/app/jobs/:jobId/cover-letter", () => import("@/pages/cover-letter"), "CoverLetterPage");
const CoverLetterPrintPage = lazyPage("/print/cover-letter/:jobId", () => import("@/pages/cover-letter-print"), "CoverLetterPrintPage");
const ResumePrintPage = lazyPage("/print/resume/:resumeId", () => import("@/pages/resume-print"), "ResumePrintPage");

function ProtectedRoute() {
  const { user, loading, signedOut } = useAuth();
  const { pathname, search, hash } = useLocation();
  if (loading) return <AppLoader />;
  // Signing in leads back to the page that was asked for.
  return user ? <Outlet /> : <Navigate to="/login" replace state={signedOut ? undefined : { from: pathname + search + hash }} />;
}

function NotFound() {
  usePageTitle("Page not found");
  return <main className="app-shell flex min-h-screen items-center justify-center p-6 text-center"><div><h1 className={PAGE_TITLE}>Page not found</h1><p className="mt-2 text-lg text-muted-foreground">The link may be old, or the address mistyped.</p><BackLink to="/" className="mt-4">Go to the home page</BackLink></div></main>;
}

export function App() {
  const { pathname } = useLocation();
  return (
    <LoadBoundary resetKey={pathname} className="px-5 py-12 sm:px-8">
      <Suspense fallback={<AppLoader label="Loading" />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/print/resume/:resumeId" element={<ResumePrintPage />} />
          <Route path="/print/cover-letter/:jobId" element={<CoverLetterPrintPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/app" element={<DashboardPage />} />
              <Route path="/app/resumes/new" element={<ResumeBuilderStartPage />} />
              <Route path="/app/resumes/import/:sourceResumeId" element={<ResumeImportPage />} />
              <Route path="/app/resumes/:resumeId/build/:stage" element={<ResumeBuilderPage />} />
              <Route path="/app/examples" element={<ExamplesPage />} />
              <Route path="/app/examples/:key" element={<ExampleDetailPage />} />
              <Route path="/app/jobs" element={<JobsPage />} />
              <Route path="/app/jobs/:jobId/cover-letter" element={<CoverLetterPage />} />
              <Route path="/app/check" element={<CheckPage />} />
              <Route path="/app/checker" element={<ResumeCheckerRedirect />} />
              <Route path="/app/checker/:resumeCheckId" element={<ResumeCheckReportPage />} />
              <Route path="/app/analyses" element={<HistoryRedirect />} />
              <Route path="/app/analyses/:analysisId" element={<AnalysisReportPage />} />
              <Route path="/app/analyses/:analysisId/tailor" element={<ResumeTailorPage />} />
              <Route path="/app/settings" element={<SettingsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </LoadBoundary>
  );
}
