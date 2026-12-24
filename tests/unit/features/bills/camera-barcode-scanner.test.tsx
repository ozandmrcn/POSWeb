// @vitest-environment jsdom
/* Camera scanner tests cover the explicit start path and deterministic cleanup. */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { CameraBarcodeScanner } from "@/features/bills/components/camera-barcode-scanner";

const scannerMock = vi.hoisted(() => ({
  controls: { stop: vi.fn() },
  decode: vi.fn(),
}));

vi.mock("@zxing/browser", () => ({
  BrowserMultiFormatReader: class {
    decodeFromVideoDevice(...args: unknown[]) {
      return scannerMock.decode(...args);
    }
  },
}));

function renderScanner(open = true) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <CameraBarcodeScanner
        open={open}
        onClose={vi.fn()}
        onDetected={vi.fn()}
      />
    </NextIntlClientProvider>,
  );
}

describe("CameraBarcodeScanner", () => {
  beforeEach(() => {
    // jsdom has no MediaStream; the scanner checks for it when it stops.
    vi.stubGlobal(
      "MediaStream",
      class {
        getTracks() {
          return [];
        }
      },
    );
    scannerMock.controls.stop.mockClear();
    scannerMock.decode.mockImplementation(
      async (
        _deviceId: string | undefined,
        video: HTMLVideoElement,
      ): Promise<typeof scannerMock.controls> => {
        video.srcObject = new MediaStream();
        return scannerMock.controls;
      },
    );
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("reports a missing camera without breaking the dialog", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: undefined,
    });
    renderScanner();

    expect(
      await screen.findByText(enMessages.BillsPage.cameraNoCamera),
    ).toBeTruthy();
  });

  it("explains that the camera needs a secure address", async () => {
    vi.stubGlobal("isSecureContext", false);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: undefined,
    });
    renderScanner();

    expect(
      await screen.findByText(enMessages.BillsPage.cameraInsecure),
    ).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("keeps scanning when a frame has no readable barcode", async () => {
    let onFrame: (result: undefined, error: unknown) => void = () => {};
    scannerMock.decode.mockImplementation(
      async (_deviceId, _video, callback) => {
        onFrame = callback;
        return scannerMock.controls;
      },
    );
    renderScanner();
    await screen.findByText(enMessages.BillsPage.cameraReady);

    // Production builds minify the class name, so only getKind() is stable.
    act(() =>
      onFrame(undefined, { name: "a", getKind: () => "NotFoundException" }),
    );
    expect(screen.getByText(enMessages.BillsPage.cameraReady)).toBeTruthy();
  });

  it("releases a camera that starts after the dialog was closed", async () => {
    let finishStart: (controls: typeof scannerMock.controls) => void = () => {};
    scannerMock.decode.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishStart = resolve;
        }),
    );
    const view = renderScanner();
    await waitFor(() => expect(scannerMock.decode).toHaveBeenCalled());
    view.unmount();
    expect(scannerMock.controls.stop).not.toHaveBeenCalled();

    finishStart(scannerMock.controls);
    await waitFor(() =>
      expect(scannerMock.controls.stop).toHaveBeenCalledTimes(1),
    );
  });

  it("stops decoder controls and camera tracks when closed", async () => {
    const track = { stop: vi.fn() };
    class TestMediaStream {
      getTracks() {
        return [track];
      }
    }
    vi.stubGlobal("MediaStream", TestMediaStream);
    const view = renderScanner();

    await waitFor(() => {
      expect(screen.getByText(enMessages.BillsPage.cameraReady)).toBeTruthy();
    });
    view.rerender(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <CameraBarcodeScanner
          open={false}
          onClose={vi.fn()}
          onDetected={vi.fn()}
        />
      </NextIntlClientProvider>,
    );

    expect(scannerMock.controls.stop).toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalled();
  });
});
