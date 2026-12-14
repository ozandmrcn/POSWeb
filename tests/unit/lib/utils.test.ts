/*
 * Unit test for the shared class-name helper. It proves Vitest resolves the
 * @ alias and that the shadcn utility keeps the Tailwind merge behaviour that
 * future components will rely on when they build conditional class lists.
 */
import { describe, expect, test } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  test("keeps truthy classes and drops conditional false values", () => {
    expect(cn("px-2", false && "hidden", "text-sm", undefined)).toBe(
      "px-2 text-sm",
    );
  });

  test("lets a later Tailwind class replace a conflicting earlier class", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });
});
