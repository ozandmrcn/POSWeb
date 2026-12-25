/*
 * Working hours editor (Web PLAN 16.1).
 *
 * Configures the business shift window used for working-hours enforcement.
 * Owner-only: writes are disabled in read-only workspaces and backend errors
 * are mapped to translated messages. Uses the same zod schema as the client
 * validation layer so the enabled state requires start time, end time and at
 * least one weekday before the request is sent.
 */

"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { z } from "zod";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  workingHoursSchema,
  type WorkingHoursValues,
} from "../permissions-schemas";
import {
  useGetWorkingHours,
  useUpdateWorkingHours,
} from "../hooks/use-get-working-hours";
import { mapPermissionsError } from "../permissions-errors";
import type { UpdateWorkingHoursRequest } from "@/lib/api/types";

interface WorkingHoursEditorProps {
  businessId: string | null;
  readOnly: boolean;
}

const WEEKDAYS_ISO = [1, 2, 3, 4, 5, 6, 7] as const;

function WorkingHoursEditorContent({
  businessId,
  readOnly,
  config,
}: WorkingHoursEditorProps & {
  config: NonNullable<ReturnType<typeof useGetWorkingHours>["data"]>;
}) {
  const t = useTranslations("Permissions");
  const locale = useLocale();
  const update = useUpdateWorkingHours({ businessId });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Initialize from config; track edits locally
  // Config from API has startTime/endTime as Record<string, never> | null,
  // but form state uses string | null. Cast accordingly.
  const [values, setValues] = useState<WorkingHoursValues>(() => ({
    enabled: config.enabled,
    startTime: (config.startTime as string | null) ?? null,
    endTime: (config.endTime as string | null) ?? null,
    daysOfWeek: config.daysOfWeek ?? null,
  }));

  const dayLabel = (iso: number): string =>
    new Intl.DateTimeFormat(locale, { weekday: "short" }).format(
      new Date(Date.UTC(2026, 0, 4 + iso)),
    );

  const toggleDay = (iso: number) => {
    setValues((prev) => {
      const current = prev.daysOfWeek ?? [];
      if (current.includes(iso)) {
        return { ...prev, daysOfWeek: current.filter((d) => d !== iso) };
      }
      return { ...prev, daysOfWeek: [...current, iso].sort((a, b) => a - b) };
    });
  };

  const onSave = async () => {
    setSubmitError(null);
    setSavedNotice(false);
    setIsSaving(true);
    try {
      workingHoursSchema.parse(values);
      const apiValues: UpdateWorkingHoursRequest = {
        enabled: values.enabled,
        startTime: values.startTime as UpdateWorkingHoursRequest["startTime"],
        endTime: values.endTime as UpdateWorkingHoursRequest["endTime"],
        daysOfWeek: values.daysOfWeek ?? undefined,
      };
      await update.mutateAsync(apiValues);
      setSavedNotice(true);
    } catch (error) {
      if (error instanceof z.ZodError) {
        setSubmitError(t("errors.validation"));
      } else {
        setSubmitError(t(`errors.${mapPermissionsError(error).key}`));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="min-w-0 rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold break-words">
            {t("workingHours.title")}
          </h2>
          <p className="mt-1 max-w-prose text-base text-muted-foreground">
            {t("workingHours.body")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("workingHours.timezoneLabel")}: {config.timezone}
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          disabled={readOnly || isSaving}
          onClick={onSave}
          className="min-h-12 w-full shrink-0 sm:w-auto"
        >
          {isSaving ? t("saving") : t("workingHours.saveAction")}
        </Button>
      </div>

      {submitError && (
        <Banner variant="error" title={submitError} className="mt-4" />
      )}
      {savedNotice && (
        <Banner variant="success" title={t("savedNotice")} className="mt-4" />
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label
          htmlFor="working-hours-enabled"
          className={cn(
            "col-span-full flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
            values.enabled ? "border-primary/40 bg-primary/8" : "bg-muted/30",
            readOnly && "cursor-not-allowed opacity-70",
          )}
        >
          <input
            id="working-hours-enabled"
            type="checkbox"
            checked={values.enabled}
            onChange={(e) => {
              setSavedNotice(false);
              setValues({ ...values, enabled: e.target.checked });
            }}
            disabled={readOnly}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
              values.enabled
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/40 bg-background",
            )}
          >
            {values.enabled && <Check className="size-3.5 stroke-[3]" />}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">
              {t("workingHours.enabledLabel")}
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {t("workingHours.enabledDescription")}
            </span>
          </span>
        </label>

        <div className="min-w-0">
          <label
            htmlFor="working-hours-start"
            className="mb-1.5 block text-sm font-medium"
          >
            {t("workingHours.startTimeLabel")}
          </label>
          <Input
            id="working-hours-start"
            type="time"
            className="min-h-12"
            value={values.startTime ?? ""}
            onChange={(e) => {
              setSavedNotice(false);
              setValues({ ...values, startTime: e.target.value || null });
            }}
            disabled={readOnly || !values.enabled}
          />
        </div>

        <div className="min-w-0">
          <label
            htmlFor="working-hours-end"
            className="mb-1.5 block text-sm font-medium"
          >
            {t("workingHours.endTimeLabel")}
          </label>
          <Input
            id="working-hours-end"
            type="time"
            className="min-h-12"
            value={values.endTime ?? ""}
            onChange={(e) => {
              setSavedNotice(false);
              setValues({ ...values, endTime: e.target.value || null });
            }}
            disabled={readOnly || !values.enabled}
          />
        </div>

        <div className="col-span-full min-w-0">
          <p className="mb-2 text-sm font-medium">
            {t("workingHours.daysLabel")}
          </p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS_ISO.map((iso) => {
              const selected = (values.daysOfWeek ?? []).includes(iso);
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={selected}
                  disabled={readOnly || !values.enabled}
                  onClick={() => {
                    setSavedNotice(false);
                    toggleDay(iso);
                  }}
                  className={cn(
                    "inline-flex min-h-11 min-w-14 items-center justify-center rounded-xl border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  {dayLabel(iso)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function WorkingHoursEditor({
  businessId,
  readOnly,
}: WorkingHoursEditorProps) {
  const t = useTranslations("Permissions");
  const { data: config, isLoading } = useGetWorkingHours({ businessId });

  if (isLoading) return <PosOsLoader label={t("loading")} inline />;
  if (!config) return null;

  // Key by config values so the content remounts when server data changes,
  // avoiding useEffect sync and the lint warning.
  // Cast through unknown because API types use Record<string, never> | null
  // for optional nullable strings.
  const configKey = `${config.enabled}|${(config.startTime as unknown as string) ?? ""}|${(config.endTime as unknown as string) ?? ""}|${config.daysOfWeek?.join(",") ?? ""}`;

  return (
    <WorkingHoursEditorContent
      key={configKey}
      businessId={businessId}
      readOnly={readOnly}
      config={config}
    />
  );
}
