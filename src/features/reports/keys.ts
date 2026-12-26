/*
 * Query key factory for reports (Web PLAN 3.1g, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation
 * and cache resets can match by prefix. The daily report endpoint takes a
 * single required `date` parameter (YYYY-MM-DD) and is not paginated, so
 * its key carries the date instead of cursor/limit/filters. The range
 * report takes `from` and `to` dates and is likewise not paginated.
 * Detail-style keys carry both the slot and the loaded date(s).
 */

export interface ReportListParams {
  date: string;
}

export interface ReportRangeParams {
  from: string;
  to: string;
}

export interface ReportHourlyParams {
  date: string;
  includeMinutes?: boolean;
}

export const reportKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "reports"] as const,
  daily: (businessId: string | null, date: string) =>
    [...reportKeys.all(businessId), "daily", date] as const,
  range: (businessId: string | null, params: ReportRangeParams) =>
    [...reportKeys.all(businessId), "range", params.from, params.to] as const,
  hourly: (businessId: string | null, params: ReportHourlyParams) =>
    [
      ...reportKeys.all(businessId),
      "hourly",
      params.date,
      params.includeMinutes ?? null,
    ] as const,
};
