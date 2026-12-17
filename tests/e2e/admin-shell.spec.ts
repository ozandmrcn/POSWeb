/*
 * Responsive admin shell coverage. The header is shared by every admin route,
 * so this keeps the dashboard-style hierarchy and phone wrapping behavior
 * protected across the configured phone, tablet, and desktop projects.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    overview: "Overview",
    workspace: "Control center",
  },
  tr: {
    overview: "Genel bakış",
    workspace: "Kontrol merkezi",
  },
} as const;

for (const locale of ["en", "tr"] as const) {
  test(`renders the dashboard-style admin header (${locale})`, async ({
    page,
  }) => {
    const copy = COPY[locale];

    await page.goto(`/${locale}/admin`);

    const header = page.getByRole("banner");
    await expect(header).toBeVisible();
    await expect(header).toContainText(copy.workspace);
    await expect(header).toContainText(copy.overview);
    await expectNoHorizontalOverflow(page);
  });
}
