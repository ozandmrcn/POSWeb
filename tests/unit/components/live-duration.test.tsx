// @vitest-environment jsdom
/* The open-table counter: ticks from the server value, never jumps back. */
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LiveDuration } from "@/components/live-duration";

const START = new Date("2026-01-01T10:00:00.000Z").getTime();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const text = () => screen.getByRole("timer").textContent;

it("counts every second from the server value", () => {
  render(<LiveDuration seconds={3598} asOf={START} />);
  expect(text()).toBe("00:59:58");
  act(() => void vi.advanceTimersByTime(1000));
  expect(text()).toBe("00:59:59");
  act(() => void vi.advanceTimersByTime(2000));
  expect(text()).toBe("01:00:01");
});

it("includes the time a cached value has already been waiting", () => {
  render(<LiveDuration seconds={10} asOf={START - 5000} />);
  expect(text()).toBe("00:00:15");
});

it("does not jump back when only the list timestamp is refreshed", () => {
  const view = render(<LiveDuration seconds={60} asOf={START} />);
  act(() => void vi.advanceTimersByTime(5000));
  view.rerender(<LiveDuration seconds={60} asOf={START + 5000} />);
  expect(text()).toBe("00:01:05");
  view.rerender(<LiveDuration seconds={66} asOf={START + 5000} />);
  expect(text()).toBe("00:01:06");
});
