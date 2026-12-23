// @vitest-environment jsdom
/*
 * The payment dialog takes its table from the address, because `next dev`
 * passes route params with repeated interception markers.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PaymentDialogRoute } from "@/features/tables/components/payment-dialog-route";

let pathname = "/tables";
vi.mock("@/i18n/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/features/bills/components/payment-workspace", () => ({
  PaymentWorkspace: (props: { tableId: string; variant: string }) => (
    <p>{`${props.variant} ${props.tableId}`}</p>
  ),
}));

const renderSlot = () => render(<PaymentDialogRoute />);

afterEach(cleanup);

describe("payment dialog route", () => {
  it("opens the table of the address", () => {
    pathname = "/tables/01a27cbc-c4a0/pay";
    renderSlot();
    expect(screen.getByText("dialog 01a27cbc-c4a0")).toBeTruthy();
  });

  it.each(["/tables", "/tables/01a27cbc-c4a0/order"])(
    "shows nothing on %s",
    (address) => {
      pathname = address;
      expect(renderSlot().container.innerHTML).toBe("");
    },
  );
});
