/*
 * Shared POS operating-system loader (design direction, item 1.8).
 *
 * A system tile and orbiting status dots make restoration feel like the POS
 * workspace is booting. The animation is CSS-only and reduced motion keeps
 * the same status information without movement.
 */
import { useTranslations } from "next-intl";

export function PosOsLoader({
  label,
  fullScreen = true,
}: {
  label?: string;
  fullScreen?: boolean;
} = {}) {
  const t = useTranslations("POSOS");
  const text = label ?? t("loading");

  return (
    <main
      data-pos-os-loader="true"
      className={`grid place-items-center overflow-hidden bg-background px-6 text-foreground ${fullScreen ? "min-h-dvh" : "min-h-56 rounded-2xl"}`}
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
    </main>
  );
}
