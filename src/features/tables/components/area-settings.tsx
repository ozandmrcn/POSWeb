/*
 * "Areas" section of the settings: add, rename, delete and order the areas of
 * the floor, and choose their tables. The rest of that screen is saved on this
 * device only, so this section says that it changes the whole cafe.
 *
 * Every action has its own permission and is hidden without it; the section
 * disappears when none is left. Areas are kept apart by id, because two may
 * have the same name.
 */
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Armchair,
  Pencil,
  GripVertical,
  Plus,
  Share2,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMe } from "@/features/auth/hooks/use-me";
import type { TableArea } from "@/lib/api/types";
import { useSessionState } from "@/lib/session/use-session-state";
import { areaErrorKey } from "../area-errors";
import {
  draggedItemClassName,
  reorderItemClassName,
  useSortableIds,
} from "@/components/use-drag-reorder";
import { cn } from "@/lib/utils";
import { areaPermissions } from "../area-permissions";
import { areaOf, areasById } from "../floor-areas";
import { useCreateTableArea } from "../hooks/use-create-table-area";
import { useDeleteTableArea } from "../hooks/use-delete-table-area";
import { useListTableAreas } from "../hooks/use-list-table-areas";
import { tableAreaKeys } from "../keys";
import { useListTables } from "../hooks/use-list-tables";
import { useReorderTableAreas } from "../hooks/use-reorder-table-areas";
import { useUpdateTableArea } from "../hooks/use-update-table-area";
import { AreaTablesDialog } from "./area-tables-dialog";
import { mayUser } from "@/features/permissions/may-user";
import { ShareCodeDialog } from "@/features/share-codes/components/share-code-dialog";

/** Address of this section, used by the shortcut on the floor. */
export const AREA_SETTINGS_ID = "areas";
export const AREA_SETTINGS_PATH = `/settings#${AREA_SETTINGS_ID}`;

/** Backend limit of an area name. */
const NAME_LIMIT = 80;

const inputClassName =
  "min-h-12 w-full min-w-0 rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";

type OpenDialog = { kind: "rename" | "remove" | "tables"; area: TableArea };

export function AreaSettings() {
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const can = areaPermissions(me.data);
  const share = {
    out: mayUser(me.data, "SHARE_CODES_CREATE"),
    in: can.create && mayUser(me.data, "SHARE_CODES_IMPORT"),
  };
  return businessId && can.any ? (
    <AreaManager businessId={businessId} can={can} share={share} />
  ) : null;
}

