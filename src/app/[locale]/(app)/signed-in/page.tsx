/*
 * Signed-in placeholder page (Web PLAN 3.3, decision D13): the landing
 * for every successful sign-in until items 3.4/3.5 replace it with the
 * real app entry and guards. This file stays a thin server wrapper; the
 * session-state branches live in `SignedInPlaceholder`.
 */
import { SignedInPlaceholder } from "@/features/auth/components/signed-in-placeholder";

export const instant = false;

export default function SignedInPage() {
  return <SignedInPlaceholder />;
}
