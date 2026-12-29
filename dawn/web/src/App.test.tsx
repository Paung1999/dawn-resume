import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import { renderWithProviders } from "@/test/render";
import { App } from "@/App";
import { api } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api")>(),
  api: { restoreSession: vi.fn(), login: vi.fn(), logout: vi.fn(), register: vi.fn() }
}));
// Only where people land matters here, not what the signed-in pages show.
vi.mock("@/components/app-shell", async () => {
  const { SignOutDialog } = await vi.importActual<typeof import("@/components/sign-out-dialog")>("@/components/sign-out-dialog");
  return { AppShell: () => <><p>Signed in</p><SignOutDialog open onCancel={() => {}} /></> };
});
// jsdom has no ResizeObserver, which the landing page's template thumbnails use.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

function Address() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Address">{pathname + search + hash}</output>;
}

const open = (route: string) => renderWithProviders(<AuthProvider><App /><Address /></AuthProvider>, { route });
const address = () => screen.getByLabelText("Address").textContent;

const person = { id: "user-1", name: "Mya", email: "mya@example.com" };

beforeEach(() => {
  vi.mocked(api.restoreSession).mockResolvedValue(null);
  vi.mocked(api.login).mockResolvedValue(person as never);
  vi.mocked(api.register).mockResolvedValue(person as never);
});

type User = ReturnType<typeof open>["user"];

async function signIn(user: User) {
  await user.type(await screen.findByLabelText("Email"), "mya@example.com");
  await user.type(screen.getByLabelText("Password"), "a-test-password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByText("Signed in");
}

async function createAccount(user: User) {
  await user.type(await screen.findByLabelText("Name"), "Mya");
  // The form starts filled in during development.
  await user.clear(screen.getByLabelText("Email"));
  await user.clear(screen.getByLabelText("Password"));
  await user.type(screen.getByLabelText("Email"), "mya@example.com");
  await user.type(screen.getByLabelText("Password"), "a-test-password");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByText("Signed in");
}

describe("Where signing in leads", () => {
  it("opens the page that was asked for, with its filter", async () => {
    const { user } = open("/app/jobs?stage=APPLIED");
    await signIn(user);
    expect(address()).toBe("/app/jobs?stage=APPLIED");
  });

  it("still remembers it for someone who creates an account instead", async () => {
    const { user } = open("/app/jobs?stage=APPLIED");
    await user.click(await screen.findByRole("link", { name: "Create account" }));
    await createAccount(user);
    expect(address()).toBe("/app/jobs?stage=APPLIED");
  });

  it("still remembers it after a look at the password reset page", async () => {
    const { user } = open("/app/settings");
    await user.click(await screen.findByRole("link", { name: "Forgot your password?" }));
    await user.click(await screen.findByRole("link", { name: "Sign in" }));
    await signIn(user);
    expect(address()).toBe("/app/settings");
  });

  it("opens the Overview when no page was asked for", async () => {
    const { user } = open("/login");
    await signIn(user);
    expect(address()).toBe("/app");
  });

  it("opens the Overview for whoever signs in after someone signed out", async () => {
    vi.mocked(api.restoreSession).mockResolvedValue(person as never);
    vi.mocked(api.logout).mockResolvedValue(undefined);
    const { user } = open("/app/jobs?stage=APPLIED");
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    await signIn(user);
    expect(address()).toBe("/app");
  });

  it("takes “Upload one you have” to the page with the upload button", async () => {
    const { user } = open("/");
    await user.click(await screen.findByRole("link", { name: "Upload one you have" }));
    await createAccount(user);
    expect(address()).toBe("/app/resumes/new");
  });
});
