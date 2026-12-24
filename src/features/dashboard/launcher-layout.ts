/*
 * Decides how many launcher cards one page holds and how large they are. The
 * app area must never scroll vertically (owner decision). Cards keep one shape:
 * when they do not fit, the whole card (icon, title and description) is scaled
 * down so a page holds more of them. Only below the smallest readable size do
 * the remaining apps move to the next page.
 */
export interface LauncherArea {
  /** Window width in px, compared with the Tailwind breakpoints. */
  windowWidth: number;
  /** Space for the cards and the page buttons, in px. */
  width: number;
  height: number;
  /** Root font size in px, so enlarged browser text is counted too. */
  rem: number;
}

export interface LauncherLayout {
  pageSize: number;
  columns: number;
  /** Card size relative to CARD_WIDTH_REM x CARD_HEIGHT_REM. */
  scale: number;
}

/** Card size at scale 1; the ratio between the two never changes. */
export const CARD_WIDTH_REM = 11.5;
export const CARD_HEIGHT_REM = 10;

/** Matches `gap-4` between the cards. */
const GAP_REM = 1;
/** `mt-3` plus the 44 px page buttons. */
const PAGER_REM = 3.5;
const MAX_SCALE = 1.25;
/** Below this the description is too small to read. */
const MIN_SCALE = 0.75;

export function getLauncherLayout(
  { windowWidth, width, height, rem }: LauncherArea,
  appCount: number,
): LauncherLayout {
  // Below `md` the phone launcher is shown, which has its own fixed cards.
  if (windowWidth < 768) {
    return { pageSize: windowWidth < 640 ? 4 : 6, columns: 2, scale: 1 };
  }

  const areaWidth = width / rem;
  const areaHeight = height / rem;
  /** The largest scale at which this many columns and rows fit. */
  const scaleFor = (columns: number, rows: number, available: number) => {
    const scale = Math.min(
      (areaWidth - GAP_REM * (columns - 1)) / (columns * CARD_WIDTH_REM),
      (available - GAP_REM * (rows - 1)) / (rows * CARD_HEIGHT_REM),
      MAX_SCALE,
    );
    // Rounded down, so the cards can never add up to more than the area.
    return Math.floor(scale * 1000) / 1000;
  };

  // Everything on one page, with the largest cards that allow it.
  let best: LauncherLayout | null = null;
  for (let columns = 1; columns <= Math.max(appCount, 1); columns += 1) {
    const rows = Math.max(Math.ceil(appCount / columns), 1);
    const scale = scaleFor(columns, rows, areaHeight);
    if (scale >= MIN_SCALE && (!best || scale > best.scale)) {
      best = { pageSize: columns * rows, columns, scale };
    }
  }
  if (best) return best;

  // As many of the smallest cards as fit, then enlarged to use the space left.
  const pagedHeight = areaHeight - PAGER_REM;
  const fitting = (available: number, size: number) =>
    Math.max(
      Math.floor((available + GAP_REM) / (size * MIN_SCALE + GAP_REM)),
      1,
    );
  const columns = fitting(areaWidth, CARD_WIDTH_REM);
  const rows = fitting(pagedHeight, CARD_HEIGHT_REM);
  return {
    pageSize: columns * rows,
    columns,
    // A window too short for one card still gets a visible one.
    scale: Math.max(scaleFor(columns, rows, pagedHeight), 0.4),
  };
}
