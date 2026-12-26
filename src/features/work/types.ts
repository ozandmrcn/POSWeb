/*
 * Work-time contracts of backend Phases 36 and 37, declared here because the
 * committed OpenAPI snapshot is older than these endpoints.
 */
export type WorkSessionEndReason =
  "SELF" | "AUTO" | "MEMBER_DEACTIVATED" | "TRACKING_DISABLED";

export interface WorkSession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  endReason: WorkSessionEndReason | null;
}

/** `GET /v1/work-sessions/me`: one answer that decides which screen to show. */
export interface WorkStatus {
  timeTrackingEnabled: boolean;
  outsideWorkingHours: boolean;
  shiftNotStarted: boolean;
  current: WorkSession | null;
  totals: { todaySeconds: number; weekSeconds: number; monthSeconds: number };
}

export interface WorkLogEntry extends WorkSession {
  staffMemberId: string;
  staffMemberName: string;
}

export interface WorkPage<Entry> {
  data: Entry[];
  meta: { nextCursor: string | null; hasMore: boolean };
}

export interface MemberWorkTotal {
  staffMemberId: string;
  staffMemberName: string;
  isActive: boolean;
  totalSeconds: number;
  sessionCount: number;
}

export interface WorkTotals {
  from: string;
  to: string;
  timezone: string;
  data: MemberWorkTotal[];
}

export interface WorkSettings {
  timeTrackingEnabled: boolean;
}

export interface WorkingHoursSchedule {
  startTime?: string | null;
  endTime?: string | null;
}
