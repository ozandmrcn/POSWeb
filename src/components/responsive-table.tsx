/*
 * Responsive table (item 1.3): one dataset, two presentations locked by
 * the breakpoint tokens. Below md each row renders as a labelled card so
 * phones never scroll sideways; from md the same rows render as a real
 * table inside a deliberate, captioned scroll container. Both
 * presentations always exist in the DOM and CSS shows exactly one, so
 * assistive tech and layout agree at every viewport.
 */
import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type ResponsiveColumn<Row> = {
  id: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  numeric?: boolean;
};

export function ResponsiveTable<Row>({
  rows,
  columns,
  rowKey,
  caption,
  emptyState,
}: {
  rows: readonly Row[];
  columns: readonly ResponsiveColumn<Row>[];
  rowKey: (row: Row) => string;
  caption?: ReactNode;
  emptyState?: ReactNode;
}) {
  if (rows.length === 0) {
    return <>{emptyState ?? null}</>;
  }

  return (
    <div data-responsive-table="true" className="min-w-0">
      <div
        data-responsive-cards="true"
        className="flex flex-col gap-3 md:hidden"
      >
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            className="min-w-0 rounded-xl border bg-card p-4 text-card-foreground"
          >
            <dl className="flex flex-col gap-2">
              {columns.map((column) => (
                <div
                  key={column.id}
                  className="flex min-w-0 items-baseline justify-between gap-3"
                >
                  <dt className="shrink-0 text-sm text-muted-foreground">
                    {column.header}
                  </dt>
                  <dd className="min-w-0 text-right text-base break-words">
                    {column.cell(row)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      <div
        data-responsive-table-element="true"
        className="hidden overflow-x-auto md:block"
      >
        <Table>
          {caption && <TableCaption>{caption}</TableCaption>}
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead
                  key={column.id}
                  className={cn("text-sm", column.numeric && "text-right")}
                >
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map((column) => (
                  <TableCell
                    key={column.id}
                    className={cn("text-base", column.numeric && "text-right")}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
