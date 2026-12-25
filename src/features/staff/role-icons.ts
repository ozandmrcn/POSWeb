/*
 * One icon per built-in role, so manager, cashier and waiter can be told apart
 * wherever they are listed.
 */
import { Briefcase, Calculator, Coffee, Shield } from "lucide-react";

export const ROLE_ICONS = {
  OWNER: Shield,
  MANAGER: Briefcase,
  CASHIER: Calculator,
  WAITER: Coffee,
} as const;
