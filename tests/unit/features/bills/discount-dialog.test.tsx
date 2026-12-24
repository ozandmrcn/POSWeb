// @vitest-environment jsdom
/* Discount form: what is sent, what is refused locally, and error messages. */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { DiscountDialog } from "@/features/bills/components/discount-dialog";
import { ApiError } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";

const apply = vi.fn();
vi.mock("@/features/bills/hooks/use-apply-bill-discount", () => ({
  useApplyBillDiscount: () => ({ mutateAsync: apply, isPending: false }),
}));

const copy = enMessages.PaymentWorkspace.discount;
const bill = {
  id: "b1",
  version: 4,
  items: [{ id: "i1", quantity: 2, productName: "Tea" }],
} as unknown as Bill;
const onClose = vi.fn();
const onFailed = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  apply.mockResolvedValue({});
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <DiscountDialog
        bill={bill}
        businessId="biz"
        onClose={onClose}
        onFailed={onFailed}
      />
    </NextIntlClientProvider>,
  );
});
afterEach(cleanup);

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: copy.apply }));

it("sends a percentage as basis points with the bill version", async () => {
  fill(copy.percentValue, "12,5");
  fill(copy.reason, " Loyalty ");
  submit();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(apply.mock.calls[0]![0]).toEqual({
    billId: "b1",
    percentBasisPoints: 1250,
    reason: "Loyalty",
    version: 4,
    idempotencyKey: expect.any(String),
  });
});

it("sends a fixed amount in kurus for one line", async () => {
  fireEvent.click(screen.getByRole("button", { name: copy.FIXED }));
  fill(copy.fixedValue, "5.50");
  fill(copy.scope, "i1");
  fill(copy.reason, "Cold");
  submit();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(apply.mock.calls[0]![0]).toMatchObject({
    billItemId: "i1",
    amountKurus: 550,
  });
});

it("refuses an impossible percentage and a missing reason", () => {
  fill(copy.percentValue, "101");
  fill(copy.reason, "x");
  submit();
  expect(screen.getByText(copy.percentError)).toBeTruthy();
  fill(copy.percentValue, "10");
  fill(copy.reason, " ");
  submit();
  expect(screen.getByText(copy.reasonError)).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
});

it("explains the cashier limit; a lost answer is retried with the same key", async () => {
  apply.mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(
    new ApiError({
      status: 403,
      code: "DISCOUNT_LIMIT_EXCEEDED",
      message: "x",
    }),
  );
  fill(copy.percentValue, "50");
  fill(copy.reason, "x");
  submit();
  await screen.findByText(copy.applyError);
  submit();
  await screen.findByText(copy.limitExceeded);
  expect(apply.mock.calls[1]![0].idempotencyKey).toBe(
    apply.mock.calls[0]![0].idempotencyKey,
  );
  expect(onFailed).toHaveBeenCalledTimes(2);
  expect(onClose).not.toHaveBeenCalled();
});
