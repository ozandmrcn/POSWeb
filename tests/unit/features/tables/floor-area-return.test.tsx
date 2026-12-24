// @vitest-environment jsdom
/* The open area tab survives the order and payment addresses (Web PLAN 18.3). */
import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useFloorArea } from "@/features/tables/hooks/use-floor-area";

let search = "";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
}));

it.each([
  ["", "/tables"],
  ["?area=", "/tables"],
  ["?area=a1&other=x", "/tables?area=a1"],
  // The address is user input: it must stay one parameter.
  ["?area=a%26b%3Dc", "/tables?area=a%26b%3Dc"],
])("carries %s back to the floor", (address, expected) => {
  search = address;
  const { result } = renderHook(() => useFloorArea());
  expect(result.current.withArea("/tables")).toBe(expected);
});
