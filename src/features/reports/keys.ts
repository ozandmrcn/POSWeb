/*
 * Query key factory for reports (Web PLAN 3.1g, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation
 * and cache resets can match by prefix. The daily report endpoint takes a
 * single required `date` parameter (YYYY-MM-DD) and is not paginated, so
 * its key carries the date instead of cursor/limit/filters. Detail-style
 * keys carry both the slot and the loaded date.
 */

export interface ReportListParams {
  date: string;
}

export const reportKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "reports"] as const,
  daily: (businessId: string | null, date: string) =>
    [...reportKeys.all(businessId), "daily", date] as const,
};