function AreaManager({
  businessId,
  can,
  share,
}: {
  businessId: string;
  can: ReturnType<typeof areaPermissions>;
  share: { out: boolean; in: boolean };
}) {
  const t = useTranslations("TableAreas");
  const shareT = useTranslations("ShareCodes");
  const areas = useListTableAreas({ businessId });
  const tables = useListTables({ businessId, limit: "all" });
  const create = useCreateTableArea({ businessId });
  const reorder = useReorderTableAreas({ businessId });
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const section = useRef<HTMLElement>(null);

  // The section appears after the browser looked for `#areas`.
  useEffect(() => {
    if (window.location.hash === `#${AREA_SETTINGS_ID}`)
      section.current?.scrollIntoView?.({ block: "start" });
  }, []);

  const rows = areas.data?.data ?? [];
  const tableRows = tables.data?.data ?? [];
  const byId = areasById(rows);
  const countOf = (areaId: string | null) =>
    tableRows.filter((table) => (areaOf(table, byId)?.id ?? null) === areaId)
      .length;
  const withoutArea = countOf(null);

  const addArea = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || create.isPending) return;
    setError(null);
    try {
      await create.mutateAsync({ name: trimmed });
      setName("");
    } catch (failure) {
      setError(t(areaErrorKey(failure, "createError")));
    }
  };

  const sortable = useSortableIds(
    rows.map((area) => area.id),
    async (areaIds) => {
      setError(null);
      try {
        await reorder.mutateAsync({ areaIds });
      } catch (failure) {
        setError(t(areaErrorKey(failure, "orderError")));
      }
    },
  );

  let content;
  if (areas.isLoading || tables.isLoading)
    content = <PosOsLoader label={t("loading")} inline />;
  else if (!areas.data || !tables.data)
    content = (
      <Banner variant="error" title={t("loadError")}>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => {
            void areas.refetch();
            void tables.refetch();
          }}
        >
          {t("retry")}
        </Button>
      </Banner>
    );
  else
    content = (
      <>
        {can.create && (
          <form
            onSubmit={(event) => void addArea(event)}
            className="flex min-w-0 flex-col gap-2 rounded-3xl border bg-card p-4 shadow-sm sm:flex-row sm:items-end"
          >
            <label className="block min-w-0 flex-1 text-base font-medium">
              {t("nameLabel")}
              <input
                value={name}
                maxLength={NAME_LIMIT}
                autoComplete="off"
                placeholder={t("namePlaceholder")}
                onChange={(event) => setName(event.target.value)}
                className={`mt-1 ${inputClassName}`}
              />
            </label>
            <Button
              type="submit"
              size="lg"
              className="min-h-12"
              disabled={!name.trim() || create.isPending}
            >
              <Plus aria-hidden="true" />
              {create.isPending ? t("saving") : t("add")}
            </Button>
          </form>
        )}
        {rows.length === 0 ? (
          <p className="rounded-3xl border border-dashed p-6 text-center text-base text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <ul className="grid gap-3">
            {sortable.order.map((id) => {
              const area = rows.find((row) => row.id === id);
              if (!area) return null;
              const label = (
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold break-words">
                    {area.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {t("tableCount", { count: countOf(area.id) })}
                  </span>
                </span>
              );
              return (
                <li
                  key={area.id}
                  data-area-row
                  data-order-unit={area.id}
                  className={cn(
                    "flex min-w-0 flex-wrap items-center gap-3 bg-card p-3 shadow-sm",
                    can.reorder
                      ? cn(reorderItemClassName, "border-primary/40")
                      : "rounded-2xl border",
                    sortable.draggedKey === area.id && draggedItemClassName,
                  )}
                >
                  {can.reorder ? (
                    <button
                      type="button"
                      aria-label={t("drag", { name: area.name })}
                      aria-keyshortcuts="ArrowUp ArrowDown"
                      {...sortable.handleProps(area.id)}
                      className="flex min-h-12 min-w-0 flex-[1_1_10rem] cursor-grab touch-none items-center gap-3 rounded-xl px-1 text-left focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
                    >
                      <GripVertical
                        aria-hidden="true"
                        className="size-5 shrink-0 text-muted-foreground"
                      />
                      {label}
                    </button>
                  ) : (
                    <div className="flex min-w-0 flex-[1_1_10rem] px-1">
                      {label}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {can.assign && (
                      <Button
                        type="button"
                        size="lg"
                        variant="outline"
                        aria-label={t("tablesOf", { name: area.name })}
                        onClick={() => setDialog({ kind: "tables", area })}
                      >
                        <Armchair aria-hidden="true" />
                        {t("tables")}
                      </Button>
                    )}
                    {can.rename && (
                      <Button
                        type="button"
                        size="icon-lg"
                        variant="outline"
                        aria-label={t("renameOf", { name: area.name })}
                        onClick={() => setDialog({ kind: "rename", area })}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                    )}
                    {can.remove && (
                      <Button
                        type="button"
                        size="icon-lg"
                        variant="outline"
                        aria-label={t("deleteOf", { name: area.name })}
                        onClick={() => setDialog({ kind: "remove", area })}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {rows.length > 0 && withoutArea > 0 && (
          <p className="text-base text-muted-foreground">
            {t("withoutArea", { count: withoutArea })}
          </p>
        )}
      </>
    );

  return (
    <section
      ref={section}
      id={AREA_SETTINGS_ID}
      aria-labelledby="area-settings-title"
      className="scroll-mt-4 space-y-4"
    >
      <div>
        <h2 id="area-settings-title" className="text-2xl font-semibold">
          {t("title")}
        </h2>
        <p className="mt-1 text-base text-muted-foreground">{t("body")}</p>
      </div>
      <Banner
        variant="info"
        title={t("sharedTitle")}
        description={t("sharedBody")}
      />
      {error && <Banner variant="error" title={error} />}
      {(share.out || share.in) && (
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="self-start"
          onClick={() => setShareOpen(true)}
        >
          <Share2 aria-hidden="true" />
          {shareT("openAction")}
        </Button>
      )}
      {content}

      {shareOpen && (
        <ShareCodeDialog
          title={shareT("areasTitle")}
          businessId={businessId}
          canExport={share.out}
          canImport={share.in}
          targets={[
            {
              kind: "areas",
              label: shareT("areasTitle"),
              summary: shareT("scopeAreas", { count: rows.length }),
              existing: rows.map((area) => area.name),
              invalidateKeys: [...tableAreaKeys.all(businessId)],
            },
          ]}
          onClose={() => setShareOpen(false)}
        />
      )}

      {dialog?.kind === "tables" && (
        <AreaTablesDialog
          area={dialog.area}
          areas={byId}
          tables={tableRows}
          businessId={businessId}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "rename" && (
        <RenameAreaDialog
          area={dialog.area}
          businessId={businessId}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "remove" && (
        <DeleteAreaDialog
          area={dialog.area}
          tableCount={countOf(dialog.area.id)}
          businessId={businessId}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  );
}

interface AreaDialogProps {
  area: TableArea;
  businessId: string;
  onClose: () => void;
}

function RenameAreaDialog({ area, businessId, onClose }: AreaDialogProps) {
  const t = useTranslations("TableAreas");
  const update = useUpdateTableArea({ businessId });
  const [name, setName] = useState(area.name);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || update.isPending) return;
    setError(null);
    try {
      await update.mutateAsync({
        areaId: area.id,
        input: { name: name.trim() },
      });
      onClose();
    } catch (failure) {
      setError(t(areaErrorKey(failure, "renameError")));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t("close")}>
        <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl font-semibold">
              {t("renameTitle")}
            </DialogTitle>
            <DialogDescription>{t("renameBody")}</DialogDescription>
          </DialogHeader>
          {error && <Banner variant="error" title={error} />}
          <label className="block min-w-0 text-base font-medium">
            {t("nameLabel")}
            <input
              value={name}
              maxLength={NAME_LIMIT}
              autoComplete="off"
              autoFocus
              onChange={(event) => setName(event.target.value)}
              className={`mt-1 ${inputClassName}`}
            />
          </label>
          <Button
            type="submit"
            size="lg"
            className="min-h-12 w-full"
            disabled={!name.trim() || update.isPending}
          >
            {update.isPending ? t("saving") : t("save")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteAreaDialog({
  area,
  tableCount,
  businessId,
  onClose,
}: AreaDialogProps & { tableCount: number }) {
  const t = useTranslations("TableAreas");
  const remove = useDeleteTableArea({ businessId });
  const [error, setError] = useState<string | null>(null);
  // Deleting refetches the tables; the question must keep its number.
  const [count] = useState(tableCount);

  const submit = async () => {
    setError(null);
    try {
      await remove.mutateAsync({ areaId: area.id });
      onClose();
    } catch (failure) {
      setError(t(areaErrorKey(failure, "deleteError")));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t("close")}>
        <DialogHeader className="pr-10">
          <DialogTitle className="text-xl leading-tight font-semibold break-words">
            {t("deleteTitle", { name: area.name })}
          </DialogTitle>
          <DialogDescription className="text-base">
            {t("deleteBody", { count })}
          </DialogDescription>
        </DialogHeader>
        {error && <Banner variant="error" title={error} />}
        <DialogFooter>
          <Button type="button" size="lg" variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => void submit()}
          >
            {remove.isPending ? t("deleting") : t("delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
