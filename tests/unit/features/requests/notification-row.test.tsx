// @vitest-environment jsdom
/*
 * Swipe-to-delete of a dashboard notification: the card follows the pointer
 * over a red bin, springs back when let go early, and is dismissed after it
 * has slid out. A button does the same for keyboard users.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationRow } from "@/features/requests/components/notification-row";

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));

const onDismiss = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  onDismiss.mockReset();
  render(
    <NotificationRow
      item={{ id: "n1", title: "Order is ready", body: "Table 1" }}
      animated
      dismissible
      dismissLabel="Dismiss notification"
      onDismiss={onDismiss}
    />,
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// jsdom has no PointerEvent: a mouse event of the same type carries the point.
function pointer(type: string, x: number, y = 0) {
  fireEvent(
    screen.getByRole("status"),
    new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }),
  );
}
const bin = () => document.querySelector("[data-notification-bin]");

describe("NotificationRow", () => {
  it("follows the pointer over a red bin and springs back early", () => {
    pointer("pointerdown", 0);
    pointer("pointermove", 60);
    expect(screen.getByRole("status").style.transform).toBe("translateX(60px)");
    expect(bin()).not.toBeNull();

    pointer("pointerup", 60);
    act(() => vi.runAllTimers());
    expect(screen.getByRole("status").style.transform).toBe("translateX(0px)");
    expect(bin()).toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("slides out, fades and is dismissed past the threshold", () => {
    pointer("pointerdown", 0);
    pointer("pointermove", 140);
    pointer("pointerup", 140);

    expect(screen.getByRole("status").style.transform).toBe("translateX(100%)");
    expect(screen.getByRole("status").style.opacity).toBe("0");
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.runAllTimers());
    expect(onDismiss).toHaveBeenCalledWith("n1");
  });

  it("leaves a vertical scroll alone", () => {
    pointer("pointerdown", 0);
    pointer("pointermove", 5, 40);
    pointer("pointermove", 150, 45);
    expect(bin()).toBeNull();
  });

  it("can be dismissed with its button", () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss notification" }),
    );
    act(() => vi.runAllTimers());
    expect(onDismiss).toHaveBeenCalledWith("n1");
  });
});
