/* The waiter button of a printed menu, shown only when the server allows. */
"use client";

import { useCallTables, useCallWaiter } from "../api";
import { WaiterCallPanel } from "./waiter-call";

export function MenuWaiterCall({ qrMenuId }: { qrMenuId: string }) {
  const tables = useCallTables(qrMenuId);
  const call = useCallWaiter({ qrMenuId });
  if (!tables.data?.canCallWaiter) return null;
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-3">
      <WaiterCallPanel
        tables={tables.data.tables}
        send={(input, tableCode, idempotencyKey) =>
          call.mutateAsync({ input, tableCode, idempotencyKey })
        }
      />
    </div>
  );
}
