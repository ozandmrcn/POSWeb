/*
 * Printers (POS Cloud) & stations workspace (Phase 20.3, backend Phase 21).
 *
 * Everyone with a business can open `/printers` to view printer/station status
 * and download POS Cloud. Editing stations, devices, routes, product
 * assignments, auto-send, and viewing job history require `PRINTERS_MANAGE`.
 */
"use client";

import {
  ArrowDown,
  ArrowUp,
  Download,
  Monitor,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe } from "@/features/auth/hooks/use-me";
import { useListCategories } from "@/features/menu/hooks/use-list-categories";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { mayUser } from "@/features/permissions/may-user";
import { useSessionState } from "@/lib/session/use-session-state";
import { cn } from "@/lib/utils";
import {
  useArchiveStation,
  useAssignStationProducts,
  useCreateStation,
  useListPrintDevices,
  useListPrintJobs,
  useListStations,
  usePrinterStatus,
  usePrintSettings,
  useRemovePrintRoute,
  useRenamePrintDevice,
  useReorderStations,
  useReprintJob,
  useRevokePrintDevice,
  useSetPrintRoute,
  useTestPrintStation,
  useUpdatePrintSettings,
  useUpdateStation,
} from "../hooks/printing-hooks";

const POS_CLOUD_RELEASES_URL =
  "https://github.com/ozandmrcn/POSCloud/releases/latest";

const JOB_STATUS_FILTERS = [
  "",
  "QUEUED",
  "DELIVERED",
  "PRINTED",
  "FAILED",
  "EXPIRED",
  "CANCELLED",
  "UNROUTED",
] as const;

function formatDateTime(dateStr: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(dateStr));
}

