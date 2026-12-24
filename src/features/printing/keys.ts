/*
 * Tenant-aware query keys for cloud printing and stations (Phase 20.1,
 * backend Phase 21). Every key starts with `["business", businessId, ...]`.
 */

export interface PrintJobHistoryParams {
  status?: string;
  stationId?: string;
  billId?: string;
  from?: string;
  limit?: number;
  cursor?: string;
}

export const printingKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "printing"] as const,
  status: (businessId: string | null) =>
    [...printingKeys.all(businessId), "status"] as const,
  stations: (businessId: string | null, includeArchived = false) =>
    [...printingKeys.all(businessId), "stations", includeArchived] as const,
  devices: (businessId: string | null) =>
    [...printingKeys.all(businessId), "devices"] as const,
  settings: (businessId: string | null) =>
    [...printingKeys.all(businessId), "settings"] as const,
  jobs: (businessId: string | null) =>
    [...printingKeys.all(businessId), "jobs"] as const,
  jobsList: (businessId: string | null, params: PrintJobHistoryParams = {}) =>
    [
      ...printingKeys.jobs(businessId),
      params.status ?? null,
      params.stationId ?? null,
      params.billId ?? null,
      params.from ?? null,
      params.limit ?? null,
      params.cursor ?? null,
    ] as const,
  jobsByBill: (businessId: string | null, billId: string) =>
    [...printingKeys.jobs(businessId), "bill", billId] as const,
};
