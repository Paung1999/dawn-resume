import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/lib/auth";
import { AuthPage } from "@/pages/auth";
import { AnalysisReportPage } from "@/pages/analysis-report";
import { AnalysesPage } from "@/pages/analyses";
import { CheckPage } from "@/pages/check";
import { DashboardPage } from "@/pages/dashboard";
import { JobsPage } from "@/pages/jobs";
import { LandingPage } from "@/pages/landing";
import { ResumeEditorPage } from "@/pages/resume-editor";
import { ResumeCheckerPage } from "@/pages/resume-checker";
import { ResumeCheckReportPage } from "@/pages/resume-check-report";
import { ResumesPage } from "@/pages/resumes";
import { SettingsPage } from "@/pages/settings";

function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading dawn...</div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function NotFound() {
  return <div className="flex min-h-screen items-center justify-center p-6 text-center"><div><p className="eyebrow">404</p><h1 className="mt-2 text-3xl font-semibold">That page drifted away.</h1><a className="mt-5 inline-block text-sm text-teal-700 hover:underline" href="/">Return home</a></div></div>;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/app" element={<DashboardPage />} />
          <Route path="/app/resumes" element={<ResumesPage />} />
          <Route path="/app/resumes/new" element={<ResumesPage />} />
          <Route path="/app/resumes/:resumeId" element={<ResumeEditorPage />} />
          <Route path="/app/jobs" element={<JobsPage />} />
          <Route path="/app/check" element={<CheckPage />} />
          <Route path="/app/checker" element={<ResumeCheckerPage />} />
          <Route path="/app/checker/:resumeCheckId" element={<ResumeCheckReportPage />} />
          <Route path="/app/analyses" element={<AnalysesPage />} />
          <Route path="/app/analyses/:analysisId" element={<AnalysisReportPage />} />
          <Route path="/app/settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
