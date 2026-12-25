// @vitest-environment jsdom
/*
 * Import dialog (Web PLAN 27.2): counts come from the previewed rows, a missing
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
import { ShareCodeImportDialog } from "@/features/share-codes/components/share-code-import-dialog";
import { ApiError } from "@/lib/api/client";

const importCode = vi.fn();
const previewState = vi.fn();

vi.mock("@/features/share-codes/hooks/use-preview-share-code", () => ({
  usePreviewShareCode: () => previewState(),
}));
vi.mock("@/features/share-codes/hooks/use-import-share-code", () => ({
  useImportShareCode: () => ({ mutateAsync: importCode, isPending: false }),
}));

function renderDialog() {
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <ShareCodeImportDialog
        expectedKind="tables"
        businessId="biz-1"
        onClose={vi.fn()}
      />
    </NextIntlClientProvider>,
  );
}

describe("ShareCodeImportDialog", () => {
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
});
