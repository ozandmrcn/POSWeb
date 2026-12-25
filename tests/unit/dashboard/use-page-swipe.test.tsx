// @vitest-environment jsdom
/*
 * Launcher page swipe: the pages follow the pointer, turn only after a long
 * enough pull, resist past the ends and leave vertical scrolling alone.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePageSwipe } from "@/features/dashboard/use-page-swipe";

const WIDTH = 300;
const onPageChange = vi.fn();

function Pager({ page }: { page: number }) {
  const swipe = usePageSwipe({ page, pageCount: 2, onPageChange });
  return (
    <div data-testid="pager" {...swipe.handlers}>
      {swipe.offset}
    </div>
  );
}

function renderPage(page: number) {
  render(<Pager page={page} />);
  const pager = screen.getByTestId("pager");
  Object.defineProperty(pager, "clientWidth", { value: WIDTH });
  return pager;
}

// jsdom has no PointerEvent: a mouse event of the same type carries the point.
const pointer = (element: Element, type: string, x: number, y = 0) =>
  fireEvent(
    element,
    new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }),
  );

function pull(element: Element, from: number, to: number) {
  pointer(element, "pointerdown", from);
  pointer(element, "pointermove", to);
  pointer(element, "pointerup", to);
}

afterEach(() => {
  cleanup();
  onPageChange.mockReset();
});

describe("usePageSwipe", () => {
  it("follows the pointer and springs back after a short pull", () => {
    const pager = renderPage(0);
    pointer(pager, "pointerdown", 200);
    pointer(pager, "pointermove", 120);
    expect(pager.textContent).toBe("-80");

    pointer(pager, "pointerup", 120);
    expect(pager.textContent).toBe("0");
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("turns the page after a long pull", () => {
    pull(renderPage(0), 250, 100);
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("resists and stays on the first page", () => {
    const pager = renderPage(0);
    pointer(pager, "pointerdown", 0);
    pointer(pager, "pointermove", 200);
    expect(pager.textContent).toBe("50");
    pointer(pager, "pointerup", 200);
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("leaves a vertical scroll alone", () => {
    const pager = renderPage(0);
    pointer(pager, "pointerdown", 200);
    pointer(pager, "pointermove", 198, 60);
    pointer(pager, "pointermove", 20, 70);
    expect(pager.textContent).toBe("0");
  });
});
