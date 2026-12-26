/*
 * One order as the guest follows it: state, lines, total and, when the
 * business allows it, paying online through the hosted page of the payment
 * provider. The `?payment=` hint is only a hint: paidKurus is the truth.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import { ONLINE_PAYMENTS_AVAILABLE } from "@/lib/features";
import { useGuestOrder, useStartOrderPayment, type Buyer } from "../api";
import { guestErrorKey } from "../errors";

const BUYER_FIELDS = [
  ["name", "text", "given-name", 60],
  ["surname", "text", "family-name", 60],
  ["email", "email", "email", 120],
  ["gsmNumber", "tel", "tel", 16],
  ["identityNumber", "text", "off", 32],
  ["address", "text", "street-address", 200],
  ["city", "text", "address-level2", 60],
] as const;

export function OrderPageContent({
  orderCode,
  paymentHint,
}: {
  orderCode: string;
  paymentHint?: string;
}) {
  const t = useTranslations("Guest");
  const locale = useLocale();
  const order = useGuestOrder(orderCode);
  const pay = useStartOrderPayment(orderCode);
  const [attempt] = useState(createReplayGuard);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (order.isPending) return <PosOsLoader label={t("loading")} />;
  if (order.isError) {
    const gone = order.error instanceof ApiError && order.error.status === 404;
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <Banner variant="error" title={t(gone ? "noOrder" : "loadError")} />
      </main>
    );
  }

  const data = order.data;
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "TRY",
  });
  const state =
    data.status === "ACCEPTED" && data.phase ? data.phase : data.status;

  const submit = async (form: HTMLFormElement) => {
    const values = new FormData(form);
    const buyer = Object.fromEntries(
      BUYER_FIELDS.map(([field]) => [
        field,
        String(values.get(field) ?? "").trim(),
      ]),
    ) as unknown as Buyer;
    setError(null);
    try {
      const page = await attempt(
        JSON.stringify(buyer),
        undefined,
        (idempotencyKey) => pay.mutateAsync({ buyer, idempotencyKey }),
      );
      // Only the provider's hosted page, over https.
      if (page.paymentPageUrl.startsWith("https://")) {
        window.location.assign(page.paymentPageUrl);
      }
    } catch (failure) {
      setError(t(`errors.${guestErrorKey(failure)}`));
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md min-w-0 flex-col gap-4 bg-background px-4 py-6 text-foreground">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t("yourOrder")}</h1>
        <LocaleSwitcher compact />
      </div>
      {paymentHint === "failed" && data.paidKurus === 0 && (
        <Banner variant="error" title={t("payment.failed")} />
      )}
      {paymentHint === "pending" && data.paidKurus === 0 && (
        <Banner variant="warning" title={t("payment.pending")} />
      )}
      <section className="rounded-3xl border bg-card p-5 text-center">
        {data.orderNumber !== null && (
          <p className="text-5xl font-bold tabular-nums">{data.orderNumber}</p>
        )}
        <p role="status" className="mt-2 text-lg font-semibold">
          {t(`state.${state}`)}
        </p>
        {data.tableName && <p className="text-base">{data.tableName}</p>}
      </section>
      <ul className="divide-y rounded-3xl border bg-card px-4">
        {data.lines.map((line, index) => (
          <li key={index} className="flex justify-between gap-3 py-3">
            <span className="min-w-0 break-words">
              {line.quantity}× {line.productName}
              {line.note && (
                <span className="block text-sm text-muted-foreground">
                  {line.note}
                </span>
              )}
            </span>
            <span className="shrink-0">
              {money.format((line.unitPriceKurus * line.quantity) / 100)}
            </span>
          </li>
        ))}
        <li className="flex justify-between py-3 font-bold">
          <span>{t("total")}</span>
          <span>{money.format(data.totalKurus / 100)}</span>
        </li>
      </ul>
      {data.paidKurus > 0 && (
        <Banner
          variant="success"
          title={t("payment.paid", {
            amount: money.format(data.paidKurus / 100),
          })}
        />
      )}
      {data.refundedKurus > 0 && (
        <Banner
          variant="info"
          title={t("payment.refunded", {
            amount: money.format(data.refundedKurus / 100),
          })}
        />
      )}
      {data.paidKurus === 0 && data.status !== "REJECTED" && (
        <p className="text-base text-muted-foreground">
          {t("payment.counter")}
        </p>
      )}
      <Link
        href={`/account?claim=${encodeURIComponent(orderCode)}`}
        className="inline-flex min-h-11 items-center justify-center rounded-2xl border px-4 text-base font-medium"
      >
        {t("saveToAccount")}
      </Link>
      {data.canPayOnline && !ONLINE_PAYMENTS_AVAILABLE && (
        <Button type="button" size="lg" className="min-h-12" disabled>
          {t("payment.onlineSoon")}
        </Button>
      )}
      {data.canPayOnline && ONLINE_PAYMENTS_AVAILABLE && !paying && (
        <Button
          type="button"
          size="lg"
          className="min-h-12"
          onClick={() => setPaying(true)}
        >
          {t("payment.online")}
        </Button>
      )}
      {data.canPayOnline && paying && (
        <form
          className="grid gap-3 rounded-3xl border bg-card p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(event.currentTarget);
          }}
        >
          <p className="text-sm text-muted-foreground">{t("payment.why")}</p>
          {BUYER_FIELDS.map(([field, type, autoComplete, max]) => (
            <label key={field} className="block text-sm font-medium">
              {t(`payment.fields.${field}`)}
              <input
                name={field}
                type={type}
                autoComplete={autoComplete}
                maxLength={max}
                required
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              />
            </label>
          ))}
          {error && <Banner variant="error" title={error} />}
          <Button
            type="submit"
            size="lg"
            className="min-h-12"
            disabled={pay.isPending}
          >
            {t("payment.go")}
          </Button>
        </form>
      )}
    </main>
  );
}
