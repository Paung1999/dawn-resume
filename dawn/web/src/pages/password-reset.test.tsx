import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "@/test/render";
import { AuthPage } from "@/pages/auth";
import { ForgotPasswordPage, ResetPasswordPage } from "@/pages/password-reset";
import { api, ApiError } from "@/lib/api";

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ login: vi.fn(), register: vi.fn() }) }));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api")>(),
  api: { requestPasswordReset: vi.fn(), resetPassword: vi.fn() }
}));

beforeEach(() => {
  vi.mocked(api.requestPasswordReset).mockReset();
  vi.mocked(api.resetPassword).mockReset();
});

const open = (route: string) => renderWithProviders(
  <Routes>
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
  </Routes>, { route });

describe("Forgotten password", () => {
  it("goes from sign-in to asking for a link, keeping the typed email", async () => {
    vi.mocked(api.requestPasswordReset).mockResolvedValue(undefined);
    const { user } = open("/login");
    await user.type(screen.getByLabelText("Email"), "mya@example.com");
    await user.click(screen.getByRole("link", { name: "Forgot your password?" }));

    expect(screen.getByLabelText("Email")).toHaveValue("mya@example.com");
    await user.click(screen.getByRole("button", { name: "Send the link" }));

    expect(await screen.findByRole("heading", { name: "Check your email" })).toHaveFocus();
    expect(screen.getByText(/has a dawn account/)).toHaveTextContent("If mya@example.com has a dawn account");
    expect(api.requestPasswordReset).toHaveBeenCalledWith("mya@example.com");
  });

  it("shows why a link could not be sent", async () => {
    vi.mocked(api.requestPasswordReset).mockRejectedValue(new ApiError(503, "EMAIL_UNAVAILABLE", "dawn can't send email right now."));
    const { user } = open("/forgot-password");
    await user.type(screen.getByLabelText("Email"), "mya@example.com");
    await user.click(screen.getByRole("button", { name: "Send the link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("dawn can't send email right now.");
  });

  it("points at the field when what was typed is turned down", async () => {
    const invalid = new ApiError(400, "VALIDATION_ERROR", "The request is invalid.");
    vi.mocked(api.requestPasswordReset).mockRejectedValue(invalid);
    vi.mocked(api.resetPassword).mockRejectedValue(invalid);
    const { user, unmount } = open("/forgot-password");
    await user.type(screen.getByLabelText("Email"), "mya@example");
    await user.click(screen.getByRole("button", { name: "Send the link" }));
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
    expect(screen.getByLabelText("Email")).toBeInvalid();
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(/^Enter a valid email address/);
    unmount();

    const second = open("/reset-password#token=abc");
    await second.user.type(screen.getByLabelText("New password"), "new-password-2");
    await second.user.click(screen.getByRole("button", { name: "Save new password" }));
    await waitFor(() => expect(screen.getByLabelText("New password")).toBeInvalid());
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Enter a password of at least 8 characters. Use at least 8 characters.");
  });

  it("skips past the header without losing the reset link", async () => {
    vi.mocked(api.resetPassword).mockResolvedValue(undefined);
    const { user } = open("/reset-password#token=abc-123_x");
    await user.tab();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();

    await user.type(screen.getByLabelText("New password"), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    expect(api.resetPassword).toHaveBeenCalledWith({ token: "abc-123_x", newPassword: "new-password-2" });
  });

  it("saves the new password, then says so on the sign-in page", async () => {
    vi.mocked(api.resetPassword).mockResolvedValue(undefined);
    const { user } = open("/reset-password#token=abc-123_x");
    await user.type(screen.getByLabelText("New password"), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(await screen.findByRole("heading", { name: "Sign in to dawn" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Your password is changed.");
    expect(api.resetPassword).toHaveBeenCalledWith({ token: "abc-123_x", newPassword: "new-password-2" });
  });

  it("offers a new link when this one is missing its token, used or expired", async () => {
    const { unmount } = open("/reset-password");
    expect(screen.getByRole("heading", { name: "This link doesn't work" })).toBeInTheDocument();
    unmount();

    vi.mocked(api.resetPassword).mockRejectedValue(new ApiError(400, "INVALID_RESET_LINK", "Expired."));
    const { user } = open("/reset-password#token=old");
    await user.type(screen.getByLabelText("New password"), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    await user.click(await screen.findByRole("link", { name: "Get a new link" }));
    expect(screen.getByRole("heading", { name: "Reset your password" })).toBeInTheDocument();
  });
});
