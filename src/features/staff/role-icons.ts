/*
 * One icon per built-in role, so manager, cashier and waiter can be told apart
 * wherever they are listed.
 */
import { Banknote, Briefcase, ConciergeBell, Shield } from "lucide-react";

export const ROLE_ICONS = {
  OWNER: Shield,
  MANAGER: Briefcase,
  CASHIER: Banknote,
  WAITER: ConciergeBell,
} as const;
