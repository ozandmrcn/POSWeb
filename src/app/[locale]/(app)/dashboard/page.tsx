/*
 * Dashboard visual prototype. It is deliberately self-contained until the
 * dashboard API contract is planned; the sample values are labelled as a
 * preview so the UI never presents invented business data as authoritative.
 */
import { getTranslations } from "next-intl/server";
import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  BellRing,
  Clock3,
  Coffee,
  CreditCard,
  Flame,
  LayoutGrid,
  Plus,
  Receipt,
  Sparkles,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import { Link } from "@/i18n/navigation";

const tablePreview = [
  {
    nameKey: "terrace",
    status: "busy",
    detailKey: "terraceDetail",
    amountKey: "terraceAmount",
  },
  {
    nameKey: "window",
    status: "ready",
    detailKey: "windowDetail",
    amountKey: "windowAmount",
  },
  {
    nameKey: "bar",
    status: "busy",
    detailKey: "barDetail",
    amountKey: "barAmount",
  },
  {
    nameKey: "garden",
    status: "free",
    detailKey: "gardenDetail",
    amountKey: "gardenAmount",
  },
];

const activityPreview = [
  {
    icon: Receipt,
    titleKey: "orderClosed",
    detailKey: "orderClosedDetail",
    timeKey: "orderClosedTime",
  },
  {
    icon: UsersRound,
    titleKey: "newTeamMember",
    detailKey: "newTeamMemberDetail",
    timeKey: "newTeamMemberTime",
  },
  {
    icon: CreditCard,
    titleKey: "paymentReceived",
    detailKey: "paymentReceivedDetail",
    timeKey: "paymentReceivedTime",
  },
];

const metricPreview: Array<{
  icon: LucideIcon;
  key: "revenue" | "orders" | "guests" | "avgTime";
}> = [
  { icon: TrendingUp, key: "revenue" },
  { icon: Receipt, key: "orders" },
  { icon: UsersRound, key: "guests" },
  { icon: Clock3, key: "avgTime" },
];

