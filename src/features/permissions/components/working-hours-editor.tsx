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

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { z } from "zod";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Input } from "@/components/ui/input";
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
    setIsSaving(true);
    try {
      workingHoursSchema.parse(values);
      // Cast form values to API request type (startTime/endTime are string | null in form,
      // but Record<string, never> | null in API due to schema quirk).
      const apiValues: UpdateWorkingHoursRequest = {
        enabled: values.enabled,
        startTime: values.startTime as UpdateWorkingHoursRequest["startTime"],
        endTime: values.endTime as UpdateWorkingHoursRequest["endTime"],
        daysOfWeek: values.daysOfWeek ?? undefined,
      };
      await update.mutateAsync(apiValues);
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
      <div className="flex min-w-0 items-start justify-between gap-4 sm:flex-col sm:items-start">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h2 className="mt-1 text-2xl font-semibold break-words">
            {t("workingHours.title")}
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("workingHours.body")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("workingHours.timezoneLabel")}: {config.timezone}
          </p>
        </div>
        <button
          type="button"
          disabled={readOnly || isSaving}
          onClick={onSave}
          className="touch-target-primary inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60"
        >
          {isSaving ? t("saving") : t("workingHours.saveAction")}
        </button>
      </div>

      {submitError && (
        <Banner variant="error" title={submitError} className="mt-4" />
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="min-w-0 rounded-xl border bg-muted/50 p-3 sm:col-span-2">
          <label className="flex min-h-11 items-center gap-2 cursor-pointer">
            <input
              id="working-hours-enabled"
              type="checkbox"
              checked={values.enabled}
              onChange={(e) =>
                setValues({ ...values, enabled: e.target.checked })
              }
              disabled={readOnly}
              className="shrink-0"
            />
            <span className="text-sm font-medium">
              {t("workingHours.enabledLabel")}
            </span>
          </label>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("workingHours.enabledDescription")}
          </p>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="working-hours-start"
            className="text-sm font-medium block mb-1.5"
          >
            {t("workingHours.startTimeLabel")}
          </label>
          <Input
            id="working-hours-start"
            type="time"
            value={values.startTime ?? ""}
            onChange={(e) =>
              setValues({ ...values, startTime: e.target.value || null })
            }
            disabled={readOnly || !values.enabled}
          />
        </div>

        <div className="min-w-0">
          <label
            htmlFor="working-hours-end"
            className="text-sm font-medium block mb-1.5"
          >
            {t("workingHours.endTimeLabel")}
          </label>
          <Input
            id="working-hours-end"
            type="time"
            value={values.endTime ?? ""}
            onChange={(e) =>
              setValues({ ...values, endTime: e.target.value || null })
            }
            disabled={readOnly || !values.enabled}
          />
        </div>

        <div className="min-w-0 sm:col-span-2 lg:col-span-3">
          <label className="text-sm font-medium block mb-2">
            {t("workingHours.daysLabel")}
          </label>
          <div className="grid gap-2 sm:grid-cols-4">
            {WEEKDAYS_ISO.map((iso) => {
              const selected = (values.daysOfWeek ?? []).includes(iso);
              return (
                <label
                  key={iso}
                  className="touch-target flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleDay(iso)}
                    disabled={readOnly || !values.enabled}
                    className="shrink-0"
                  />
                  <span className="min-w-0 truncate">{dayLabel(iso)}</span>
                </label>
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

  if (isLoading) return <PosOsLoader label={t("loading")} fullScreen={false} />;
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
