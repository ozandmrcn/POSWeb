/*
 * The optional customer account: sign in or register, own orders, save an
 * order to the account and delete the account for good.
 */
"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { useCustomer, useCustomerOrders, useCustomerProfile } from "./hooks";

const FIELD =
  "mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base";

export function AccountPageContent({ claimCode }: { claimCode?: string }) {
  const t = useTranslations("Account");
  const locale = useLocale();
  const api = useCustomer();
  const state = useSyncExternalStore(
    (listener) => api.manager.subscribe(listener),
    () => api.manager.getState().status,
    () => "restoring" as const,
  );
  useEffect(() => {
    void api.manager.restoreSession();
  }, [api.manager]);
  const signedIn = state === "signed-in";
  const profile = useCustomerProfile(api, signedIn);
  const orders = useCustomerOrders(api, signedIn);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");

  const { mutate: claim } = api.claim;
  useEffect(() => {
    if (signedIn && claimCode) claim(claimCode);
  }, [signedIn, claimCode, claim]);

  if (state === "restoring") return <PosOsLoader label={t("loading")} />;

  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "TRY",
  });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md min-w-0 flex-col gap-4 bg-background px-4 py-6 text-foreground">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <LocaleSwitcher compact />
      </div>

      {!signedIn ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            api.signIn.mutate({
              mode,
              email: String(values.get("email")),
              password: String(values.get("password")),
              ...(mode === "register" && {
                name: String(values.get("name")),
              }),
            });
          }}
        >
          <p className="text-base text-muted-foreground">{t("optional")}</p>
          {mode === "register" && (
            <label className="block text-sm font-medium">
              {t("name")}
              <input
                name="name"
                autoComplete="name"
                required
                maxLength={120}
                className={FIELD}
              />
            </label>
          )}
          <label className="block text-sm font-medium">
            {t("email")}
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              className={FIELD}
            />
          </label>
          <label className="block text-sm font-medium">
            {t("password")}
            <input
              name="password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={8}
              maxLength={128}
              className={FIELD}
            />
          </label>
          {api.signIn.isError && (
            <Banner variant="error" title={t("signInError")} />
          )}
          <Button
            type="submit"
            size="lg"
            className="min-h-12"
            disabled={api.signIn.isPending}
          >
            {t(mode)}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
          >
            {t(mode === "login" ? "toRegister" : "toLogin")}
          </Button>
        </form>
      ) : (
        <>
          <p className="text-base break-words">
            {profile.data?.name} · {profile.data?.email}
          </p>
          {api.claim.isSuccess && (
            <Banner variant="success" title={t("claimed")} />
          )}
          {api.claim.isError && (
            <Banner variant="error" title={t("claimError")} />
          )}
          <section aria-labelledby="orders-title">
            <h2 id="orders-title" className="text-xl font-semibold">
              {t("orders")}
            </h2>
            {orders.isError && (
              <Banner variant="error" title={t("loadError")} />
            )}
            {orders.data?.data.length === 0 && (
              <p className="mt-2 text-muted-foreground">{t("noOrders")}</p>
            )}
            <ul className="mt-2 divide-y">
              {orders.data?.data.map((order) => (
                <li key={order.orderCode}>
                  <Link
                    href={`/o/${order.orderCode}`}
                    className="flex min-h-12 items-center justify-between gap-3 py-2"
                  >
                    <span className="min-w-0 break-words">
                      {order.businessName}
                      <span className="block text-sm text-muted-foreground">
                        {new Intl.DateTimeFormat(locale, {
                          dateStyle: "medium",
                        }).format(new Date(order.createdAt))}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold">
                      {money.format(order.totalKurus / 100)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => void api.signOut()}
          >
            {t("signOut")}
          </Button>
          {!deleting ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 text-destructive"
              onClick={() => setDeleting(true)}
            >
              {t("delete")}
            </Button>
          ) : (
            <form
              className="grid gap-3 rounded-3xl border border-destructive p-4"
              onSubmit={(event) => {
                event.preventDefault();
                api.remove.mutate(password);
              }}
            >
              <p>{t("deleteWarning")}</p>
              {profile.data?.hasPassword && (
                <label className="block text-sm font-medium">
                  {t("password")}
                  <input
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={FIELD}
                  />
                </label>
              )}
              {api.remove.isError && (
                <Banner
                  variant="error"
                  title={t(
                    api.remove.error instanceof ApiError &&
                      api.remove.error.status === 401
                      ? "wrongPassword"
                      : "loadError",
                  )}
                />
              )}
              <Button
                type="submit"
                variant="destructive"
                className="min-h-11"
                disabled={api.remove.isPending}
              >
                {t("deleteConfirm")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setDeleting(false)}
              >
                {t("keep")}
              </Button>
            </form>
          )}
        </>
      )}
    </main>
  );
}
