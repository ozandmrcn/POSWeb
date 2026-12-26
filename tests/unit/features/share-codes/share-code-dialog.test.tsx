// @vitest-environment jsdom
/*
 * Share code dialog (Web PLAN 27): the code holds the chosen rows, counts come from the previewed rows, a missing
 * parent blocks the import until it may be created, and errors are mapped. The
 * data hooks are mocked; share-code-hooks has the MSW tests.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import {
  previewTiles,
  ShareCodeDialog,
} from "@/features/share-codes/components/share-code-dialog";
import { ApiError } from "@/lib/api/client";

const importCode = vi.fn();
const previewState = vi.fn();
const exportCode = vi.fn();

vi.mock("@/features/share-codes/hooks/use-preview-share-code", () => ({
  usePreviewShareCode: () => previewState(),
}));
vi.mock("@/features/share-codes/hooks/use-export-share-code", () => ({
  useExportShareCode: () => ({ mutateAsync: exportCode, isPending: false }),
}));
vi.mock("@/features/share-codes/hooks/use-import-share-code", () => ({
  useImportShareCode: () => ({ mutateAsync: importCode, isPending: false }),
}));

function renderDialog({ paste = true, canExport = true } = {}) {
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <ShareCodeDialog
        title="Share tables"
        businessId="biz-1"
        canExport={canExport}
        canImport
        targets={[
          {
            kind: "tables",
            label: "Tables",
            ids: ["t1", "t2"],
            summary: "Hall tables",
            existing: ["Table 1"],
            invalidateKeys: [],
          },
        ]}
        onClose={vi.fn()}
      />
    </NextIntlClientProvider>,
  );
  if (paste && canExport)
    fireEvent.click(screen.getByRole("button", { name: "Paste a code" }));
}

describe("ShareCodeDialog", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("needs the missing area to be created before importing", async () => {
    previewState.mockReturnValue({
      data: {
        kind: "tables",
        items: [
          { name: "Table 1", action: "SKIP_EXISTING" },
          { name: "Table 9", action: "MISSING_PARENT" },
        ],
      },
      reset: vi.fn(),
    });
    importCode.mockResolvedValue({});
    renderDialog();

    expect(screen.getByText("1 to add, 1 to skip")).not.toBeNull();
    const button = screen.getByRole("button", { name: "Import" });
    expect(button.hasAttribute("disabled")).toBe(true);

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(button);

    await waitFor(() =>
      expect(importCode).toHaveBeenCalledWith(
        expect.objectContaining({
          input: expect.objectContaining({ createMissingParents: true }),
        }),
      ),
    );
  });

  it("says when the code belongs to another list", async () => {
    previewState.mockReturnValue({
      data: undefined,
      reset: vi.fn(),
      mutateAsync: vi.fn().mockRejectedValue(
        new ApiError({
          status: 400,
          code: "SHARE_CODE_KIND_MISMATCH",
          message: "x",
        }),
      ),
    });
    renderDialog();

    fireEvent.change(screen.getByLabelText("Share code"), {
      target: { value: "areas-v1-x" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    expect(
      await screen.findByText(enMessages.ShareCodes.errors.kind),
    ).not.toBeNull();
  });

  it("opens straight on pasting without the export permission", () => {
    previewState.mockReturnValue({ reset: vi.fn() });
    renderDialog({ canExport: false });
    expect(screen.queryByRole("button", { name: "Make the code" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Paste a code" })).toBeNull();
    expect(screen.getByRole("textbox")).not.toBeNull();
  });
  it("makes a code for the chosen tables only", async () => {
    previewState.mockReturnValue({ reset: vi.fn() });
    exportCode.mockResolvedValue({ code: "tables-v1-x" });
    renderDialog({ paste: false });

    fireEvent.click(screen.getByRole("button", { name: "Make the code" }));

    expect(await screen.findByDisplayValue("tables-v1-x")).not.toBeNull();
    expect(exportCode).toHaveBeenCalledWith({
      kind: "tables",
      ids: ["t1", "t2"],
    });
  });

  it("previews the floor as it would be, keeping today's tables", () => {
    expect(
      previewTiles(
        ["Table 1", "Table 2"],
        [
          { name: "Table 1", action: "SKIP_EXISTING" },
          { name: "Table 9", action: "CREATE" },
        ],
        "SKIP_EXISTING",
      ),
    ).toEqual([
      { name: "Table 1", state: "exists" },
      { name: "Table 2", state: "current" },
      { name: "Table 9", state: "create" },
    ]);
  });
});
