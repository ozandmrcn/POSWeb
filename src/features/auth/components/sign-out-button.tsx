/*
 * Sign-out button (Web PLAN 3.3). Runs the logout mutation — the handler
 * revokes the backend session and clears the cookie, the SessionManager
 * drops the in-memory token — then returns to the locale home. The button
 * disables while the call is in flight so a double-tap cannot fire two
 * logouts; the manager's own sign-out never throws, so a backend hiccup
 * still lands the user signed out locally.
 */
"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { useLogout } from "../hooks/use-logout";
import { cn } from "@/lib/utils";

export function SignOutButton({ className }: { className?: string }) {
  const t = useTranslations("Auth.signedIn");
  const router = useRouter();
  const logout = useLogout();
  const pending = logout.isPending;

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={pending}
      className={cn("w-full sm:w-auto", className)}
      onClick={async () => {
        await logout.mutateAsync();
        router.push("/");
      }}
    >
      {pending ? t("signingOut") : t("signOut")}
    </Button>
  );
}
