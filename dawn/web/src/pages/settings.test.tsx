import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { SettingsPage } from "@/pages/settings";
import { api, ApiError } from "@/lib/api";

const auth = vi.hoisted(() => ({
  user: { id: "user-1", email: "mya@example.com", name: "Mya", preferences: null } as Record<string, unknown>,
  updateUser: vi.fn(),
  logout: vi.fn()
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/theme", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/theme")>(), useTheme: () => ({ preference: "light", resolved: "light", setPreference: vi.fn() }) }));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, api: { updateAccount: vi.fn(), changePassword: vi.fn(), deleteAccount: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(api.updateAccount).mockReset();
  vi.mocked(api.changePassword).mockReset();
  vi.mocked(api.deleteAccount).mockReset();
  auth.updateUser.mockReset();
  auth.logout.mockReset().mockResolvedValue(undefined);
});

describe("Settings", () => {
  it("saves a new name and says so", async () => {
    const saved = { ...auth.user, name: "Mya Thandar" };
    vi.mocked(api.updateAccount).mockResolvedValue(saved as never);
    const { user } = renderWithProviders(<SettingsPage />);

    await user.click(screen.getByRole("button", { name: "Change name" }));
    const name = screen.getByRole("textbox", { name: "Name" });
    expect(name).toHaveFocus();
    expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();
    await user.clear(name);
    await user.type(name, "  Mya Thandar ");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    expect(await screen.findByText("Name saved.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change name" })).toHaveFocus();
    expect(api.updateAccount).toHaveBeenCalledWith({ name: "Mya Thandar" });
    expect(auth.updateUser.mock.calls[0][0]).toEqual(saved);
  });

  it("says when the new passwords don't match, without asking the server", async () => {
    const { user } = renderWithProviders(<SettingsPage />);

    await user.click(screen.getByRole("button", { name: "Change password" }));
    await user.type(screen.getByLabelText("Current password"), "old-password");
    await user.type(screen.getByLabelText("New password"), "new-password-1");
    await user.type(screen.getByLabelText("Confirm new password"), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(screen.getByRole("alert")).toHaveTextContent("The new passwords don't match.");
    expect(api.changePassword).not.toHaveBeenCalled();
    const confirm = screen.getByLabelText("Confirm new password");
    expect(confirm).toHaveFocus();
    expect(confirm).toBeInvalid();
    expect(confirm).toHaveAccessibleDescription("The new passwords don't match.");
    await user.type(confirm, "{Backspace}1");
    expect(confirm).not.toHaveAttribute("aria-invalid");
  });

  it("points at the password the server turned down", async () => {
    vi.mocked(api.changePassword).mockRejectedValueOnce(new ApiError(400, "CURRENT_PASSWORD_INCORRECT", "Your current password is incorrect."))
      .mockRejectedValueOnce(new ApiError(400, "PASSWORD_UNCHANGED", "Choose a new password that is different from your current one."));
    const { user } = renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole("button", { name: "Change password" }));
    const current = screen.getByLabelText("Current password");
    await user.type(current, "old-password");
    await user.type(screen.getByLabelText("New password"), "new-password-1");
    await user.type(screen.getByLabelText("Confirm new password"), "new-password-1");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    await waitFor(() => expect(current).toHaveFocus());
    expect(current).toBeInvalid();
    expect(current).toHaveAccessibleDescription("Your current password is incorrect.");

    await user.click(screen.getByRole("button", { name: "Save new password" }));
    await waitFor(() => expect(screen.getByLabelText("New password")).toHaveFocus());
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Choose a new password that is different from your current one. At least 8 characters.");
    expect(current).not.toHaveAttribute("aria-invalid");
  });

  it("forgets what was typed when a form is cancelled", async () => {
    const { user } = renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole("button", { name: "Change name" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), " Thandar");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Change name" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Mya");
    expect(api.updateAccount).not.toHaveBeenCalled();
  });

  it("asks before signing out", async () => {
    const { user } = renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(auth.logout).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Sign out of dawn?" }).querySelector(".lucide-triangle-alert")).toBeNull();
    await user.click(within(screen.getByRole("dialog", { name: "Sign out of dawn?" })).getByRole("button", { name: "Sign out" }));
    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it("only allows deleting the account after the password and an exact DELETE", async () => {
    const { user } = renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole("button", { name: "Delete account" }));
    const remove = screen.getByRole("button", { name: "Permanently delete my account" });

    expect(remove).toBeDisabled();
    await user.type(screen.getByLabelText("Type DELETE"), "DELETE");
    expect(remove).toBeDisabled();

    await user.type(screen.getByLabelText("Password", { selector: "input" }), "my-password");
    expect(remove).toBeEnabled();

    await user.clear(screen.getByLabelText("Type DELETE"));
    await user.type(screen.getByLabelText("Type DELETE"), "delete");
    expect(remove).toBeDisabled();
    expect(api.deleteAccount).not.toHaveBeenCalled();
  });
});
