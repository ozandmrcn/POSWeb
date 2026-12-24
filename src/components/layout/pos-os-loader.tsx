/*
 * Shared POS operating-system loader (design direction, item 1.8).
 *
 * A system tile and orbiting status dots make restoration feel like the POS
 * workspace is booting. The animation is CSS-only and reduced motion keeps
 * the same status information without movement.
 *
 * By default it is fixed to the centre of the screen. Opening a page shows
 * several loaders in a row (route guard, route streaming, page data) at
 * different depths of the layout; pinning them all to the viewport keeps the
 * tile in one place instead of jumping to the top of the scroll area. It takes
 * no pointer events, so the dock and a dialog's close button stay usable.
 *
 * `inline` is for a loader inside a card or panel that is already on screen:
 * it is centred in that area and never covers the content around it.
 */
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function PosOsLoader({
  label,
  inline = false,
  className,
}: {
  label?: string;
  inline?: boolean;
  className?: string;
} = {}) {
  const t = useTranslations("POSOS");
  const text = label ?? t("loading");

  // An inline loader sits inside a page that has its own main landmark.
  const Root = inline ? "div" : "main";

  return (
    <Root
      data-pos-os-loader={inline ? "inline" : "screen"}
      className={cn(
        "grid place-items-center px-6 text-foreground",
        inline
          ? "min-h-56 overflow-hidden rounded-2xl"
          : "pointer-events-none fixed inset-0",
        className,
      )}
    >
      <div className="flex w-full max-w-xs flex-col items-center gap-6 text-center">
        <div className="pos-os-loader-orbit" aria-hidden="true">
          <div className="pos-os-loader-core">POS</div>
          <span className="pos-os-loader-dot pos-os-loader-dot-a" />
          <span className="pos-os-loader-dot pos-os-loader-dot-b" />
          <span className="pos-os-loader-dot pos-os-loader-dot-c" />
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-primary">
            {t("system")}
          </p>
          <p role="status" className="mt-2 text-base text-muted-foreground">
            {text}
          </p>
        </div>
      </div>
    </Root>
  );
}