export default async function DashboardPage() {
  const d = await getTranslations("Dashboard");

  return (
    <main className="min-h-full bg-muted/30">
      <div className="mx-auto flex w-full max-w-[96rem] min-w-0 flex-col gap-5 px-4 py-5 sm:gap-6 sm:px-6 sm:py-7 lg:px-8">
        <header className="dashboard-reveal flex min-w-0 items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
                <Sparkles aria-hidden="true" className="size-4" />
                {d("previewBadge")}
              </span>
              <span className="hidden sm:inline">{d("lastUpdated")}</span>
            </div>
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              {d("greeting")}
            </h1>
            <p className="mt-2 max-w-prose text-base text-muted-foreground">
              {d("intro")}
            </p>
          </div>
          <button
            type="button"
            aria-label={d("notifications")}
            className="touch-target min-h-12 min-w-12 shrink-0 rounded-xl border bg-card p-2.5 text-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <BellRing aria-hidden="true" className="size-5" />
          </button>
        </header>

        <section className="dashboard-reveal dashboard-delay-1 overflow-hidden rounded-3xl bg-primary p-5 text-primary-foreground shadow-[0_1.5rem_4rem_-2rem] shadow-primary/50 sm:p-7">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1 text-sm font-medium">
                <Flame aria-hidden="true" className="size-4" />
                {d("shiftLive")}
              </p>
              <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                {d("heroTitle")}
              </h2>
              <p className="mt-2 max-w-prose text-base text-primary-foreground/80">
                {d("heroBody")}
              </p>
            </div>
            <Link
              href="/tables"
              className="touch-target-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-foreground px-4 text-base font-semibold text-primary shadow-sm transition hover:gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <LayoutGrid aria-hidden="true" className="size-5" />
              {d("openTables")}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>

        <section
          aria-label={d("metricsLabel")}
          className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4"
        >
          {metricPreview.map(({ icon: MetricIcon, key }, index) => {
            return (
              <article
                key={key}
                className={`dashboard-reveal dashboard-delay-${index + 2} min-w-0 rounded-2xl border bg-card p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md sm:p-5`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                    <MetricIcon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="hidden text-xs font-medium text-status-free sm:block">
                    {d(`metrics.${key}.trend`)}
                  </span>
                </div>
                <p className="mt-4 truncate text-sm text-muted-foreground">
                  {d(`metrics.${key}.label`)}
                </p>
                <p className="mt-1 truncate text-2xl font-semibold tracking-tight sm:text-3xl">
                  {d(`metrics.${key}.value`)}
                </p>
                <p className="mt-1 text-xs font-medium text-status-free sm:hidden">
                  {d(`metrics.${key}.trend`)}
                </p>
              </article>
            );
          })}
        </section>

        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(20rem,0.65fr)]">
          <section className="dashboard-reveal dashboard-delay-3 min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{d("floorTitle")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {d("floorBody")}
                </p>
              </div>
              <Link
                href="/tables"
                className="touch-target min-h-12 shrink-0 inline-flex items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                {d("viewAll")}
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              {tablePreview.map((table) => (
                <Link
                  href="/tables"
                  key={table.nameKey}
                  className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-background p-3 transition duration-300 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-xl ${table.status === "busy" ? "bg-status-occupied/10 text-status-occupied" : table.status === "ready" ? "bg-status-paid/10 text-status-paid" : "bg-status-free/10 text-status-free"}`}
                    >
                      <Coffee aria-hidden="true" className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {d(`tables.${table.nameKey}.name`)}
                      </span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {d(`tables.${table.nameKey}.${table.detailKey}`)}
                      </span>
                    </span>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">
                    {d(`tables.${table.nameKey}.${table.amountKey}`)}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <section className="dashboard-reveal dashboard-delay-4 min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{d("pulseTitle")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {d("pulseBody")}
                </p>
              </div>
              <span className="grid size-12 shrink-0 place-items-center rounded-full border-8 border-primary/20 border-t-primary text-sm font-semibold">
                {d("pulseScore")}
              </span>
            </div>
            <div className="mt-5 space-y-4">
              {activityPreview.map(
                ({ icon: Icon, titleKey, detailKey, timeKey }) => (
                  <div
                    key={titleKey}
                    className="flex min-w-0 items-center gap-3"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {d(`activity.${titleKey}`)}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {d(`activity.${detailKey}`)}
                      </p>
                    </div>
                    <time className="shrink-0 text-xs text-muted-foreground">
                      {d(`activity.${timeKey}`)}
                    </time>
                  </div>
                ),
              )}
            </div>
          </section>
        </div>

        <section className="dashboard-reveal dashboard-delay-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <Plus aria-hidden="true" className="size-5 text-primary" />
            <h2 className="text-xl font-semibold">{d("actionsTitle")}</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/tables"
              className="touch-target-primary inline-flex items-center gap-3 rounded-xl border bg-background px-4 text-base font-medium transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Plus aria-hidden="true" className="size-5" />
              </span>
              {d("newOrder")}
            </Link>
            <Link
              href="/menu"
              className="touch-target-primary inline-flex items-center gap-3 rounded-xl border bg-background px-4 text-base font-medium transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="grid size-9 place-items-center rounded-lg bg-accent text-primary">
                <Coffee aria-hidden="true" className="size-5" />
              </span>
              {d("editMenu")}
            </Link>
            <Link
              href="/reports"
              className="touch-target-primary inline-flex items-center gap-3 rounded-xl border bg-background px-4 text-base font-medium transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="grid size-9 place-items-center rounded-lg bg-accent text-primary">
                <TrendingUp aria-hidden="true" className="size-5" />
              </span>
              {d("dailyReport")}
            </Link>
            <Link
              href="/staff"
              className="touch-target-primary inline-flex items-center gap-3 rounded-xl border bg-background px-4 text-base font-medium transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="grid size-9 place-items-center rounded-lg bg-accent text-primary">
                <UsersRound aria-hidden="true" className="size-5" />
              </span>
              {d("manageTeam")}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
