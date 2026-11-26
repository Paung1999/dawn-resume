import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { SettingsPage } from "@/pages/settings";
import { api } from "@/lib/api";

const auth = vi.hoisted(() => ({
  user: { id: "user-1", email: "mya@example.com", name: "Mya", preferences: null } as Record<string, unknown>,
  updateUser: vi.fn(),
  logout: vi.fn()
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/theme", () => ({ useTheme: () => ({ preference: "light", resolved: "light", setPreference: vi.fn() }) }));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, api: { updateAccount: vi.fn(), changePassword: vi.fn(), deleteAccount: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(api.updateAccount).mockReset();
  vi.mocked(api.changePassword).mockReset();
  vi.mocked(api.deleteAccount).mockReset();
  auth.updateUser.mockReset();
});

describe("Settings", () => {
  it("saves a new name and says so", async () => {
    const saved = { ...auth.user, name: "Mya Thandar" };
    vi.mocked(api.updateAccount).mockResolvedValue(saved as never);
    const { user } = renderWithProviders(<SettingsPage />);

    const name = screen.getByLabelText("Name");
    expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();
    await user.clear(name);
    await user.type(name, "  Mya Thandar ");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    expect(await screen.findByText("Name saved.")).toBeInTheDocument();
    expect(api.updateAccount).toHaveBeenCalledWith({ name: "Mya Thandar" });
    expect(auth.updateUser.mock.calls[0][0]).toEqual(saved);
  });

  it("says when the new passwords don't match, without asking the server", async () => {
    const { user } = renderWithProviders(<SettingsPage />);

    await user.type(screen.getByLabelText("Current password"), "old-password");
    await user.type(screen.getByLabelText("New password"), "new-password-1");
    await user.type(screen.getByLabelText("Confirm new password"), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(screen.getByRole("alert")).toHaveTextContent("The new passwords don't match.");
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it("only allows deleting the account after the password and an exact DELETE", async () => {
    const { user } = renderWithProviders(<SettingsPage />);
    await user.click(screen.getByRole("button", { name: "Delete my account" }));
    const remove = screen.getByRole("button", { name: "Permanently delete my account" });

    expect(remove).toBeDisabled();
    await user.type(screen.getByLabelText("Type DELETE"), "DELETE");
    expect(remove).toBeDisabled();

    await user.type(screen.getByLabelText("Password"), "my-password");
    expect(remove).toBeEnabled();

    await user.clear(screen.getByLabelText("Type DELETE"));
    await user.type(screen.getByLabelText("Type DELETE"), "delete");
    expect(remove).toBeDisabled();
    expect(api.deleteAccount).not.toHaveBeenCalled();
  });
});
