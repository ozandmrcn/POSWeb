/*
 * The admin's view: platform settings, what each business is owed, refund
 * requests and, for a chosen business, its whole account.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { createReplayGuard } from "@/lib/api/replay-guard";
import { ONLINE_PAYMENTS_AVAILABLE } from "@/lib/features";
import {
  parseBasisPoints,
  useMoneyList,
  useMoneyRead,
  useMoneyWrite,
  useSurface,
  type BusinessRow,
  type Refund,
  type Settings,
  type Surface,
  type Write,
} from "../api";
import {
  CARD,
  FIELD,
  MoneyPanel,
  RefundRow,
  useMoneyFormat,
} from "./money-panel";
import { OnlinePaymentsSoon } from "./online-payments-soon";

const ADMIN = "/v1/admin/online-payments";
/* Platform-wide reads are not tied to one business. */
const PLATFORM: Surface = { kind: "admin", businessId: "platform" };

export function AdminOnlinePayments() {
  const t = useTranslations("Balances");
  if (ONLINE_PAYMENTS_AVAILABLE) return <AdminMoney />;
  // Nothing is read while the feature is closed.
  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <h1 className="text-3xl font-semibold">{t("adminTitle")}</h1>
      <OnlinePaymentsSoon />
    </main>
  );
}

function AdminMoney() {
  const t = useTranslations("Balances");
  const { money } = useMoneyFormat();
  const settings = useMoneyRead<Settings>(PLATFORM, `${ADMIN}/settings`);
  const businesses = useMoneyList<BusinessRow & { id?: string }>(
    PLATFORM,
    `${ADMIN}/businesses`,
  );
  const refunds = useMoneyList<Refund>(
    PLATFORM,
    `${ADMIN}/refunds?status=REQUESTED`,
  );
  const write = useMoneyWrite(PLATFORM);
  const { manager, client } = useSurface("admin");
  const [attempt] = useState(createReplayGuard);
  const [chosen, setChosen] = useState<BusinessRow | null>(null);
  const [rate, setRate] = useState<string | null>(null);
  const [days, setDays] = useState<string | null>(null);
  const [csvError, setCsvError] = useState(false);

  const send = (input: Write) =>
    void attempt(JSON.stringify(input), undefined, (idempotencyKey) =>
      write.mutateAsync({ ...input, idempotencyKey }),
    ).catch(() => {});

  const downloadCsv = async () => {
    setCsvError(false);
    try {
      const text = await manager.withSessionRetry(
        () =>
          client.get<string>(`${ADMIN}/pending-transfers.csv`, {
            responseType: "text",
            headers: { Accept: "text/csv" },
          }),
        { method: "GET" },
      );
      const url = URL.createObjectURL(
        new Blob([text], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "pending-transfers.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setCsvError(true);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h1 className="text-3xl font-semibold">{t("adminTitle")}</h1>
      {(write.isError || csvError) && (
        <Banner variant="error" title={t("saveError")} />
      )}
      {settings.data && (
        <form
          className={`${CARD} flex flex-wrap items-end gap-2`}
          onSubmit={(event) => {
            event.preventDefault();
            const basisPoints =
              rate === null ? undefined : parseBasisPoints(rate);
            const after = days === null ? undefined : Number(days);
            if (basisPoints === null || Number.isNaN(after)) return;
            send({
              method: "PATCH",
              path: `${ADMIN}/settings`,
              body: {
                commissionBasisPoints: basisPoints,
                payableAfterDays: after,
              },
            });
            setRate(null);
            setDays(null);
          }}
        >
          <label className="block text-sm font-medium">
            {t("defaultCommission")}
            <input
              inputMode="decimal"
              value={rate ?? String(settings.data.commissionBasisPoints / 100)}
              onChange={(event) => setRate(event.target.value)}
              className={FIELD}
            />
          </label>
          <label className="block text-sm font-medium">
            {t("waitingDays")}
            <input
              type="number"
              min={0}
              max={60}
              value={days ?? settings.data.payableAfterDays}
              onChange={(event) => setDays(event.target.value)}
              className={FIELD}
            />
          </label>
          <Button type="submit" className="min-h-12">
            {t("save")}
          </Button>
        </form>
      )}

      <section className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{t("businesses")}</h2>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => void downloadCsv()}
          >
            {t("csv")}
          </Button>
        </div>
        {businesses.isError && (
          <Banner variant="error" title={t("loadError")} />
        )}
        <ul className="mt-2 divide-y">
          {businesses.data?.map((business) => (
            <li key={business.businessId}>
              <button
                type="button"
                aria-pressed={chosen?.businessId === business.businessId}
                onClick={() => setChosen(business)}
                className="flex min-h-12 w-full flex-wrap items-center justify-between gap-2 py-2 text-left"
              >
                <span className="min-w-0 font-medium break-words">
                  {business.businessName ?? business.businessId}
                </span>
                <span className="text-sm tabular-nums">
                  {t("owed", {
                    payable: money(business.payableKurus),
                    balance: money(business.balanceKurus),
                  })}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {businesses.hasNextPage && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => void businesses.fetchNextPage()}
          >
            {t("loadMore")}
          </Button>
        )}
      </section>

      {Boolean(refunds.data?.length) && (
        <section className={CARD}>
          <h2 className="text-xl font-semibold">{t("refundRequests")}</h2>
          <ul className="mt-2 divide-y">
            {refunds.data?.map((refund) => (
              <li key={refund.id} className="py-3">
                <RefundRow refund={refund} admin send={send} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {chosen && (
        <>
          <h2 className="text-2xl font-semibold break-words">
            {chosen.businessName ?? chosen.businessId}
          </h2>
          <MoneyPanel
            key={chosen.businessId}
            surface={{ kind: "admin", businessId: chosen.businessId }}
          />
        </>
      )}
    </div>
  );
}
