import env from "@env";

type CursorPlatform = "windows" | "mac" | "ubuntu";

// ? `env.BASE_URL` (Vite's resolved base, e.g. "/ThreeJS_test/") already ends in a slash — a
// ? hardcoded absolute path like "/img/..." would skip it and 404 whenever base isn't "/".
const CURSOR_SRC_BY_PLATFORM: Record<CursorPlatform, string> = {
  // ? The real cursor bitmap extracted from this machine's own Windows install
  // ? (C:\Windows\Cursors\aero_arrow.cur) — not a recreation. Mac/Ubuntu stay as open-source
  // ? SVGs since there's no equivalent local asset to pull from on this OS.
  windows: `${env.BASE_URL}img/cursors/cursor-windows.png`,
  mac: `${env.BASE_URL}img/cursors/cursor-mac.svg`,
  ubuntu: `${env.BASE_URL}img/cursors/cursor-ubuntu.svg`,
};

/**
 * Draws a fake cursor over the page while Pointer Lock hides the real OS one, so Blender-style
 * wrap-around drag (the cursor teleports to the opposite screen edge instead of clamping at it)
 * has something visible to do the wrapping. Picks the SVG matching the user's OS so it still
 * reads as a native cursor instead of a demo artifact.
 */
class VirtualCursor {
  private readonly element: HTMLImageElement;

  constructor() {
    const platform: CursorPlatform = VirtualCursor.detectPlatform();

    const element = document.createElement("img");
    element.src = CURSOR_SRC_BY_PLATFORM[platform];
    element.alt = "";
    element.style.position = "fixed";
    element.style.top = "0";
    element.style.left = "0";
    element.style.pointerEvents = "none";
    element.style.zIndex = "9999";
    element.style.display = "none";

    if (platform === "windows") {
      // ? This is a real, extracted bitmap (12x19) — any CSS size forces a scale that blurs or
      // ? enlarges it past what the real OS cursor looks like. Its natural size already matches
      // ? the real cursor pixel-for-pixel, so it's left alone; `pixelated` guards against the
      // ? browser smooth-scaling it anyway on a fractional-DPI display.
      element.style.imageRendering = "pixelated";
    } else {
      // ? Mac/Ubuntu are vectors with no "native" pixel size, so a fixed display height is a
      // ? free choice — width stays auto so each keeps its own aspect ratio.
      element.style.height = "24px";
      element.style.width = "auto";
    }

    document.body.appendChild(element);
    this.element = element;
  }

  public show(x: number, y: number): void {
    this.element.style.display = "block";
    this.setPosition(x, y);
  }

  public hide(): void {
    this.element.style.display = "none";
  }

  public setPosition(x: number, y: number): void {
    this.element.style.transform = `translate(${x}px, ${y}px)`;
  }

  public destroy(): void {
    this.element.remove();
  }

  // ? `navigator.platform` is deprecated and `userAgentData` isn't supported everywhere (no
  // ? Safari/Firefox), so this falls back through both before guessing from the UA string.
  private static detectPlatform(): CursorPlatform {
    const { userAgentData } = navigator as Navigator & {
      userAgentData?: { platform?: string };
    };

    const platformString: string = (
      userAgentData?.platform ??
      navigator.platform ??
      navigator.userAgent
    ).toLowerCase();

    if (platformString.includes("mac")) return "mac";
    if (platformString.includes("linux")) return "ubuntu";

    return "windows";
  }
}

export default VirtualCursor;
