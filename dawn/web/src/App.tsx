import { Link, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { usePageTitle } from "@/lib/use-page-title";
import { AppShell } from "@/components/app-shell";
import { BackLink, PAGE_TITLE } from "@/components/page-layout";
import { useAuth } from "@/lib/auth";
import { AuthPage } from "@/pages/auth";
import { AnalysisReportPage } from "@/pages/analysis-report";
import { CheckPage, HistoryRedirect, ResumeCheckerRedirect } from "@/pages/check";
import { DashboardPage } from "@/pages/dashboard";
import { ExampleDetailPage, ExamplesPage } from "@/pages/examples";
import { JobsPage } from "@/pages/jobs";
import { LandingPage } from "@/pages/landing";
import { ForgotPasswordPage, ResetPasswordPage } from "@/pages/password-reset";
import { ResumeCheckReportPage } from "@/pages/resume-check-report";
import { SettingsPage } from "@/pages/settings";
import { ResumeBuilderPage } from "@/pages/resume-builder";
import { ResumeBuilderStartPage } from "@/pages/resume-builder-start";
import { ResumeImportPage } from "@/pages/resume-import";
import { ResumeTailorPage } from "@/pages/resume-tailor";
import { CoverLetterPage } from "@/pages/cover-letter";
import { CoverLetterPrintPage } from "@/pages/cover-letter-print";
import { ResumePrintPage } from "@/pages/resume-print";
import { AppLoader } from "@/components/app-loader";

function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <AppLoader />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function NotFound() {
  usePageTitle("Page not found");
  return <main className="app-shell flex min-h-screen items-center justify-center p-6 text-center"><div><h1 className={PAGE_TITLE}>Page not found</h1><p className="mt-2 text-lg text-muted-foreground">The link may be old, or the address mistyped.</p><BackLink to="/" className="mt-4">Go to the home page</BackLink></div></main>;
}

export function App() {
  return (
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
  );
}
