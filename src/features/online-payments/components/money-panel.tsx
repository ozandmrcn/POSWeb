/*
 * One business's online money: totals, payout accounts, payments with a
 * refund request, refunds, payouts and every entry. The admin additionally
 * records payouts, corrections and the commission.
 */
"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { createReplayGuard } from "@/lib/api/replay-guard";
import { formatMoney, parseKurus } from "@/lib/money";
import {
  parseBasisPoints,
  paths,
  useMoneyList,
  useMoneyRead,
  useMoneyWrite,
  type AccountInput,
  type LedgerEntry,
  type OnlinePayment,
  type Payout,
  type PayoutAccount,
  type Refund,
  type Surface,
  type Totals,
  type Write,
} from "../api";

export const CARD = "rounded-3xl border bg-card p-4 shadow-sm sm:p-5";
export const FIELD =
  "mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base";

export function useMoneyFormat() {
  const locale = useLocale();
  return {
    money: (kurus: number) => formatMoney(kurus, "TRY", locale),
    date: (value: string) =>
      new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
        new Date(value),
      ),
  };
}

export function TotalsGrid({ totals }: { totals: Totals }) {
  const t = useTranslations("Balances");
  const { money } = useMoneyFormat();
  const fields = [
    "balanceKurus",
    "payableKurus",
    "waitingKurus",
    "grossKurus",
    "providerFeeKurus",
    "commissionKurus",
    "refundedKurus",
    "paidOutKurus",
    "correctionKurus",
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-2 lg:grid-cols-3">
      {fields.map((field) => (
        <div key={field} className="min-w-0 rounded-2xl border p-3">
          <dt className="text-sm break-words text-muted-foreground">
            {t(`totals.${field}`)}
          </dt>
          <dd className="text-lg font-semibold break-words tabular-nums">
            {money(totals[field])}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function List<T extends { id: string }>({
  title,
  query,
  row,
}: {
  title: string;
  query: ReturnType<typeof useMoneyList<T>>;
  row: (item: T) => ReactNode;
}) {
  const t = useTranslations("Balances");
  return (
    <section className={CARD}>
      <h2 className="text-xl font-semibold">{title}</h2>
      {query.isError && <Banner variant="error" title={t("loadError")} />}
      {query.data?.length === 0 && (
        <p className="mt-2 text-muted-foreground">{t("nothing")}</p>
      )}
      <ul className="mt-2 divide-y">
        {query.data?.map((item) => (
          <li key={item.id} className="py-3 text-base break-words">
            {row(item)}
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => void query.fetchNextPage()}
        >
          {t("loadMore")}
        </Button>
      )}
    </section>
  );
}

export function MoneyPanel({
  surface,
  readOnly = false,
}: {
  surface: Surface;
  readOnly?: boolean;
}) {
  const t = useTranslations("Balances");
  const { money, date } = useMoneyFormat();
  const admin = surface.kind === "admin";
  const at = paths(surface);
  const summary = useMoneyRead<Totals>(surface, at.summary);
  const accounts = useMoneyRead<{ data: PayoutAccount[] }>(
    surface,
    at.accounts,
  );
  const payments = useMoneyList<OnlinePayment>(surface, at.payments);
  const refunds = useMoneyList<Refund>(surface, at.refunds);
  const payouts = useMoneyList<Payout>(surface, at.payouts);
  const entries = useMoneyList<LedgerEntry>(surface, at.entries);
  const write = useMoneyWrite(surface);
  const [attempt] = useState(createReplayGuard);

  /* One key for one intent; a retry of the same form reuses it. */
  const send = (input: Write) =>
    attempt(JSON.stringify(input), undefined, (idempotencyKey) =>
      write.mutateAsync({ ...input, idempotencyKey }),
    ).catch(() => {});

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {write.isError && <Banner variant="error" title={t("saveError")} />}
      {summary.isError && <Banner variant="error" title={t("loadError")} />}
      {summary.data && <TotalsGrid totals={summary.data} />}

      <AccountsSection
        accounts={accounts.data?.data ?? []}
        path={at.accounts}
        readOnly={readOnly}
        send={send}
      />

      {admin && (
        <AdminForms
          businessId={surface.businessId!}
          accounts={accounts.data?.data ?? []}
          send={send}
          surface={surface}
        />
      )}

      <List<OnlinePayment>
        title={t("payments")}
        query={payments}
        row={(payment) => (
          <>
            <p>
              {payment.orderNumber !== null && `#${payment.orderNumber} · `}
              {date(payment.paidAt)} · {money(payment.amountKurus)}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("deductions", {
                fee: money(payment.providerFeeKurus),
                commission: money(payment.commissionKurus),
                refunded: money(payment.refundedKurus),
              })}
            </p>
            {!readOnly && payment.refundedKurus < payment.amountKurus && (
              <RefundForm
                onSubmit={(amountKurus, reason) =>
                  send({
                    method: "POST",
                    path: at.refund(payment.id),
                    body: { amountKurus, reason },
                  })
                }
              />
            )}
          </>
        )}
      />

      <List<Refund>
        title={t("refunds")}
        query={refunds}
        row={(refund) => (
          <RefundRow refund={refund} admin={admin} send={send} />
        )}
      />

      <List<Payout>
        title={t("payouts")}
        query={payouts}
        row={(payout) => (
          <>
            <p>
              {date(payout.paidOn)} · {money(payout.amountKurus)} ·{" "}
              {t(`method.${payout.method}`)}
              {payout.isReversed && ` · ${t("reversed")}`}
            </p>
            {payout.accountValue && (
              <p className="text-sm break-all text-muted-foreground">
                {payout.accountHolderName} · {payout.accountValue}
              </p>
            )}
            {payout.note && <p className="text-sm">{payout.note}</p>}
          </>
        )}
      />

      <List<LedgerEntry>
        title={t("entries")}
        query={entries}
        row={(entry) => (
          <p className="flex flex-wrap justify-between gap-2">
            <span>
              {t(`entry.${entry.type}`)} · {date(entry.createdAt)}
              {entry.reason && ` · ${entry.reason}`}
            </span>
            <span className="font-semibold tabular-nums">
              {money(entry.amountKurus)}
            </span>
          </p>
        )}
      />
    </div>
  );
}

function RefundForm({
  onSubmit,
}: {
  onSubmit: (amountKurus: number, reason: string) => void;
}) {
  const t = useTranslations("Balances");
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const kurus = parseKurus(amount);

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        className="mt-1 min-h-11"
        onClick={() => setOpen(true)}
      >
        {t("askRefund")}
      </Button>
    );
  }
  return (
    <form
      className="mt-2 grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!kurus || !reason.trim()) return;
        onSubmit(kurus, reason.trim());
        setOpen(false);
      }}
    >
      <label className="block text-sm font-medium">
        {t("amount")}
        <input
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className={FIELD}
        />
      </label>
      <label className="block text-sm font-medium">
        {t("reason")}
        <input
          value={reason}
          maxLength={200}
          onChange={(event) => setReason(event.target.value)}
          className={FIELD}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="min-h-11"
          disabled={!kurus || !reason.trim()}
        >
          {t("confirmRefund")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

export function RefundRow({
  refund,
  admin,
  send,
}: {
  refund: Refund;
  admin: boolean;
  send: (write: Write) => void;
}) {
  const t = useTranslations("Balances");
  const { money, date } = useMoneyFormat();
  const [reason, setReason] = useState("");
  const base = `/v1/admin/online-payments/refunds/${refund.id}`;
  return (
    <>
      <p>
        {refund.orderNumber !== null && `#${refund.orderNumber} · `}
        {date(refund.createdAt)} · {money(refund.amountKurus)} ·{" "}
        <span className="font-semibold">
          {t(`refundStatus.${refund.status}`)}
        </span>
      </p>
      <p className="text-sm text-muted-foreground">
        {refund.rejectionReason ?? refund.reason}
      </p>
      {admin && refund.status === "REQUESTED" && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <Button
            type="button"
            className="min-h-11"
            onClick={() => send({ method: "POST", path: `${base}/approve` })}
          >
            {t("approve")}
          </Button>
          <label className="block text-sm">
            {t("reason")}
            <input
              value={reason}
              maxLength={200}
              onChange={(event) => setReason(event.target.value)}
              className={FIELD}
            />
          </label>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={!reason.trim()}
            onClick={() =>
              send({
                method: "POST",
                path: `${base}/reject`,
                body: { reason: reason.trim() },
              })
            }
          >
            {t("reject")}
          </Button>
        </div>
      )}
      {admin && refund.status === "UNKNOWN" && (
        <div className="mt-2 flex flex-wrap gap-2">
          {[true, false].map((refunded) => (
            <Button
              key={String(refunded)}
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() =>
                send({
                  method: "POST",
                  path: `${base}/settle`,
                  body: { refunded },
                })
              }
            >
              {t(refunded ? "wasRefunded" : "wasNotRefunded")}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}

function AccountsSection({
  accounts,
  path,
  readOnly,
  send,
}: {
  accounts: PayoutAccount[];
  path: string;
  readOnly: boolean;
  send: (write: Write) => void;
}) {
  const t = useTranslations("Balances");
  const empty: AccountInput = { kind: "IBAN", value: "", holderName: "" };
  const [draft, setDraft] = useState(empty);

  return (
    <section className={CARD}>
      <h2 className="text-xl font-semibold">{t("accounts")}</h2>
      <ul className="mt-2 divide-y">
        {accounts.map((account) => (
          <li
            key={account.id}
            className="flex flex-wrap items-center justify-between gap-2 py-2"
          >
            <span className="min-w-0">
              <span className="block break-words">{account.holderName}</span>
              <span className="block text-sm break-all text-muted-foreground">
                {account.value}
              </span>
              {account.isNew && (
                <span className="block text-sm font-semibold text-destructive">
                  {t("newAccount")}
                </span>
              )}
            </span>
            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() =>
                  send({ method: "DELETE", path: `${path}/${account.id}` })
                }
              >
                {t("remove")}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && (
        <form
          className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            send({ method: "POST", path, body: draft });
            setDraft(empty);
          }}
        >
          <label className="block text-sm font-medium">
            {t("kind")}
            <select
              value={draft.kind}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  kind: event.target.value as AccountInput["kind"],
                })
              }
              className={FIELD}
            >
              {(["IBAN", "PHONE", "EMAIL"] as const).map((kind) => (
                <option key={kind} value={kind}>
                  {t(`kinds.${kind}`)}
                </option>
              ))}
            </select>
          </label>
          {(["value", "holderName"] as const).map((field) => (
            <label key={field} className="block text-sm font-medium">
              {t(field)}
              <input
                required
                value={draft[field]}
                maxLength={120}
                onChange={(event) =>
                  setDraft({ ...draft, [field]: event.target.value })
                }
                className={FIELD}
              />
            </label>
          ))}
          <Button type="submit" className="min-h-12 self-end">
            {t("addAccount")}
          </Button>
        </form>
      )}
    </section>
  );
}

function AdminForms({
  businessId,
  accounts,
  send,
  surface,
}: {
  businessId: string;
  accounts: PayoutAccount[];
  send: (write: Write) => void;
  surface: Surface;
}) {
  const t = useTranslations("Balances");
  const base = `/v1/admin/online-payments/businesses/${businessId}`;
  const commission = useMoneyRead<{
    commissionBasisPoints: number | null;
    effectiveBasisPoints: number;
  }>(surface, `${base}/commission`);
  const [method, setMethod] = useState<Payout["method"]>("ACCOUNT");
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [accountId, setAccountId] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [rate, setRate] = useState("");
  const [correction, setCorrection] = useState("");
  const [why, setWhy] = useState("");
  const kurus = parseKurus(amount);
  const account = accounts.find((entry) => entry.id === accountId);
  const ready =
    Boolean(kurus && paidOn) && (method !== "ACCOUNT" || Boolean(account));
  const correctionKurus = parseKurus(correction.replace(/^-/, ""));

  return (
    <section className={`${CARD} grid gap-4`}>
      <form
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          if (!confirming) return setConfirming(true);
          send({
            method: "POST",
            path: `${base}/payouts`,
            body: {
              amountKurus: kurus,
              paidOn,
              method,
              ...(method === "ACCOUNT" && { accountId }),
              ...(note.trim() && { note: note.trim() }),
            },
          });
          setConfirming(false);
          setAmount("");
          setNote("");
        }}
      >
        <h2 className="text-xl font-semibold sm:col-span-2">{t("markSent")}</h2>
        <label className="block text-sm font-medium">
          {t("amount")}
          <input
            inputMode="decimal"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setConfirming(false);
            }}
            className={FIELD}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("paidOn")}
          <input
            type="date"
            value={paidOn}
            onChange={(event) => setPaidOn(event.target.value)}
            className={FIELD}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("how")}
          <select
            value={method}
            onChange={(event) => {
              setMethod(event.target.value as Payout["method"]);
              setConfirming(false);
            }}
            className={FIELD}
          >
            {(["ACCOUNT", "CASH", "OTHER"] as const).map((value) => (
              <option key={value} value={value}>
                {t(`method.${value}`)}
              </option>
            ))}
          </select>
        </label>
        {method === "ACCOUNT" && (
          <label className="block text-sm font-medium">
            {t("accounts")}
            <select
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
              className={FIELD}
            >
              <option value="">{t("choose")}</option>
              {accounts.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.holderName} · {entry.value}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block text-sm font-medium sm:col-span-2">
          {t("note")}
          <input
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            className={FIELD}
          />
        </label>
        {account?.isNew && method === "ACCOUNT" && (
          <Banner variant="warning" title={t("newAccountWarning")} />
        )}
        <Button
          type="submit"
          className="min-h-12 sm:col-span-2"
          disabled={!ready}
        >
          {t(confirming ? "confirmSent" : "markSent")}
        </Button>
      </form>

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const basisPoints = rate.trim() ? parseBasisPoints(rate) : null;
          if (rate.trim() && basisPoints === null) return;
          send({
            method: "PUT",
            path: `${base}/commission`,
            body: { commissionBasisPoints: basisPoints },
          });
          setRate("");
        }}
      >
        <label className="block text-sm font-medium">
          {t("commissionRate", {
            current: (commission.data?.effectiveBasisPoints ?? 0) / 100,
          })}
          <input
            inputMode="decimal"
            value={rate}
            placeholder={t("useDefault")}
            onChange={(event) => setRate(event.target.value)}
            className={FIELD}
          />
        </label>
        <Button type="submit" variant="outline" className="min-h-12">
          {t("save")}
        </Button>
      </form>

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!correctionKurus || !why.trim()) return;
          send({
            method: "POST",
            path: `${base}/corrections`,
            body: {
              amountKurus: correction.trim().startsWith("-")
                ? -correctionKurus
                : correctionKurus,
              reason: why.trim(),
            },
          });
          setCorrection("");
          setWhy("");
        }}
      >
        <label className="block text-sm font-medium">
          {t("correction")}
          <input
            inputMode="decimal"
            value={correction}
            onChange={(event) => setCorrection(event.target.value)}
            className={FIELD}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("reason")}
          <input
            value={why}
            maxLength={200}
            onChange={(event) => setWhy(event.target.value)}
            className={FIELD}
          />
        </label>
        <Button type="submit" variant="outline" className="min-h-12">
          {t("addCorrection")}
        </Button>
      </form>
    </section>
  );
}
