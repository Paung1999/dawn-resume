import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "@/test/render";
import { ApiError } from "@/lib/api";
import { AuthPage } from "@/pages/auth";

const auth = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));

const routes = (
  <Routes>
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/app" element={<p>Workspace</p>} />
  </Routes>
);

beforeEach(() => {
  auth.login.mockReset();
  auth.register.mockReset();
});

describe("Sign up and sign in", () => {
  it("fills in the resume page while typing, then creates the account", async () => {
    auth.register.mockResolvedValue(undefined);
    const { user } = renderWithProviders(routes, { route: "/register" });
    expect(screen.getByText("Your name")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Name"), "Mya");
    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "mya@example.com");
    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "a-test-password");
    expect(screen.getByText("Mya")).toBeInTheDocument();
    expect(screen.getByText("mya@example.com")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Workspace")).toBeInTheDocument();
    expect(auth.register).toHaveBeenCalledWith("Mya", "mya@example.com", "a-test-password");
  });

  it("shows a failed sign-in, and drops the error when switching to sign up", async () => {
    auth.login.mockRejectedValue(new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect."));
    const { user } = renderWithProviders(routes, { route: "/login" });
    await user.type(screen.getByLabelText("Email"), "mya@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    for (const label of ["Email", "Password"]) {
      expect(screen.getByLabelText(label)).toBeInvalid();
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription("Email or password is incorrect.");
    }
    expect(screen.getByLabelText("Email")).toHaveFocus();

    await user.click(screen.getByRole("link", { name: "Create account" }));
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("names the field when the server only says the request is invalid", async () => {
    auth.register.mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "The request is invalid."));
    const { user } = renderWithProviders(routes, { route: "/register" });
    await user.type(screen.getByLabelText("Name"), "Mya");
    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "mya@example");
    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "a-test-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email address");
    expect(screen.getByLabelText("Email")).toBeInvalid();
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Use at least 8 characters.");
  });

  it("blames no field when the problem is something else", async () => {
    auth.login.mockRejectedValue(new Error("offline"));
    const { user } = renderWithProviders(routes, { route: "/login" });
    await user.type(screen.getByLabelText("Email"), "mya@example.com");
    await user.type(screen.getByLabelText("Password"), "a-test-password{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Password")).toHaveFocus();
  });

  it("shows and hides the password", async () => {
    const { user } = renderWithProviders(routes, { route: "/login" });
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  });
});
