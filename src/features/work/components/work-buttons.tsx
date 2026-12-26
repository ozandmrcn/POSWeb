/*
 * "Start work" and "End work". One press is one intent: a lost answer is
 * retried with the same key, so a shift is never started or ended twice.
 * Ending asks first, because a second shift cannot be merged with the first.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createReplayGuard } from "@/lib/api/replay-guard";
import { cn } from "@/lib/utils";
import { useEndWork } from "../hooks/use-end-work";
import { useStartWork } from "../hooks/use-start-work";

export function StartWorkButton({
  businessId,
  className,
}: {
  businessId: string;
  className?: string;
}) {
  const t = useTranslations("Work");
  const start = useStartWork({ businessId });
  const [attempt] = useState(createReplayGuard);

  return (
    <>
      <Button
        type="button"
        size="lg"
        className={cn("min-h-12", className)}
        disabled={start.isPending}
        onClick={() =>
          void attempt("start", undefined, (key) =>
            start.mutateAsync(key),
          ).catch(() => undefined)
        }
      >
        <Play aria-hidden="true" />
        {start.isPending ? t("starting") : t("start")}
      </Button>
      {start.isError && (
        <p role="alert" className="text-base text-destructive">
          {t("startError")}
        </p>
      )}
    </>
  );
}

export function EndWorkButton({
  businessId,
  className,
}: {
  businessId: string;
  className?: string;
}) {
  const t = useTranslations("Work");
  const end = useEndWork({ businessId });
  const [attempt] = useState(createReplayGuard);
  const [asking, setAsking] = useState(false);

  const confirm = async () => {
    try {
      await attempt("end", undefined, (key) => end.mutateAsync(key));
      setAsking(false);
    } catch {
      // The dialog stays open and shows the error.
    }
  };

  return (
    <>
      <Button
        type="button"
        size="lg"
        variant="outline"
        className={cn("min-h-12", className)}
        onClick={() => setAsking(true)}
      >
        <Square aria-hidden="true" />
        {t("end")}
      </Button>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent closeLabel={t("cancel")}>
          <DialogHeader>
            <DialogTitle className="pr-10">{t("endTitle")}</DialogTitle>
            <DialogDescription>{t("endBody")}</DialogDescription>
          </DialogHeader>
          {end.isError && (
            <p role="alert" className="text-base text-destructive">
              {t("endError")}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setAsking(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={end.isPending}
              onClick={() => void confirm()}
            >
              {end.isPending ? t("ending") : t("end")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
