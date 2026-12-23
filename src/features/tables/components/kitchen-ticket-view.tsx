/*
 * Result of sending a bill to the kitchen or bar. The backend marks the lines
 * as sent and never returns them again, so the ticket can be printed here.
 */
"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { TextPrintSheet } from "@/components/text-print-sheet";
import { Button } from "@/components/ui/button";
import type { SendBillResponse } from "@/lib/api/types";

export function KitchenTicketView({
  stations,
  tableName,
}: {
  stations: SendBillResponse["stations"];
  tableName: string;
}) {
  const t = useTranslations("TablesPage");
  const [job, setJob] = useState<object | null>(null);

  if (stations.length === 0)
    return (
      <p role="status" className="text-base text-muted-foreground">
        {t("nothingToSend")}
      </p>
    );

  const stationName = (station: string) =>
    station === "KITCHEN"
      ? t("stationKitchen")
      : station === "BAR"
        ? t("stationBar")
        : t("stationOther");
  const itemText = (item: (typeof stations)[number]["items"][number]) =>
    `${item.quantity} x ${item.productName}${typeof item.note === "string" && item.note ? ` (${item.note})` : ""}`;
  const text = stations
    .map((station) =>
      [
        tableName,
        stationName(station.station),
        ...station.items.map(itemText),
      ].join("\n"),
    )
    .join("\n\n");

  return (
    <div className="grid gap-3">
      <p role="status" className="text-base font-semibold">
        {t("sentToKitchen")}
      </p>
      {stations.map((station) => (
        <section
          key={station.station}
          className="rounded-2xl border bg-background p-3"
        >
          <h3 className="font-semibold">{stationName(station.station)}</h3>
          <ul className="mt-1 text-base">
            {station.items.map((item) => (
              <li key={item.id} className="break-words">
                {itemText(item)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Button
        type="button"
        size="lg"
        variant="outline"
        onClick={() => setJob({})}
      >
        <Printer aria-hidden="true" />
        {t("printTicket")}
      </Button>
      <TextPrintSheet job={job} text={text} />
    </div>
  );
}
