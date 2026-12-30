import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/lib/auth";

/** Asks before signing out, then leads to the sign-in page. */
export function SignOutDialog({ open, onCancel }: { open: boolean; onCancel: () => void }) {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    queryClient.clear();
    await logout();
    navigate("/login");
  }

  return (
    <ConfirmDialog
      open={open}
      title="Sign out of dawn?"
      description="Your saved work stays in your account. Sign in again to get back to it."
      confirmLabel="Sign out"
      pendingLabel="Signing out..."
      confirmVariant="default"
      warning={false}
      pending={pending}
      onCancel={onCancel}
      onConfirm={() => void signOut()}
    />
  );
}
