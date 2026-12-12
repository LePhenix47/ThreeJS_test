import env from "@env";

type CursorPlatform = "windows" | "mac" | "ubuntu";

// ? `env.BASE_URL` (Vite's resolved base, e.g. "/ThreeJS_test/") already ends in a slash — a
// ? hardcoded absolute path like "/img/..." would skip it and 404 whenever base isn't "/".
const CURSOR_SRC_BY_PLATFORM: Record<CursorPlatform, string> = {
  windows: `${env.BASE_URL}img/cursors/cursor-windows.svg`,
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
    const element = document.createElement("img");
    element.src = VirtualCursor.resolveCursorSrc();
    element.alt = "";
    element.style.position = "fixed";
    element.style.top = "0";
    element.style.left = "0";
    element.style.width = "24px";
    element.style.height = "24px";
    element.style.pointerEvents = "none";
    element.style.zIndex = "9999";
    element.style.display = "none";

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

  private static resolveCursorSrc(): string {
    return CURSOR_SRC_BY_PLATFORM[VirtualCursor.detectPlatform()];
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
