/*
 * Locale-aware navigation helpers. Wrapping Next.js navigation here keeps
 * locale prefixes out of feature code and makes language switching a single
 * `locale` prop on a link.
 */
import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