export function PrintersPageContent() {
  const t = useTranslations("PrintersPage");
  const locale = useLocale();
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const rawBusinessId: unknown = me.data?.businessId;
  const businessId =
    typeof rawBusinessId === "string" && rawBusinessId.length > 0
      ? rawBusinessId
      : null;
  const canManage = mayUser(me.data, "PRINTERS_MANAGE");

  const statusQuery = usePrinterStatus({
    businessId,
    enabled: signedIn && Boolean(businessId),
  });
  const stationsQuery = useListStations({
    businessId,
    enabled: signedIn && Boolean(businessId),
  });
  const devicesQuery = useListPrintDevices({
    businessId,
    enabled: signedIn && Boolean(businessId) && canManage,
  });
  const settingsQuery = usePrintSettings({
    businessId,
    enabled: signedIn && Boolean(businessId) && canManage,
  });
  const categoriesQuery = useListCategories({
    businessId: businessId ?? "",
    enabled: signedIn && Boolean(businessId) && canManage,
  });
  const productsQuery = useListProducts({
    businessId: businessId ?? "",
    enabled: signedIn && Boolean(businessId) && canManage,
  });

  const [jobStationFilter, setJobStationFilter] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState("");
  const [from24h] = useState(() =>
    new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  );
  const jobsQuery = useListPrintJobs({
    businessId,
    stationId: jobStationFilter || undefined,
    status: jobStatusFilter || undefined,
    from: from24h,
    limit: 50,
    enabled: signedIn && Boolean(businessId) && canManage,
  });

  const createStation = useCreateStation({ businessId });
  const updateStation = useUpdateStation({ businessId });
  const archiveStation = useArchiveStation({ businessId });
  const reorderStations = useReorderStations({ businessId });
  const assignProducts = useAssignStationProducts({ businessId });
  const setRoute = useSetPrintRoute({ businessId });
  const removeRoute = useRemovePrintRoute({ businessId });
  const testPrint = useTestPrintStation({ businessId });
  const renameDevice = useRenamePrintDevice({ businessId });
  const revokeDevice = useRevokePrintDevice({ businessId });
  const updateSettings = useUpdatePrintSettings({ businessId });
  const reprintJob = useReprintJob({ businessId });

  const [feedback, setFeedback] = useState<{
    variant: "success" | "error";
    text: string;
  } | null>(null);
  const [newStationName, setNewStationName] = useState("");
  const [newStationReceipt, setNewStationReceipt] = useState(false);
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [editingDeviceName, setEditingDeviceName] = useState("");
  const [revokeConfirmId, setRevokeConfirmId] = useState<string | null>(null);
  const [editingStationId, setEditingStationId] = useState<string | null>(null);
  const [editingStationName, setEditingStationName] = useState("");
  const [archiveConfirmId, setArchiveConfirmId] = useState<string | null>(null);

  // Product assignment state
  const [assignStationId, setAssignStationId] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  if (!signedIn || me.isLoading || statusQuery.isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (me.isError || statusQuery.isError) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Banner variant="error" title={t("error")} />
      </main>
    );
  }

  const stations = stationsQuery.data?.data ?? [];
  const statusStations = statusQuery.data?.stations ?? [];
  const statusByStation = new Map(statusStations.map((s) => [s.stationId, s]));
  const statusDevices = statusQuery.data?.devices ?? [];
  const devices = canManage
    ? (devicesQuery.data?.data ?? statusDevices)
    : statusDevices;
  const deviceOnlineMap = new Map(statusDevices.map((d) => [d.id, d.online]));

  const categories = categoriesQuery.data?.data ?? [];
  const products = productsQuery.data?.data ?? [];
  const jobs = jobsQuery.data?.data ?? [];

  const notify = (variant: "success" | "error", text: string) =>
    setFeedback({ variant, text });

  const handleAddStation = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newStationName.trim();
    if (!name) return;
    try {
      await createStation.mutateAsync({
        name,
        isReceiptStation: newStationReceipt,
      });
      setNewStationName("");
      setNewStationReceipt(false);
      notify("success", t("stationSaved"));
    } catch {
      notify("error", t("actionFailed"));
    }
  };

  const handleMoveStation = async (index: number, delta: -1 | 1) => {
    const next = [...stations];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    try {
      await reorderStations.mutateAsync({
        stationIds: next.map((s) => s.id),
      });
    } catch {
      notify("error", t("actionFailed"));
    }
  };

  const handleSaveStationProducts = async () => {
    if (!assignStationId) return;
    try {
      await assignProducts.mutateAsync({
        stationId: assignStationId,
        input: {
          categoryIds: selectedCategoryIds,
          productIds: selectedProductIds,
        },
      });
      notify("success", t("productsAssigned"));
    } catch {
      notify("error", t("actionFailed"));
    }
  };

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(productSearch.trim().toLowerCase()),
  );
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(productSearch.trim().toLowerCase()),
  );

  const toggleId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>

      {!canManage && <Banner variant="info" title={t("readOnlyNotice")} />}
      {feedback && <Banner variant={feedback.variant} title={feedback.text} />}

      {/* 1. Computers (paired PCs) */}
      <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold break-words">
              {t("computersTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("computersBody")}
            </p>
          </div>
          <a
            href={POS_CLOUD_RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target inline-flex items-center gap-2 rounded-2xl border bg-background px-4 text-sm font-semibold hover:bg-accent"
          >
            <Download aria-hidden="true" className="size-4" />
            <span>{t("downloadButton")}</span>
          </a>
        </div>

        {devices.length === 0 ? (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-dashed p-5">
            <p className="text-base text-muted-foreground">
              {t("computersEmpty")}
            </p>
            <div>
              <a
                href={POS_CLOUD_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground"
              >
                <Download aria-hidden="true" className="size-5" />
                <span>{t("downloadButton")}</span>
              </a>
            </div>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {devices.map((device) => {
              const online = deviceOnlineMap.get(device.id) ?? false;
              const isEditing = editingDeviceId === device.id;
              return (
                <li
                  key={device.id}
                  className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-background p-4"
                >
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
                        <Monitor
                          aria-hidden="true"
                          className={cn(
                            "size-5",
                            online
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground",
                          )}
                        />
                      </span>
                      <div className="min-w-0">
                        {isEditing ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              aria-label={t("deviceNameLabel")}
                              value={editingDeviceName}
                              onChange={(e) =>
                                setEditingDeviceName(e.target.value)
                              }
                              className="w-48"
                            />
                            <Button
                              type="button"
                              size="lg"
                              disabled={renameDevice.isPending}
                              onClick={async () => {
                                const name = editingDeviceName.trim();
                                if (!name) return;
                                try {
                                  await renameDevice.mutateAsync({
                                    deviceId: device.id,
                                    input: { name },
                                  });
                                  setEditingDeviceId(null);
                                  notify("success", t("deviceRenamed"));
                                } catch {
                                  notify("error", t("actionFailed"));
                                }
                              }}
                            >
                              {t("save")}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="lg"
                              onClick={() => setEditingDeviceId(null)}
                            >
                              {t("cancel")}
                            </Button>
                          </div>
                        ) : (
                          <p className="font-semibold break-words">
                            {device.name}
                          </p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {online
                            ? t("online")
                            : device.lastSeenAt
                              ? t("lastSeen", {
                                  date: formatDateTime(
                                    device.lastSeenAt,
                                    locale,
                                  ),
                                })
                              : t("offline")}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground break-words">
                          {device.printers.length > 0
                            ? device.printers.map((p) => p.name).join(", ")
                            : t("noPrintersReported")}
                        </p>
                      </div>
                    </div>

                    {canManage && !isEditing && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() => {
                            setEditingDeviceId(device.id);
                            setEditingDeviceName(device.name);
                          }}
                        >
                          {t("rename")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() => setRevokeConfirmId(device.id)}
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                          {t("removeDevice")}
                        </Button>
                      </div>
                    )}
                  </div>

                  {revokeConfirmId === device.id && (
                    <div
                      role="alertdialog"
                      aria-label={t("revokeTitle")}
                      className="flex flex-col gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                    >
                      <p className="text-sm font-semibold">
                        {t("revokeTitle")}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {t("revokeBody")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="destructive"
                          size="lg"
                          disabled={revokeDevice.isPending}
                          onClick={async () => {
                            try {
                              await revokeDevice.mutateAsync(device.id);
                              setRevokeConfirmId(null);
                              notify("success", t("deviceRemoved"));
                            } catch {
                              notify("error", t("actionFailed"));
                            }
                          }}
                        >
                          {t("confirmRemoveDevice")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() => setRevokeConfirmId(null)}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2. Stations */}
      <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
        <h2 className="text-xl font-semibold break-words">
          {t("stationsTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("stationsBody")}
        </p>

        {canManage && (
          <form
            onSubmit={(e) => void handleAddStation(e)}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-xs">
              <label htmlFor="new-station-name" className="text-sm font-medium">
                {t("stationNameLabel")}
              </label>
              <Input
                id="new-station-name"
                value={newStationName}
                onChange={(e) => setNewStationName(e.target.value)}
                placeholder={t("stationNamePlaceholder")}
              />
            </div>
            <label className="touch-target flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={newStationReceipt}
                onChange={(e) => setNewStationReceipt(e.target.checked)}
                className="size-4 accent-primary"
              />
              <span>{t("receiptStationLabel")}</span>
            </label>
            <Button type="submit" size="lg" disabled={createStation.isPending}>
              <Plus aria-hidden="true" className="size-5" />
              {t("addStation")}
            </Button>
          </form>
        )}

        {stations.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed p-5 text-base text-muted-foreground">
            {t("stationsEmpty")}
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {stations.map((station, index) => {
              const stStatus = statusByStation.get(station.id);
              const ready = stStatus?.ready ?? false;
              const route = stStatus?.route ?? null;
              const selectedDevice = route
                ? devices.find((d) => d.id === route.deviceId)
                : undefined;
              const isEditing = editingStationId === station.id;

              return (
                <li
                  key={station.id}
                  className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-background p-4"
                >
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <Printer
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 size-5 shrink-0",
                          ready
                            ? "text-emerald-600 dark:text-emerald-400"
                            : route
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-muted-foreground",
                        )}
                      />
                      <div className="min-w-0">
                        {isEditing ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              aria-label={t("stationNameLabel")}
                              value={editingStationName}
                              onChange={(e) =>
                                setEditingStationName(e.target.value)
                              }
                              className="w-48"
                            />
                            <Button
                              type="button"
                              size="lg"
                              disabled={updateStation.isPending}
                              onClick={async () => {
                                const name = editingStationName.trim();
                                if (!name) return;
                                try {
                                  await updateStation.mutateAsync({
                                    stationId: station.id,
                                    input: { name },
                                  });
                                  setEditingStationId(null);
                                  notify("success", t("stationSaved"));
                                } catch {
                                  notify("error", t("actionFailed"));
                                }
                              }}
                            >
                              {t("save")}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="lg"
                              onClick={() => setEditingStationId(null)}
                            >
                              {t("cancel")}
                            </Button>
                          </div>
                        ) : (
                          <p className="font-semibold break-words">
                            {station.name}
                            {station.isReceiptStation && (
                              <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                                {t("receiptStationBadge")}
                              </span>
                            )}
                          </p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {route
                            ? `${selectedDevice?.name ?? route.deviceId} · ${route.printerName}`
                            : t("unrouted")}
                        </p>
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          aria-label={t("moveUp")}
                          disabled={index === 0 || reorderStations.isPending}
                          onClick={() => void handleMoveStation(index, -1)}
                        >
                          <ArrowUp aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          aria-label={t("moveDown")}
                          disabled={
                            index === stations.length - 1 ||
                            reorderStations.isPending
                          }
                          onClick={() => void handleMoveStation(index, 1)}
                        >
                          <ArrowDown aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() => {
                            setEditingStationId(station.id);
                            setEditingStationName(station.name);
                          }}
                        >
                          {t("rename")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          disabled={testPrint.isPending}
                          onClick={async () => {
                            try {
                              await testPrint.mutateAsync(station.id);
                              notify("success", t("testPrintQueued"));
                            } catch {
                              notify("error", t("actionFailed"));
                            }
                          }}
                        >
                          {t("testPrint")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() => setArchiveConfirmId(station.id)}
                        >
                          {t("archive")}
                        </Button>
                      </div>
                    )}
                  </div>

                  {canManage && (
                    <StationRouteControls
                      stationId={station.id}
                      isReceiptStation={station.isReceiptStation}
                      route={route}
                      devices={devices}
                      t={t}
                      onSetReceipt={async (checked) => {
                        try {
                          await updateStation.mutateAsync({
                            stationId: station.id,
                            input: { isReceiptStation: checked },
                          });
                          notify("success", t("stationSaved"));
                        } catch {
                          notify("error", t("actionFailed"));
                        }
                      }}
                      onSaveRoute={async (input) => {
                        try {
                          await setRoute.mutateAsync({
                            stationId: station.id,
                            input,
                          });
                          notify("success", t("routeSaved"));
                        } catch {
                          notify("error", t("actionFailed"));
                        }
                      }}
                      onRemoveRoute={async () => {
                        try {
                          await removeRoute.mutateAsync(station.id);
                          notify("success", t("routeRemoved"));
                        } catch {
                          notify("error", t("actionFailed"));
                        }
                      }}
                    />
                  )}

                  {archiveConfirmId === station.id && (
                    <div
                      role="alertdialog"
                      aria-label={t("archiveConfirmTitle")}
                      className="flex flex-col gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                    >
                      <p className="text-sm font-semibold">
                        {t("archiveConfirmTitle")}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {t("archiveConfirmBody")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="destructive"
                          size="lg"
                          disabled={archiveStation.isPending}
                          onClick={async () => {
                            try {
                              await archiveStation.mutateAsync(station.id);
                              setArchiveConfirmId(null);
                              notify("success", t("stationArchived"));
                            } catch {
                              notify("error", t("actionFailed"));
                            }
                          }}
                        >
                          {t("confirmArchive")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() => setArchiveConfirmId(null)}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 3. Products per station */}
      {canManage && stations.length > 0 && (
        <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <h2 className="text-xl font-semibold break-words">
            {t("productsTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("productsBody")}
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <select
              aria-label={t("selectStation")}
              value={assignStationId}
              onChange={(e) => setAssignStationId(e.target.value)}
              className="touch-target min-w-[180px] rounded-xl border bg-background px-3 text-base"
            >
              <option value="">{t("selectStation")}</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <Input
              aria-label={t("searchProducts")}
              placeholder={t("searchProducts")}
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              className="min-w-0 flex-1 sm:max-w-xs"
            />
            <Button
              type="button"
              size="lg"
              disabled={!assignStationId || assignProducts.isPending}
              onClick={() => void handleSaveStationProducts()}
            >
              {t("assignSelected")}
            </Button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="min-w-0 rounded-2xl border p-4">
              <h3 className="font-semibold">{t("categoriesLabel")}</h3>
              <ul className="mt-2 flex flex-col gap-1">
                {filteredCategories.map((c) => (
                  <li key={c.id}>
                    <label className="touch-target flex cursor-pointer items-center gap-2 text-base">
                      <input
                        type="checkbox"
                        checked={selectedCategoryIds.includes(c.id)}
                        onChange={() =>
                          setSelectedCategoryIds((prev) => toggleId(prev, c.id))
                        }
                        className="size-4 accent-primary"
                      />
                      <span className="truncate">{c.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
            <div className="min-w-0 rounded-2xl border p-4">
              <h3 className="font-semibold">{t("productsLabel")}</h3>
              <ul className="mt-2 flex flex-col gap-1">
                {filteredProducts.map((p) => (
                  <li key={p.id}>
                    <label className="touch-target flex cursor-pointer items-center gap-2 text-base">
                      <input
                        type="checkbox"
                        checked={selectedProductIds.includes(p.id)}
                        onChange={() =>
                          setSelectedProductIds((prev) => toggleId(prev, p.id))
                        }
                        className="size-4 accent-primary"
                      />
                      <span className="truncate">{p.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* 4. Auto-send to kitchen */}
      {canManage && (
        <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-semibold break-words">
                {t("autoSendTitle")}
              </h2>
              <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                {t("autoSendBody")}
              </p>
            </div>
            <label className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-2xl border bg-background px-4 py-2 text-base font-medium">
              <input
                type="checkbox"
                checked={settingsQuery.data?.autoSendToKitchen ?? false}
                disabled={settingsQuery.isLoading || updateSettings.isPending}
                onChange={async (e) => {
                  try {
                    await updateSettings.mutateAsync({
                      autoSendToKitchen: e.target.checked,
                    });
                    notify("success", t("settingsSaved"));
                  } catch {
                    notify("error", t("actionFailed"));
                  }
                }}
                className="size-5 accent-primary"
              />
              <span>
                {settingsQuery.data?.autoSendToKitchen ? t("on") : t("off")}
              </span>
            </label>
          </div>
        </section>
      )}

      {/* 5. Recent prints (last 24 hours) */}
      {canManage && (
        <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold break-words">
                {t("recentPrintsTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("recentPrintsBody")}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void jobsQuery.refetch()}
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              {t("refresh")}
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <select
              aria-label={t("filterStation")}
              value={jobStationFilter}
              onChange={(e) => setJobStationFilter(e.target.value)}
              className="touch-target min-w-[160px] rounded-xl border bg-background px-3 text-base"
            >
              <option value="">{t("allStations")}</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label={t("filterStatus")}
              value={jobStatusFilter}
              onChange={(e) => setJobStatusFilter(e.target.value)}
              className="touch-target min-w-[160px] rounded-xl border bg-background px-3 text-base"
            >
              {JOB_STATUS_FILTERS.map((st) => (
                <option key={st || "ALL"} value={st}>
                  {st ? t(`jobStatuses.${st}`) : t("allStatuses")}
                </option>
              ))}
            </select>
          </div>

          {jobs.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed p-5 text-base text-muted-foreground">
              {t("recentPrintsEmpty")}
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {jobs.map((job) => (
                <li
                  key={job.id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-background p-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      {job.stationName} · {t(`jobStatuses.${job.status}`)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatDateTime(job.createdAt, locale)}
                      {job.printerName ? ` · ${job.printerName}` : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={reprintJob.isPending}
                    onClick={async () => {
                      try {
                        await reprintJob.mutateAsync({ jobId: job.id });
                        notify("success", t("reprintQueued"));
                      } catch {
                        notify("error", t("actionFailed"));
                      }
                    }}
                  >
                    {t("reprint")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 6. Get POS Cloud */}
      <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
        <h2 className="text-xl font-semibold break-words">
          {t("getPosCloudTitle")}
        </h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-base text-muted-foreground">
          <li>{t("step1")}</li>
          <li>{t("step2")}</li>
          <li>{t("step3")}</li>
        </ol>
        <p className="mt-3 text-sm text-muted-foreground">
          {t("windowsSmartScreenNote")}
        </p>
        <div className="mt-4">
          <a
            href={POS_CLOUD_RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-5 font-semibold text-primary-foreground"
          >
            <Download aria-hidden="true" className="size-5" />
            <span>{t("downloadButton")}</span>
          </a>
        </div>
      </section>
    </main>
  );
}

function StationRouteControls({
  stationId,
  isReceiptStation,
  route,
  devices,
  t,
  onSetReceipt,
  onSaveRoute,
  onRemoveRoute,
}: {
  stationId: string;
  isReceiptStation: boolean;
  route: { deviceId: string; printerName: string } | null;
  devices: readonly {
    id: string;
    name: string;
    printers: readonly { name: string }[];
  }[];
  t: ReturnType<typeof useTranslations<"PrintersPage">>;
  onSetReceipt: (checked: boolean) => Promise<void>;
  onSaveRoute: (input: {
    deviceId: string;
    printerName: string;
    paperWidth: 58 | 80;
    copies: number;
  }) => Promise<void>;
  onRemoveRoute: () => Promise<void>;
}) {
  const [deviceId, setDeviceId] = useState(route?.deviceId ?? "");
  const [printerName, setPrinterName] = useState(route?.printerName ?? "");
  const [paperWidth, setPaperWidth] = useState<58 | 80>(80);
  const [copies, setCopies] = useState(1);

  const selectedDevice = devices.find((d) => d.id === deviceId);
  const printers = selectedDevice?.printers ?? [];

  return (
    <div className="flex min-w-0 flex-wrap items-end gap-3 border-t border-border/70 pt-3">
      <label className="touch-target flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isReceiptStation}
          onChange={(e) => void onSetReceipt(e.target.checked)}
          className="size-4 accent-primary"
        />
        <span>{t("receiptStationLabel")}</span>
      </label>

      <select
        aria-label={`${stationId}-device`}
        value={deviceId}
        onChange={(e) => {
          setDeviceId(e.target.value);
          setPrinterName("");
        }}
        className="touch-target min-w-[150px] rounded-xl border bg-background px-3 text-base"
      >
        <option value="">{t("chooseComputer")}</option>
        {devices.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>

      <select
        aria-label={`${stationId}-printer`}
        value={printerName}
        onChange={(e) => setPrinterName(e.target.value)}
        className="touch-target min-w-[160px] rounded-xl border bg-background px-3 text-base"
      >
        <option value="">{t("choosePrinter")}</option>
        {printers.map((p) => (
          <option key={p.name} value={p.name}>
            {p.name}
          </option>
        ))}
      </select>

      <select
        aria-label={`${stationId}-width`}
        value={paperWidth}
        onChange={(e) => setPaperWidth(Number(e.target.value) as 58 | 80)}
        className="touch-target rounded-xl border bg-background px-3 text-base"
      >
        <option value={80}>80 mm</option>
        <option value={58}>58 mm</option>
      </select>

      <select
        aria-label={`${stationId}-copies`}
        value={copies}
        onChange={(e) => setCopies(Number(e.target.value))}
        className="touch-target rounded-xl border bg-background px-3 text-base"
      >
        <option value={1}>1×</option>
        <option value={2}>2×</option>
        <option value={3}>3×</option>
      </select>

      <Button
        type="button"
        size="lg"
        disabled={!deviceId || !printerName}
        onClick={() =>
          void onSaveRoute({ deviceId, printerName, paperWidth, copies })
        }
      >
        {t("saveRoute")}
      </Button>
      {route && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => void onRemoveRoute()}
        >
          {t("clearRoute")}
        </Button>
      )}
    </div>
  );
}
