/*
 * "…" menu of a table without a bill: edit or remove it, merge it with other
 * tables or separate it again before the first order is taken. Each action
 * needs its own permission.
 */
"use client";

import { useState } from "react";
import { ArrowLeft, Merge, Pencil, Split, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PermissionHolder } from "@/features/permissions/may-user";
import type { Bill, Table } from "@/lib/api/types";
import { useTableLabels } from "../hooks/use-table-labels";
import { mayUseTableAction } from "../table-actions";
import { LinkTablesForm } from "./link-tables-form";
import { UnlinkTablesForm } from "./unlink-tables-form";

export function FreeTableMenu({
  table,
  tables,
  openBills,
  me,
  businessId,
  onClose,
  onEdit,
  onDelete,
}: {
  table: Table;
  tables: readonly Table[];
  openBills: readonly Bill[];
  me: PermissionHolder;
  businessId: string | null;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("TablesPage");
  const [linking, setLinking] = useState(false);
  const group = table.group ?? null;
  const { labels } = useTableLabels(tables, businessId);
  const actions = [
    group
      ? {
          key: "separateTables" as const,
          icon: Split,
          onClick: () => setLinking(true),
        }
      : {
          key: "mergeTables" as const,
          icon: Merge,
          onClick: () => setLinking(true),
        },
    { key: "editAction" as const, icon: Pencil, onClick: onEdit },
    { key: "deleteConfirmAction" as const, icon: Trash2, onClick: onDelete },
  ].filter((action) => mayUseTableAction(me, action.key));

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent closeLabel={t("close")}>
        <DialogHeader className="pr-10">
          <DialogTitle className="text-xl leading-tight font-semibold break-words">
            {labels.get(table.id) ?? table.name}
          </DialogTitle>
        </DialogHeader>
        {linking ? (
          <>
            {group ? (
              <UnlinkTablesForm
                tableId={table.id}
                group={group}
                bill={null}
                tableNames={labels}
                businessId={businessId}
                onDone={onClose}
              />
            ) : (
              <LinkTablesForm
                table={table}
                tables={tables}
                openBills={openBills}
                businessId={businessId}
                onDone={onClose}
              />
            )}
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              onClick={() => setLinking(false)}
            >
              <ArrowLeft aria-hidden="true" />
              {t("back")}
            </Button>
          </>
        ) : (
          <div className="grid gap-2">
            {actions.map(({ key, icon: Icon, onClick }) => (
              <Button
                key={key}
                type="button"
                size="lg"
                variant={
                  key === "deleteConfirmAction" ? "destructive" : "outline"
                }
                className="w-full justify-between"
                onClick={onClick}
              >
                {t(key)}
                <Icon aria-hidden="true" />
              </Button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
